import test from "node:test";
import assert from "node:assert/strict";
import {
  captureTouchAttribution,
  classifyReferrer,
  readCheckoutTouchAttributes,
  FIRST_TOUCH_TTL_MS,
} from "../commerce/attribution.mjs";

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

test("classifies AI assistants, organic search, social, and ignores internal self-referrals", () => {
  assert.deepEqual(classifyReferrer("https://chatgpt.com/c/12345"), { source: "chatgpt.com", medium: "ai-assistant" });
  assert.deepEqual(classifyReferrer("https://www.perplexity.ai/search/abc"), { source: "perplexity.ai", medium: "ai-assistant" });
  assert.deepEqual(classifyReferrer("https://www.google.ca/search?q=photo+lamp"), { source: "google", medium: "organic" });
  assert.deepEqual(classifyReferrer("https://www.bing.com/search?q=gifts"), { source: "bing", medium: "organic" });
  assert.deepEqual(classifyReferrer("https://l.instagram.com/?u=https%3A%2F%2Fcustombuildstudio.ca"), { source: "instagram", medium: "social" });
  assert.deepEqual(classifyReferrer("https://m.facebook.com/"), { source: "facebook", medium: "social" });
  assert.equal(classifyReferrer("https://custombuildstudio.ca/shop/cart/"), null);
  assert.equal(classifyReferrer("https://www.custombuildstudio.ca/"), null);
  assert.equal(classifyReferrer("https://aqk73w-k2.myshopify.com/checkouts/"), null);
  assert.equal(classifyReferrer("https://shop.app/pay/"), null);
});

test("preserves first-touch Google Organic across a 20-hour return direct visit (Order #1006 scenario)", () => {
  const local = memoryStorage();
  const session1 = memoryStorage();
  const day1 = Date.parse("2026-11-28T21:12:01Z");
  const day2 = Date.parse("2026-11-29T17:24:59Z");

  // Visit 1: Arrives from Google Search on /shop/personalized-gifts/
  captureTouchAttribution({
    local,
    session: session1,
    pathname: "/shop/personalized-gifts/",
    referrer: "https://www.google.ca/",
    now: day1,
  });
  // Internal SPA navigation within Visit 1 must NOT overwrite last_landing or source
  captureTouchAttribution({
    local,
    session: session1,
    pathname: "/shop/lithophane-table-lamp/",
    referrer: "https://custombuildstudio.ca/shop/personalized-gifts/",
    now: day1 + 60_000,
  });

  // Visit 2 (20.2 hours later): Fresh tab (empty sessionStorage), direct return to lamp page
  const session2 = memoryStorage();
  captureTouchAttribution({
    local,
    session: session2,
    pathname: "/shop/lithophane-table-lamp/",
    referrer: "",
    now: day2,
  });

  const attrs = Object.fromEntries(
    readCheckoutTouchAttributes({ local, session: session2, now: day2 }).map((a) => [a.key, a.value]),
  );
  assert.equal(attrs._cbs_first_source, "google");
  assert.equal(attrs._cbs_first_medium, "organic");
  assert.equal(attrs._cbs_first_landing, "/shop/personalized-gifts");
  assert.equal(attrs._cbs_first_seen, "2026-11-28");
  assert.equal(attrs._cbs_last_source, "direct");
  assert.equal(attrs._cbs_last_medium, "none");
  assert.equal(attrs._cbs_last_landing, "/shop/lithophane-table-lamp");
});

test("captures ChatGPT UTM links cleanly and expires first-touch after 90 days", () => {
  const local = memoryStorage();
  const session = memoryStorage();
  const t0 = Date.parse("2026-11-27T23:58:07Z");

  captureTouchAttribution({
    local,
    session,
    search: "?utm_source=chatgpt.com",
    pathname: "/shop/straw-topper-charm-designs/",
    referrer: "",
    now: t0,
  });

  const active = Object.fromEntries(
    readCheckoutTouchAttributes({ local, session, now: t0 + 1000 }).map((a) => [a.key, a.value]),
  );
  assert.equal(active._cbs_first_source, "chatgpt.com");
  assert.equal(active._cbs_first_medium, "ai-assistant");
  assert.equal(active._cbs_first_landing, "/shop/straw-topper-charm-designs");

  // After 90+ days, first-touch expires and is omitted
  const expired = Object.fromEntries(
    readCheckoutTouchAttributes({ local, session, now: t0 + FIRST_TOUCH_TTL_MS + 1000 }).map((a) => [a.key, a.value]),
  );
  assert.equal(expired._cbs_first_source, undefined);
});

test("keeps _cbs_last_landing locked to product entry page during SPA cart navigation (Order #1007 scenario)", () => {
  const local = memoryStorage();
  const session = memoryStorage();
  const t0 = Date.parse("2026-12-04T22:55:00Z");

  // Buyer lands on /shop/emo-bangs-cat-costume/ from Google
  captureTouchAttribution({
    local,
    session,
    pathname: "/shop/emo-bangs-cat-costume/",
    referrer: "https://www.google.com/",
    now: t0,
  });
  // React Router navigates to /shop/cart while document.referrer still reports google.com
  captureTouchAttribution({
    local,
    session,
    pathname: "/shop/cart",
    referrer: "https://www.google.com/",
    now: t0 + 90_000,
  });

  const attrs = Object.fromEntries(
    readCheckoutTouchAttributes({ local, session, now: t0 + 120_000 }).map((a) => [a.key, a.value]),
  );
  assert.equal(attrs._cbs_first_landing, "/shop/emo-bangs-cat-costume");
  assert.equal(attrs._cbs_last_source, "google");
  assert.equal(attrs._cbs_last_medium, "organic");
  assert.equal(attrs._cbs_last_landing, "/shop/emo-bangs-cat-costume");
});
