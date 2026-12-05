export const FIRST_TOUCH_KEY = "cbs-first-touch-v1";
export const LAST_TOUCH_KEY = "cbs-last-touch-v1";
export const FIRST_TOUCH_TTL_MS = 90 * 24 * 60 * 60 * 1000;

const SAFE_VALUE = /^[a-zA-Z0-9 _.,~+:/-]{1,200}$/;
const SAFE_PATH = /^\/[a-zA-Z0-9/_-]{0,120}$/;

const INTERNAL_HOSTS = new Set([
  "custombuildstudio.ca",
  "www.custombuildstudio.ca",
  "aqk73w-k2.myshopify.com",
  "shop.app",
  "checkout.shopify.com",
  "pay.shopify.com",
  "localhost",
  "127.0.0.1",
]);

function cleanValue(value, max = 120) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim().slice(0, max);
  return SAFE_VALUE.test(trimmed) ? trimmed : "";
}

export function cleanLandingPath(pathname) {
  if (typeof pathname !== "string") return "/";
  const normalized = pathname.trim().replace(/\/+$/, "") || "/";
  return SAFE_PATH.test(normalized) ? normalized : "/";
}

export function isInternalHost(hostname) {
  const host = String(hostname || "").toLowerCase().trim();
  if (!host) return true;
  if (INTERNAL_HOSTS.has(host)) return true;
  return host.endsWith(".custombuildstudio.ca");
}

export function classifyReferrer(referrer) {
  if (!referrer || typeof referrer !== "string") return null;
  let host = "";
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!host || isInternalHost(host)) return null;
  if (host === "chatgpt.com" || host === "chat.openai.com" || host.endsWith(".chatgpt.com"))
    return { source: "chatgpt.com", medium: "ai-assistant" };
  if (host === "perplexity.ai" || host.endsWith(".perplexity.ai"))
    return { source: "perplexity.ai", medium: "ai-assistant" };
  if (host === "claude.ai" || host.endsWith(".claude.ai"))
    return { source: "claude.ai", medium: "ai-assistant" };
  if (host === "copilot.microsoft.com")
    return { source: "copilot.microsoft.com", medium: "ai-assistant" };
  if (host === "gemini.google.com")
    return { source: "gemini.google.com", medium: "ai-assistant" };
  if (/(^|\.)google\.[a-z.]+$/.test(host))
    return { source: "google", medium: "organic" };
  if (/(^|\.)bing\.com$/.test(host))
    return { source: "bing", medium: "organic" };
  if (/(^|\.)duckduckgo\.com$/.test(host))
    return { source: "duckduckgo", medium: "organic" };
  if (/(^|\.)search\.yahoo\.com$/.test(host))
    return { source: "yahoo", medium: "organic" };
  if (/(^|\.)instagram\.com$/.test(host))
    return { source: "instagram", medium: "social" };
  if (/(^|\.)facebook\.com$/.test(host) || /(^|\.)fb\.com$/.test(host))
    return { source: "facebook", medium: "social" };
  if (/(^|\.)tiktok\.com$/.test(host))
    return { source: "tiktok", medium: "social" };
  if (/(^|\.)pinterest\.[a-z.]+$/.test(host))
    return { source: "pinterest", medium: "social" };
  if (/(^|\.)reddit\.com$/.test(host))
    return { source: "reddit", medium: "social" };
  if (/(^|\.)youtube\.com$/.test(host) || host === "youtu.be")
    return { source: "youtube", medium: "social" };
  if (host === "t.co" || /(^|\.)x\.com$/.test(host) || /(^|\.)twitter\.com$/.test(host))
    return { source: "x", medium: "social" };
  const cleaned = cleanValue(host.replace(/^www\./, ""), 80);
  return cleaned ? { source: cleaned, medium: "referral" } : null;
}

export function classifyVisit({ search = "", pathname = "/", referrer = "", now = Date.now() }) {
  const params = new URLSearchParams(search);
  const utmSource = cleanValue(params.get("utm_source") || "", 80);
  const utmMedium = cleanValue(params.get("utm_medium") || "", 80);
  const utmCampaign = cleanValue(params.get("utm_campaign") || "", 120);
  const hasGoogleClick = Boolean(params.get("gclid") || params.get("gbraid") || params.get("wbraid"));
  const hasFbClick = Boolean(params.get("fbclid"));

  let source = "direct";
  let medium = "none";
  let explicit = false;

  if (utmSource) {
    source = utmSource;
    medium = utmMedium || (utmSource.toLowerCase() === "chatgpt.com" ? "ai-assistant" : "referral");
    explicit = true;
  } else if (hasGoogleClick) {
    source = "google";
    medium = "cpc";
    explicit = true;
  } else if (hasFbClick) {
    source = "facebook";
    medium = "social";
    explicit = true;
  } else {
    const ref = classifyReferrer(referrer);
    if (ref) {
      source = ref.source;
      medium = ref.medium;
      explicit = true;
    }
  }

  const landing = cleanLandingPath(pathname);
  const seenAt = new Date(now).toISOString().slice(0, 10);
  return {
    source,
    medium,
    ...(utmCampaign ? { campaign: utmCampaign } : {}),
    landing,
    seenAt,
    ts: now,
    explicit,
  };
}

function readJson(storage, key) {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be unavailable in private browsing modes. */
  }
}

export function captureTouchAttribution({ local, session, search = "", pathname = "/", referrer = "", now = Date.now() }) {
  const touch = classifyVisit({ search, pathname, referrer, now });
  const record = {
    source: touch.source,
    medium: touch.medium,
    ...(touch.campaign ? { campaign: touch.campaign } : {}),
    landing: touch.landing,
    seenAt: touch.seenAt,
    ts: touch.ts,
  };

  const existingFirst = readJson(local, FIRST_TOUCH_KEY);
  const firstExpired = !existingFirst || typeof existingFirst.ts !== "number" || now - existingFirst.ts > FIRST_TOUCH_TTL_MS;
  const first = firstExpired ? record : existingFirst;
  if (firstExpired) writeJson(local, FIRST_TOUCH_KEY, record);

  const existingLast = readJson(session, LAST_TOUCH_KEY);
  const isNewExplicitSource =
    touch.explicit &&
    (!existingLast ||
      touch.source !== existingLast.source ||
      touch.medium !== existingLast.medium ||
      (Boolean(touch.campaign) && touch.campaign !== existingLast.campaign));
  const shouldUpdateLast = !existingLast || isNewExplicitSource;
  const last = shouldUpdateLast ? record : existingLast;
  if (shouldUpdateLast) writeJson(session, LAST_TOUCH_KEY, record);

  return { first, last };
}

export function readCheckoutTouchAttributes({ local, session, now = Date.now() }) {
  const attributes = [];
  const first = readJson(local, FIRST_TOUCH_KEY);
  if (first && typeof first.ts === "number" && now - first.ts <= FIRST_TOUCH_TTL_MS) {
    const source = cleanValue(first.source, 80);
    const medium = cleanValue(first.medium, 80);
    const landing = cleanLandingPath(first.landing);
    const seenAt = typeof first.seenAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(first.seenAt) ? first.seenAt : "";
    if (source) attributes.push({ key: "_cbs_first_source", value: source });
    if (medium) attributes.push({ key: "_cbs_first_medium", value: medium });
    if (landing) attributes.push({ key: "_cbs_first_landing", value: landing });
    if (seenAt) attributes.push({ key: "_cbs_first_seen", value: seenAt });
  }
  const last = readJson(session, LAST_TOUCH_KEY);
  if (last) {
    const source = cleanValue(last.source, 80);
    const medium = cleanValue(last.medium, 80);
    const landing = cleanLandingPath(last.landing);
    if (source) attributes.push({ key: "_cbs_last_source", value: source });
    if (medium) attributes.push({ key: "_cbs_last_medium", value: medium });
    if (landing) attributes.push({ key: "_cbs_last_landing", value: landing });
  }
  return attributes;
}
