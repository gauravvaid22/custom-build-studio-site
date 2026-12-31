import { validateMerchandising, merchandisingDefaults } from "./merchandising.mjs";
import { createHash, timingSafeEqual } from "node:crypto";
import catalog from "./products.json" with { type: "json" };
import settings from "./settings.json" with { type: "json" };
import defaultSiteContent from "./site-content.json" with { type: "json" };
import { modelDiscoveryFor, validateModelDiscovery } from "./model-discovery.mjs";
import defaultProductContent from "./product-content.json" with { type: "json" };
import { ownerEmail } from "./notifications.mjs";

export { catalog, settings };
export class ShopError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
const fail = (message, status) => {
  throw new ShopError(message, status);
};
const hash = (value) => createHash("sha256").update(value).digest("hex");
export const equal = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function totals(
  items,
  fulfillment,
  config = settings,
  products = catalog,
) {
  if (!Array.isArray(items) || !items.length || items.length > products.length)
    fail("Choose at least one product.");
  const ids = new Set();
  const lines = items.map((item) => {
    const product = products.find((p) => p.id === item.id);
    if (!product || ids.has(item.id))
      fail("Your cart contains an invalid or duplicate product.");
    ids.add(item.id);
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > config.maxQuantityPerProduct
    )
      fail(`Choose a quantity from 1 to ${config.maxQuantityPerProduct}.`);
    return {
      id: product.id,
      name: product.name,
      quantity: item.quantity,
      unitPriceCents: product.priceCents,
      lineTotalCents: product.priceCents * item.quantity,
    };
  });
  if (!["pickup", "delivery"].includes(fulfillment))
    fail("Choose pickup or local delivery.");
  const subtotalCents = lines.reduce(
    (sum, line) => sum + line.lineTotalCents,
    0,
  );
  const fulfillmentCents =
    fulfillment === "pickup" ? config.pickupFeeCents : config.deliveryFeeCents;
  const taxCents = Math.round(
    ((subtotalCents + fulfillmentCents) * config.taxBasisPoints) / 10000,
  );
  return {
    lines,
    subtotalCents,
    fulfillmentCents,
    taxCents,
    totalCents: subtotalCents + fulfillmentCents + taxCents,
    currency: "CAD",
  };
}
function text(value, label, max, required = true) {
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  )
    fail(`Please provide a valid ${label}.`);
  return value.trim();
}
export function validateOrder(input) {
  if (!input || typeof input !== "object" || input.website)
    fail("Unable to accept this order.");
  const customer = {
    name: text(input.name, "name", 100),
    email: text(input.email, "email", 254),
    phone: text(input.phone, "phone number", 30),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))
    fail("Enter a valid email address.");
  if (
    !/^[\d\s()+.-]+$/.test(customer.phone) ||
    customer.phone.replace(/\D/g, "").length < 10 ||
    customer.phone.replace(/\D/g, "").length > 15
  )
    fail("Enter a valid phone number with area code.");
  if (input.accepted !== true)
    fail("Please confirm the order and payment terms.");
  const calculated = totals(input.items, input.fulfillment);
  let address = null;
  if (input.fulfillment === "delivery") {
    if (input.deliveryReview !== true)
      fail("Please acknowledge delivery address review.");
    address = {
      street: text(input.street, "delivery street address", 200),
      city: text(input.city, "community", 80),
      postal: text(input.postal, "Alberta postal code", 7)
        .toUpperCase()
        .replace(/\s/g, ""),
    };
    if (!/^T[0-9][A-Z][0-9][A-Z][0-9]$/.test(address.postal))
      fail("Enter an Alberta postal code. Local delivery is limited to 50 km.");
  }
  const notes = text(input.notes || "", "notes", 1000, false);
  const customRequest = text(input.customRequest || "", "special request", 1000, false);
  if (input.requestMode === "custom" && !customRequest)
    fail("Tell us which colour or change you would like.");
  // Derive review from actual content, never a client-supplied approval flag.
  const requiresApproval = Boolean(customRequest || notes || input.requestMode === "custom");
  if (
    !Number.isInteger(input.expectedTotalCents) ||
    input.expectedTotalCents !== calculated.totalCents
  )
    fail("Prices changed. Refresh your cart and review the total.", 409);
  return {
    customer,
    address,
    notes,
    customRequest,
    requiresApproval,
    fulfillment: input.fulfillment,
    ...calculated,
  };
}
export function createShop({
  store,
  testMode = false,
  enabled = false,
  adminKey = "",
  mailer = null,
  catalogSync = null,
  clock = () => new Date(),
}) {
  const contentNumberFields = [
    "fdmStartingPriceCents",
    "resinStartingPriceCents",
    "cadHourlyRateCents",
    "scanningHourlyRateCents",
    "cncStartingPriceCents",
  ];
  const contentTextFields = [
    "fdmBuildVolume",
    "resinBuildVolume",
    "productionTime",
    "shippingMessage",
  ];
  function validateSiteContent(input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Invalid website settings.");
    const clean = {};
    for (const field of contentNumberFields) {
      const value = Number(input[field]);
      if (!Number.isInteger(value) || value < 0 || value > 10000000)
        fail("Enter valid prices in cents.");
      clean[field] = value;
    }
    for (const field of contentTextFields)
      clean[field] = text(input[field], field, 160);
    return clean;
  }
  async function getSiteContent() {
    const found = await store.get("config/site-content");
    const content = { ...defaultSiteContent, ...(found?.data || {}) };
    content.modelDiscovery = modelDiscoveryFor(content);
    // Remove the wording left by the retired manual e-Transfer workflow.
    // Keep all other administrator edits intact.
    if (content.productionTime === "2–3 business days after payment is verified")
      content.productionTime = defaultSiteContent.productionTime;
    if (
      content.shippingMessage === "Free tracked shipping across Canada" ||
      /\$100\+/.test(String(content.shippingMessage || ""))
    )
      content.shippingMessage = defaultSiteContent.shippingMessage;
    return content;
  }
  async function saveSiteContent(input) {
    const content = { ...await getSiteContent(), ...validateSiteContent(input) };
    await store.put("config/site-content", content, {});
    return content;
  }
  async function saveModelDiscovery(input) {
    let clean;
    try { clean = validateModelDiscovery(input); }
    catch (error) { fail(error.message); }
    const content = { ...await getSiteContent(), modelDiscovery: clean };
    await store.put("config/site-content", content, {});
    return content;
  }
  async function getMerchandising() {
    const found = await store.get("config/shop-merchandising");
    if (!found?.data || (found.data.schemaVersion || 1) < (merchandisingDefaults.schemaVersion || 3)) return merchandisingDefaults;
    try { return validateMerchandising(found.data); }
    catch { return merchandisingDefaults; }
  }
  async function saveMerchandising(input) {
    let clean;
    try { clean = validateMerchandising(input); }
    catch (error) { fail(error.message); }
    const current = await getMerchandising();
    await store.put("config/shop-merchandising", clean, {});
    const hookUrl = process.env.NETLIFY_CATALOG_BUILD_HOOK || process.env.NETLIFY_BUILD_HOOK_URL;
    if (hookUrl && (current.activeSeason !== clean.activeSeason || current.hideOffSeasonProducts !== clean.hideOffSeasonProducts)) {
      try {
        await fetch(hookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: `Seasonal mode changed to ${clean.activeSeason}` }),
          signal: AbortSignal.timeout(10000),
        });
      } catch { /* Background hook failure does not fail the save */ }
    }
    return clean;
  }
  function validateProductContent(input) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      fail("Invalid product settings.");
    const defaults = defaultProductContent["lithophane-table-lamp"];
    const name = text(input.name, "product name", 120);
    const description = text(input.description, "product description", 1200);
    const details = text(input.details, "product details", 2000);
    const leadTime = text(input.leadTime, "lead time", 180);
    const priceCents = Number(input.priceCents);
    if (!Number.isInteger(priceCents) || priceCents < 100 || priceCents > 10000000)
      fail("Enter a valid product price in cents.");
    if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 12)
      fail("Keep between 1 and 12 showcase images.");
    const images = input.images.map((image) => {
      if (!image || typeof image !== "object" || Array.isArray(image))
        fail("Invalid showcase image.");
      const id = text(image.id, "image identifier", 100);
      const src = text(image.src, "image URL", 700);
      const thumb = text(image.thumb || image.src, "thumbnail URL", 700);
      const alt = text(image.alt || `${name} showcase image`, "image description", 220);
      const allowed = (value) =>
        value.startsWith("/media/shop/lithophane-table-lamp/") ||
        value.startsWith("/.netlify/functions/shop-media?id=");
      if (!allowed(src) || !allowed(thumb)) fail("Use an approved product image URL.");
      return { id, src, thumb, alt, concept: image.concept === true };
    });
    return {
      ...defaults,
      name,
      description,
      details,
      leadTime,
      priceCents,
      available: input.available === true,
      images,
    };
  }
  async function getProductContent() {
    const found = await store.get("config/product-content");
    const savedLamp = found?.data?.["lithophane-table-lamp"] || {};
    const defaultLamp = defaultProductContent["lithophane-table-lamp"];
    const legacyConceptGallery = Array.isArray(savedLamp.images) && (
      (savedLamp.images.length === 2 && savedLamp.images.every((image) => image?.concept === true)) ||
      savedLamp.images.some((image) =>
        image?.id === "family-bedside-example" ||
        image?.id === "real-lifestyle" ||
        (typeof image?.src === "string" && /\/media\/shop\/lithophane-table-lamp\/[1-7]-(?:1200|480)\.webp$/.test(image.src)),
      )
    );
    const legacyDimensions = typeof savedLamp.details === "string" && (
      savedLamp.details.includes("Approximate height: 170 mm") ||
      savedLamp.details.includes("Approximate overall height: 230 mm")
    );
    return {
      ...defaultProductContent,
      ...(found?.data || {}),
      "lithophane-table-lamp": {
        ...defaultLamp,
        ...savedLamp,
        ...(legacyConceptGallery ? { images: defaultLamp.images } : {}),
        ...(legacyDimensions ? { details: defaultLamp.details } : {}),
      },
    };
  }
  async function saveProductContent(input) {
    const current = await getProductContent();
    const product = validateProductContent(input);
    const previous = current["lithophane-table-lamp"];
    const catalogChanged = previous.name !== product.name || previous.priceCents !== product.priceCents;
    if (enabled && catalogChanged && !catalogSync)
      fail("Shopify catalog sync is not configured. Add private Shopify Admin app credentials in Netlify before changing the public product name or price.", 503);
    if (
      catalogSync &&
      catalogChanged
    ) {
      try {
        await catalogSync({
          id: "lithophane-table-lamp",
          name: product.name,
          priceCents: product.priceCents,
        });
      } catch (error) {
        fail(error instanceof Error ? error.message : "Shopify catalog sync failed.", 502);
      }
    }
    const productContent = { ...current, "lithophane-table-lamp": product };
    await store.put("config/product-content", productContent, {});
    return productContent;
  }
  const ready =
    testMode ||
    (enabled &&
      adminKey.length >= 32 &&
      Boolean(mailer) &&
      settings.catalogApproved &&
      catalog.every((p) => p.images.length));
  const setupChecks = {enabled, administratorConfigured: adminKey.length >= 32, emailConfigured: Boolean(mailer), catalogApproved: settings.catalogApproved};
  async function create(input, key) {
    if (!ready)
      fail("The collection is being prepared. Ordering is not live yet.", 503);
    if (typeof key !== "string" || !/^[a-f0-9-]{36}$/.test(key))
      fail("Missing order request key. Please reload checkout.");
    const validated = validateOrder(input);
    const id = hash(key).slice(0, 24);
    const fingerprint = hash(JSON.stringify(validated));
    const existing = await store.get("order/" + id);
    if (existing) {
      if (existing.data.fingerprint !== fingerprint)
        fail("This request key belongs to a different order.", 409);
      await notifyOwner(id);
      return { order: publicOrder(existing.data), lookupKey: key };
    }
    const order = {
      id,
      number: `CBS-${id.slice(0, 12).toUpperCase()}`,
      createdAt: clock().toISOString(),
      updatedAt: clock().toISOString(),
      testMode,
      ownerNotification: {status: testMode ? "Preview only" : "Pending"},
      paymentStatus: "Awaiting payment",
      fulfillmentStatus: "Not started",
      detailsStatus: validated.requiresApproval ? "Needs review" : "Confirmed",
      deliveryStatus:
        validated.fulfillment === "delivery"
          ? "Needs review"
          : "Not applicable",
      ...validated,
      fingerprint,
      lookupHash: hash(key),
      history: [
        {
          at: clock().toISOString(),
          action: "Order created; awaiting manual payment verification",
        },
      ],
    };
    const saved = await store.put("order/" + id, order, { onlyIfNew: true });
    if (!saved.modified) return create(input, key);
    await notifyOwner(id);
    return { order: publicOrder(order), lookupKey: key };
  }
  function publicOrder(order, admin = false) {
    const { fingerprint, lookupHash, history, ownerNotification, ...publicData } = order;
    const paymentEligible = order.detailsStatus === "Confirmed" &&
      (order.fulfillment === "pickup" || order.deliveryStatus === "Approved") &&
      order.paymentStatus === "Awaiting payment" && order.fulfillmentStatus !== "Cancelled";
    return {
      ...publicData,
      ...(admin ? { history, ownerNotification, notificationPreview: ownerEmail(order).text } : {}),
      paymentEmail: settings.paymentEmail,
      paymentEligible,
      canPay: !order.testMode && paymentEligible,
      productionTime: settings.productionTime,
      pickupInstructions: settings.pickupInstructions,
    };
  }
  async function lookup(key) {
    if (typeof key !== "string" || !/^[a-f0-9-]{36}$/.test(key))
      fail("Order not found.", 404);
    const found = await store.get("order/" + hash(key).slice(0, 24));
    if (!found || !equal(found.data.lookupHash, hash(key)))
      fail("Order not found.", 404);
    return publicOrder(found.data);
  }
  async function notifyOwner(id) {
    if (!/^[a-f0-9]{24}$/.test(id)) fail("Order not found.", 404);
    const found = await store.get("order/" + id);
    if (!found) fail("Order not found.", 404);
    const order = found.data, notification = order.ownerNotification;
    if (order.testMode || !notification || notification.status === "Accepted") return;
    if (!mailer) return;
    // A provider key deduplicates retries for 24h. Never retry an ambiguous old attempt.
    if (notification.firstAttemptAt && clock().getTime() - Date.parse(notification.firstAttemptAt) >= 23 * 3600000) {
      await store.put("order/" + id, {...order, ownerNotification: {...notification, status: "Check provider log — retry window expired"}}, {onlyIfMatch: found.etag});
      return;
    }
    if (notification.status === "Sending" && clock().getTime() - Date.parse(notification.at) < 60000) return;
    const now = clock().toISOString();
    const claimed = {...order, ownerNotification: {status: "Sending", firstAttemptAt: notification.firstAttemptAt || now, at: now}};
    const claim = await store.put("order/" + id, claimed, {onlyIfMatch: found.etag});
    if (!claim.modified) return;
    let result;
    try { result = {status: "Accepted", providerId: await mailer(order)}; }
    catch { result = {status: "Needs retry"}; }
    // Merge notification status without overwriting concurrent fulfillment updates.
    for (let attempt = 0; attempt < 5; attempt++) {
      const latest = await store.get("order/" + id);
      const saved = await store.put("order/" + id, {...latest.data, ownerNotification: {...claimed.ownerNotification, ...result}}, {onlyIfMatch: latest.etag});
      if (saved.modified) break;
    }
  }
  function authorize(key) {
    if (adminKey.length < 24 || !equal(key, adminKey))
      fail("Administrator authentication required.", 401);
  }
  async function update(id, revision, action, note) {
    if (!/^[a-f0-9]{24}$/.test(id)) fail("Order not found.", 404);
    const found = await store.get("order/" + id);
    if (!found) fail("Order not found.", 404);
    if (found.etag !== revision)
      fail("Order changed. Refresh before updating.", 409);
    const order = structuredClone(found.data);
    const reference = text(note || "", "verification note", 300);
    if (order.fulfillmentStatus === "Cancelled")
      fail("This order is cancelled.");
    if (action === "confirm-details") order.detailsStatus = "Confirmed";
    else if (action === "approve-delivery") {
      if (order.fulfillment !== "delivery") fail("Not a delivery order.");
      order.deliveryStatus = "Approved";
    } else if (action === "confirm-payment") {
      if (
        order.detailsStatus !== "Confirmed" ||
        (order.fulfillment === "delivery" &&
          order.deliveryStatus !== "Approved")
      )
        fail("Confirm product details and delivery eligibility first.");
      if (order.paymentStatus === "Paid") fail("Payment is already confirmed.");
      order.paymentStatus = "Paid";
      order.paidAt = clock().toISOString();
    } else if (action === "cancel") {
      if (order.paymentStatus === "Paid")
        fail(
          "Resolve the payment/refund outside the shop before cancelling a paid order.",
        );
      order.fulfillmentStatus = "Cancelled";
    } else {
      const next = {
        "start-production": ["Not started", "In production"],
        ready: ["In production", "Ready"],
        complete: ["Ready", "Completed"],
      }[action];
      if (
        !next ||
        order.paymentStatus !== "Paid" ||
        order.fulfillmentStatus !== next[0]
      )
        fail(
          "Invalid fulfillment transition. Confirm payment before production.",
        );
      order.fulfillmentStatus = next[1];
    }
    order.updatedAt = clock().toISOString();
    order.history.push({ at: order.updatedAt, action, note: reference });
    const saved = await store.put("order/" + id, order, {
      onlyIfMatch: found.etag,
    });
    if (!saved.modified) fail("Order changed. Refresh before updating.", 409);
    return { ...publicOrder(order, true), revision: saved.etag };
  }
  async function list() {
    const keys = await store.list("order/");
    return (await Promise.all(keys.map((key) => store.get(key))))
      .filter(Boolean)
      .map((found) => ({
        ...publicOrder(found.data, true),
        revision: found.etag,
      }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async function rateLimit(ip) {
    const key = "rate/" + hash(ip || "unknown").slice(0, 24),
      window = Math.floor(clock().getTime() / 3600000);
    for (let attempt = 0; attempt < 5; attempt++) {
      const found = await store.get(key),
        count = found?.data.window === window ? found.data.count : 0;
      if (count >= 120) fail("Too many requests. Please try again later.", 429);
      const result = await store.put(
        key,
        { window, count: count + 1 },
        found ? { onlyIfMatch: found.etag } : { onlyIfNew: true },
      );
      if (result.modified) return;
    }
    fail("Please try again shortly.", 429);
  }
  return {
    create,
    lookup,
    authorize,
    update,
    list,
    rateLimit,
    notifyOwner,
    getSiteContent,
    saveSiteContent,
    saveModelDiscovery,
    getMerchandising,
    saveMerchandising,
    getProductContent,
    saveProductContent,
    ready,
    setupChecks,
    testMode,
  };
}
