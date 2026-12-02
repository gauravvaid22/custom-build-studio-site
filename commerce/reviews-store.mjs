import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { requestAdminKey } from "./admin-session.mjs";

export const DEFAULT_SUMMARY = Object.freeze({
  rating: "5.0",
  googleCount: 21,
  etsyCount: 5,
  googleReviewUrl: "https://share.google/r0qV4iw8FxD8SLkLL",
});

const MAX_PHOTO_BYTES = 500 * 1024;
const MAX_PHOTOS = 2;
const ALLOWED_PHOTO_MIME = new Map([
  ["image/jpeg", "jpg"],
  ["image/webp", "webp"],
  ["image/png", "png"],
]);
const STATUS_VALUES = new Set(["pending", "approved", "hidden"]);

const digest = (value) => createHash("sha256").update(String(value || "")).digest("hex");

const equalSecret = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

const cleanText = (value, max = 160) =>
  String(value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);

export function normalizeSkuToProductId(raw, catalog = []) {
  const value = cleanText(raw, 120);
  if (!value) return "";
  const lower = value.toLowerCase();
  const stripped = lower.replace(/-pickup$/i, "");
  for (const product of catalog) {
    const id = String(product?.id || "").toLowerCase();
    const sku = String(product?.shopifySku || product?.sku || "").toLowerCase();
    if (id === lower || id === stripped || (sku && (sku === lower || sku === stripped))) {
      return String(product.variantOf || product.id);
    }
    if (Array.isArray(product?.variants)) {
      for (const variant of product.variants) {
        const vid = String(variant?.id || "").toLowerCase();
        const vsku = String(variant?.sku || variant?.shopifySku || "").toLowerCase();
        if (vid === lower || vid === stripped || (vsku && (vsku === lower || vsku === stripped))) {
          return String(product.variantOf || product.id);
        }
      }
    }
  }
  return "";
}

export function computeAggregate(reviews = []) {
  const approved = reviews.filter((item) => item && item.status === "approved");
  if (!approved.length) return { count: 0, average: 0, formatted: "" };
  const total = approved.reduce((sum, item) => sum + Number(item.rating || 0), 0);
  const average = Math.round((total / approved.length) * 10) / 10;
  return {
    count: approved.length,
    average,
    formatted: average.toFixed(1),
  };
}

function parseDataUrlPhoto(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return { error: "Photos must be JPEG, WebP, or PNG images." };
  const mime = match[1];
  const ext = ALLOWED_PHOTO_MIME.get(mime);
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > MAX_PHOTO_BYTES) {
    return { error: "Each review photo must be under 500 KB after optimization." };
  }
  return { mime, ext, buffer };
}

export function validateReviewInput(body = {}, { now = Date.now(), catalog = [] } = {}) {
  if (!body || typeof body !== "object") {
    return { error: "Invalid review submission." };
  }
  // Silent honeypot for spam bots.
  if (cleanText(body.website, 100) || cleanText(body.company, 100)) {
    return { spam: true };
  }
  const startedAt = Number(body.startedAt || 0);
  if (startedAt > 0 && now - startedAt < 1500) {
    return { spam: true };
  }
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { error: "Please select a star rating from 1 to 5." };
  }
  const text = cleanText(body.text, 1500);
  if (text.length < 5) {
    return { error: "Please write a short review (at least 5 characters)." };
  }
  const authorName = cleanText(body.authorName, 80);
  if (authorName.length < 1) {
    return { error: "Please enter your first name or initials." };
  }
  const city = cleanText(body.city, 80);
  const orderRef = cleanText(body.orderRef, 40);
  const rawProductId = cleanText(body.productId, 120);
  const matchedProductId = rawProductId
    ? normalizeSkuToProductId(rawProductId, catalog) || rawProductId
    : "";
  const matchedProduct = matchedProductId
    ? catalog.find((item) => item.id === matchedProductId)
    : null;
  const productName = matchedProduct?.name || cleanText(body.productName, 140) || "";
  const reviewType = body.reviewType === "custom-job" || !matchedProductId ? "studio" : "product";

  const rawPhotos = Array.isArray(body.photos) ? body.photos.slice(0, MAX_PHOTOS) : [];
  const photos = [];
  for (const item of rawPhotos) {
    if (!item) continue;
    const parsed = parseDataUrlPhoto(item);
    if (!parsed) continue;
    if (parsed.error) return { error: parsed.error };
    photos.push(parsed);
  }

  return {
    value: {
      reviewType,
      productId: matchedProductId,
      productName,
      rating,
      authorName,
      city,
      orderRef,
      text,
      photos,
    },
  };
}

export function createFileReviewsAdapter(dataFilePath) {
  const dir = dirname(dataFilePath);
  const photosDir = resolve(dir, "review-photos");

  async function readState() {
    try {
      const raw = await readFile(dataFilePath, "utf8");
      const parsed = JSON.parse(raw);
      return {
        reviews: Array.isArray(parsed?.reviews) ? parsed.reviews : [],
        summary: { ...DEFAULT_SUMMARY, ...(parsed?.summary || {}) },
        rates: parsed?.rates && typeof parsed.rates === "object" ? parsed.rates : {},
      };
    } catch {
      return { reviews: [], summary: { ...DEFAULT_SUMMARY }, rates: {} };
    }
  }

  async function writeState(state) {
    await mkdir(dir, { recursive: true });
    await writeFile(dataFilePath, JSON.stringify(state, null, 2), "utf8");
  }

  return {
    readState,
    writeState,
    async putPhoto(key, buffer, mime) {
      await mkdir(photosDir, { recursive: true });
      const safe = key.replace(/[^a-zA-Z0-9._-]/g, "_");
      await writeFile(resolve(photosDir, safe), buffer);
      await writeFile(resolve(photosDir, `${safe}.meta.json`), JSON.stringify({ mime }), "utf8");
    },
    async getPhoto(key) {
      const safe = key.replace(/[^a-zA-Z0-9._-]/g, "_");
      try {
        const buffer = await readFile(resolve(photosDir, safe));
        let mime = "image/jpeg";
        try {
          const meta = JSON.parse(await readFile(resolve(photosDir, `${safe}.meta.json`), "utf8"));
          if (meta?.mime) mime = meta.mime;
        } catch {}
        return { buffer, mime };
      } catch {
        return null;
      }
    },
    async deletePhoto(key) {
      const safe = key.replace(/[^a-zA-Z0-9._-]/g, "_");
      await unlink(resolve(photosDir, safe)).catch(() => {});
      await unlink(resolve(photosDir, `${safe}.meta.json`)).catch(() => {});
    },
  };
}

export function createBlobReviewsAdapter(store) {
  const STATE_KEY = "reviews/state.json";
  return {
    async readState() {
      const found = await store.get(STATE_KEY, { type: "json", consistency: "strong" });
      return {
        reviews: Array.isArray(found?.reviews) ? found.reviews : [],
        summary: { ...DEFAULT_SUMMARY, ...(found?.summary || {}) },
        rates: found?.rates && typeof found.rates === "object" ? found.rates : {},
      };
    },
    async writeState(state) {
      await store.setJSON(STATE_KEY, state);
    },
    async putPhoto(key, buffer, mime) {
      await store.set(`photos/${key}`, buffer, { metadata: { mime } });
    },
    async getPhoto(key) {
      const found = await store.getWithMetadata(`photos/${key}`, {
        type: "arrayBuffer",
        consistency: "strong",
      });
      if (!found?.data) return null;
      return {
        buffer: Buffer.from(found.data),
        mime: String(found.metadata?.mime || "image/jpeg"),
      };
    },
    async deletePhoto(key) {
      await store.delete(`photos/${key}`).catch(() => {});
    },
  };
}

function sanitizePublicReview(review) {
  return {
    id: review.id,
    reviewType: review.reviewType || (review.productId ? "product" : "studio"),
    productId: review.productId || "",
    productName: review.productName || "",
    rating: review.rating,
    authorName: review.authorName,
    city: review.city || "",
    text: review.text,
    photos: Array.isArray(review.photos) ? review.photos : [],
    verifiedBuyer: Boolean(review.verifiedBuyer),
    createdAt: review.createdAt,
  };
}

export function createReviewsService({
  adapter,
  adminKey = process.env.SHOP_ADMIN_KEY || "",
  catalog = [],
  onNewReview = null,
}) {
  async function getPublic({ productId = "" } = {}) {
    const state = await adapter.readState();
    const targetId = productId ? normalizeSkuToProductId(productId, catalog) || cleanText(productId, 120) : "";
    const approvedAll = state.reviews
      .filter((item) => item.status === "approved")
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    const filtered = targetId
      ? approvedAll.filter((item) => item.productId === targetId)
      : approvedAll;
    const summary = {
      ...DEFAULT_SUMMARY,
      ...(state.summary || {}),
      websiteCount: approvedAll.length,
      totalCount:
        Number(state.summary?.googleCount ?? DEFAULT_SUMMARY.googleCount) +
        Number(state.summary?.etsyCount ?? DEFAULT_SUMMARY.etsyCount) +
        approvedAll.length,
    };
    return {
      productId: targetId,
      reviews: filtered.map(sanitizePublicReview),
      aggregate: computeAggregate(filtered),
      summary,
    };
  }

  async function submit({ body, ip = "local", now = Date.now() }) {
    const validation = validateReviewInput(body, { now, catalog });
    if (validation.spam) {
      return { ok: true, id: "accepted", status: "pending" };
    }
    if (validation.error) {
      return { error: validation.error, statusCode: 400 };
    }
    const state = await adapter.readState();
    const hourWindow = String(Math.floor(now / 3600000));
    const ipKey = `${digest(ip).slice(0, 16)}:${hourWindow}`;
    // Prune stale rate-limit windows
    for (const key of Object.keys(state.rates || {})) {
      if (!key.endsWith(`:${hourWindow}`)) delete state.rates[key];
    }
    const currentCount = Number(state.rates[ipKey] || 0);
    if (currentCount >= 8) {
      return { error: "Too many submissions from this connection. Please try again later.", statusCode: 429 };
    }
    state.rates[ipKey] = currentCount + 1;

    const id = randomUUID();
    const photoKeys = [];
    for (let i = 0; i < validation.value.photos.length; i += 1) {
      const photo = validation.value.photos[i];
      const key = `${id}-${i}.${photo.ext}`;
      await adapter.putPhoto(key, photo.buffer, photo.mime);
      photoKeys.push(key);
    }

    const record = {
      id,
      reviewType: validation.value.reviewType,
      productId: validation.value.productId,
      productName: validation.value.productName,
      rating: validation.value.rating,
      authorName: validation.value.authorName,
      city: validation.value.city,
      orderRef: validation.value.orderRef,
      text: validation.value.text,
      photos: photoKeys,
      status: "pending",
      verifiedBuyer: false,
      createdAt: new Date(now).toISOString(),
    };
    state.reviews.unshift(record);
    await adapter.writeState(state);

    if (typeof onNewReview === "function") {
      try {
        await onNewReview(record);
      } catch {
        // Never fail a customer review because owner email alerting failed.
      }
    }

    return { ok: true, id, status: "pending" };
  }

  async function getPhoto({ key, isAdmin = false }) {
    const safeKey = cleanText(key, 120);
    if (!/^[0-9a-f-]{36}-[01]\.(jpg|webp|png)$/.test(safeKey)) return null;
    const state = await adapter.readState();
    const reviewId = safeKey.slice(0, 36);
    const parent = state.reviews.find((item) => item.id === reviewId);
    if (!parent || (!isAdmin && parent.status !== "approved")) return null;
    return adapter.getPhoto(safeKey);
  }

  async function adminList() {
    const state = await adapter.readState();
    const reviews = [...state.reviews].sort((a, b) =>
      String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
    );
    const counts = {
      pending: reviews.filter((r) => r.status === "pending").length,
      approved: reviews.filter((r) => r.status === "approved").length,
      hidden: reviews.filter((r) => r.status === "hidden").length,
      total: reviews.length,
    };
    return {
      reviews,
      summary: { ...DEFAULT_SUMMARY, ...(state.summary || {}) },
      counts,
    };
  }

  async function adminUpdate({ id, status, verifiedBuyer, productId, productName }) {
    const state = await adapter.readState();
    const target = state.reviews.find((item) => item.id === id);
    if (!target) return { error: "Review not found.", statusCode: 404 };
    if (status !== undefined) {
      if (!STATUS_VALUES.has(status)) return { error: "Invalid review status.", statusCode: 400 };
      target.status = status;
    }
    if (verifiedBuyer !== undefined) target.verifiedBuyer = Boolean(verifiedBuyer);
    if (productId !== undefined) {
      const normalized = productId ? normalizeSkuToProductId(productId, catalog) || cleanText(productId, 120) : "";
      target.productId = normalized;
      target.reviewType = normalized ? "product" : "studio";
    }
    if (productName !== undefined) target.productName = cleanText(productName, 140);
    target.updatedAt = new Date().toISOString();
    await adapter.writeState(state);
    return { ok: true, review: target };
  }

  async function adminDelete({ id }) {
    const state = await adapter.readState();
    const idx = state.reviews.findIndex((item) => item.id === id);
    if (idx === -1) return { error: "Review not found.", statusCode: 404 };
    const [removed] = state.reviews.splice(idx, 1);
    for (const key of removed.photos || []) {
      await adapter.deletePhoto(key);
    }
    await adapter.writeState(state);
    return { ok: true, id };
  }

  async function adminUpdateSummary({ googleCount, etsyCount, rating, googleReviewUrl }) {
    const state = await adapter.readState();
    const next = { ...DEFAULT_SUMMARY, ...(state.summary || {}) };
    if (googleCount !== undefined) {
      const n = Number(googleCount);
      if (!Number.isInteger(n) || n < 0 || n > 100000) return { error: "Google review count must be a whole number.", statusCode: 400 };
      next.googleCount = n;
    }
    if (etsyCount !== undefined) {
      const n = Number(etsyCount);
      if (!Number.isInteger(n) || n < 0 || n > 100000) return { error: "Etsy review count must be a whole number.", statusCode: 400 };
      next.etsyCount = n;
    }
    if (rating !== undefined) {
      const r = Number(rating);
      if (!Number.isFinite(r) || r < 1 || r > 5) return { error: "Rating must be between 1.0 and 5.0.", statusCode: 400 };
      next.rating = r.toFixed(1);
    }
    if (googleReviewUrl !== undefined) {
      const rawUrl = cleanText(googleReviewUrl, 300);
      if (rawUrl) {
        try {
          const parsed = new URL(rawUrl);
          if (!["https:", "http:"].includes(parsed.protocol)) {
            return { error: "Google review URL must start with https://", statusCode: 400 };
          }
          next.googleReviewUrl = parsed.href;
        } catch {
          return { error: "Please enter a valid Google review URL.", statusCode: 400 };
        }
      }
    }
    state.summary = next;
    await adapter.writeState(state);
    return { ok: true, summary: next };
  }

  function isAdminRequest(request) {
    if (!adminKey || adminKey.length < 24) return false;
    const supplied = requestAdminKey(request, adminKey);
    return equalSecret(supplied, adminKey);
  }

  return {
    getPublic,
    submit,
    getPhoto,
    adminList,
    adminUpdate,
    adminDelete,
    adminUpdateSummary,
    isAdminRequest,
  };
}

export function createReviewsHandler(service) {
  const json = (data, status = 200, cacheControl = "no-store") =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });

  return async (request) => {
    const url = new URL(request.url);
    const action = url.searchParams.get("action") || "";
    const isAdmin = service.isAdminRequest(request);

    if (request.method === "GET") {
      const photoKey = url.searchParams.get("photo");
      if (photoKey) {
        const photo = await service.getPhoto({ key: photoKey, isAdmin });
        if (!photo) return new Response("Photo not found", { status: 404 });
        return new Response(photo.buffer, {
          status: 200,
          headers: {
            "Content-Type": photo.mime,
            "Cache-Control": isAdmin ? "private, max-age=300" : "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }

      if (action === "admin-list") {
        if (!isAdmin) return json({ error: "Administrator authentication required." }, 401);
        return json(await service.adminList());
      }

      const productId = url.searchParams.get("productId") || "";
      const data = await service.getPublic({ productId });
      return json(data, 200, "public, max-age=30, must-revalidate");
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed." }, 405);
    }

    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) {
      return json({ error: "Request origin not allowed." }, 403);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON payload." }, 400);
    }

    if (action === "admin-list") {
      if (!isAdmin) return json({ error: "Administrator authentication required." }, 401);
      return json(await service.adminList());
    }

    if (action === "admin-update") {
      if (!isAdmin) return json({ error: "Administrator authentication required." }, 401);
      const result = await service.adminUpdate(body || {});
      return json(result, result.statusCode || 200);
    }

    if (action === "admin-delete") {
      if (!isAdmin) return json({ error: "Administrator authentication required." }, 401);
      const result = await service.adminDelete(body || {});
      return json(result, result.statusCode || 200);
    }

    if (action === "admin-summary") {
      if (!isAdmin) return json({ error: "Administrator authentication required." }, 401);
      const result = await service.adminUpdateSummary(body || {});
      return json(result, result.statusCode || 200);
    }

    // Default POST: public customer review submission
    const ip =
      request.headers.get("x-nf-client-connection-ip") ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local";
    const result = await service.submit({ body, ip });
    return json(result, result.statusCode || 201);
  };
}
