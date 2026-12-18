import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { randomBytes } from "node:crypto";
import { sqliteStore } from "../commerce/sqlite-store.mjs";
import { createShop, equal } from "../commerce/core.mjs";
import { handler } from "../commerce/http.mjs";
import {
  clearSessionCookie,
  requestAdminKey,
  sessionCookie,
} from "../commerce/admin-session.mjs";
import {
  createFileReviewsAdapter,
  createReviewsHandler,
  createReviewsService,
} from "../commerce/reviews-store.mjs";
const catalog = JSON.parse(await readFile(resolve("commerce/products.json"), "utf8"));
const deliveryPolicy = JSON.parse(await readFile(resolve("commerce/delivery-policy.json"), "utf8"));
const root = resolve("dist"),
  privateRoot = resolve(process.env.SHOP_PREVIEW_ROOT || "../private-production/shop-preview");
await mkdir(privateRoot, { recursive: true });
const keyPath = resolve(privateRoot, "admin-key.txt");
let key;
try {
  key = (await readFile(keyPath, "utf8")).trim();
} catch {
  key = randomBytes(32).toString("hex");
  await (await import("node:fs/promises")).writeFile(keyPath, key);
}
const shop = createShop({
  store: sqliteStore(resolve(privateRoot, "orders.sqlite")),
  testMode: true,
  adminKey: key,
});
const api = handler(shop),
  reviewsApi = createReviewsHandler(
    createReviewsService({
      adapter: createFileReviewsAdapter(resolve(privateRoot, "reviews.json")),
      adminKey: key,
      catalog,
    }),
  ),
  port = Number(process.env.PORT || 4180);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname === "/.netlify/functions/shop-admin-session") {
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers))
        if (value)
          headers.set(name, Array.isArray(value) ? value.join(",") : value);
      const reply = (body, status = 200, cookie) => {
        res.writeHead(status, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          ...(cookie ? { "Set-Cookie": cookie } : {}),
        });
        res.end(JSON.stringify(body));
      };
      if (req.method === "GET") {
        const fakeReq = new Request(url, { method: "GET", headers });
        reply({ authenticated: key.length >= 32 && equal(requestAdminKey(fakeReq, key), key) });
        return;
      }
      if (req.method !== "POST") {
        reply({ error: "Method not allowed." }, 405);
        return;
      }
      if (url.searchParams.get("action") === "logout") {
        reply({ authenticated: false }, 200, clearSessionCookie());
        return;
      }
      let raw = "";
      for await (const chunk of req) raw += chunk;
      let body = {};
      try { body = JSON.parse(raw || "{}"); } catch {}
      if (!equal(body.key || "", key)) {
        reply({ error: "Administrator key is incorrect." }, 401);
        return;
      }
      reply({ authenticated: true }, 200, sessionCookie(key, Date.now(), false));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop-reviews") {
      const chunks = [];
      let total = 0;
      for await (const chunk of req) {
        total += chunk.length;
        if (total > 2 * 1024 * 1024) {
          res.writeHead(413);
          res.end();
          return;
        }
        chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers))
        if (value)
          headers.set(name, Array.isArray(value) ? value.join(",") : value);
      const bodyBuf = Buffer.concat(chunks);
      const result = await reviewsApi(
        new Request(url, {
          method: req.method,
          headers,
          ...(!["GET", "HEAD"].includes(req.method) ? { body: bodyBuf } : {}),
        }),
      );
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop-inventory") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ enabled: false, stock: {}, checkedAt: new Date().toISOString() }));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop-catalog" && url.searchParams.get("action") === "availability") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ archived: [], revision: 0 }));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop-sale" && url.searchParams.get("action") === "status") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ sale: null }));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop-delivery" && url.searchParams.get("action") === "public") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ policy: deliveryPolicy }));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop-discovery") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ items: [], status: "preview" }));
      return;
    }
    if (url.pathname === "/.netlify/functions/shop") {
      let data = "";
      for await (const chunk of req) {
        data += chunk;
        if (data.length > 16000) {
          res.writeHead(413);
          res.end();
          return;
        }
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers))
        if (value)
          headers.set(name, Array.isArray(value) ? value.join(",") : value);
      const result = await api(
        new Request(url, {
          method: req.method,
          headers,
          ...(!["GET", "HEAD"].includes(req.method) ? { body: data } : {}),
        }),
      );
      res.writeHead(result.status, Object.fromEntries(result.headers));
      res.end(await result.text());
      return;
    }
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405);
      res.end();
      return;
    }
    let file = resolve(root, "." + decodeURIComponent(url.pathname));
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    let status = 200;
    try {
      if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
      await stat(file);
    } catch {
      file = resolve(root, "404.html");
      status = 404;
    }
    const type =
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".webp": "image/webp",
        ".jpg": "image/jpeg",
        ".png": "image/png",
        ".svg": "image/svg+xml",
        ".webm": "video/webm",
        ".mp4": "video/mp4",
        ".xml": "application/xml",
        ".txt": "text/plain",
      }[extname(file)] || "application/octet-stream";
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    });
    res.end(req.method === "HEAD" ? undefined : await readFile(file));
  } catch {
    res.writeHead(500);
    res.end("Preview server error");
  }
}).listen(port, "127.0.0.1", () =>
  console.log(
    `TEST SHOP: http://127.0.0.1:${port}/shop\nAdmin key is stored privately at ${keyPath}\nOrders persist in private SQLite storage. No payments or messages are sent.`,
  ),
);
