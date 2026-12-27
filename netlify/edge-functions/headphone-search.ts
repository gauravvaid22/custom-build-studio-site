// Enrich product pages served to shoppers and search engines with verified live Shopify offers.
// Dynamically covers all /shop/<product-slug>/ pages (including Photo Lamp, Christmas, Straw Toppers, and future drops).
const NON_PRODUCT_SLUGS = new Set([
  "all",
  "cart",
  "checkout",
  "admin",
  "order",
  "photo",
  "sale",
  "christmas-special",
  "halloween-special",
  "valentine-special",
  "valentines-gifts",
  "personalized-gifts",
  "collectibles",
  "gaming-desk",
  "headphone-stands",
  "home-decor",
  "seasonal",
  "christmas",
  "masks-costumes",
  "halloween",
  "gifts-under-25",
  "photo-frames",
  "console-stands",
  "can-holders",
  "tumbler-accessories",
  "pet-accessories",
  "pet-hats-costumes",
  "hidden-stash-decor",
  "wine-holders",
  "roses-hearts-gifts",
  "planters",
]);

export default async (request: Request, context: { next: () => Promise<Response> }) => {
  const response = await context.next();
  if (request.method !== "GET" || !response.ok || !response.headers.get("content-type")?.includes("text/html")) return response;
  const url = new URL(request.url);
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 2 || segments[0] !== "shop") return response;
  const id = segments[1];
  if (!id || NON_PRODUCT_SLUGS.has(id)) return response;
  try {
    const endpoint = new URL("/.netlify/functions/shop-discovery", url.origin);
    endpoint.searchParams.set("id", id);
    if (url.searchParams.has("variant")) endpoint.searchParams.set("variant", url.searchParams.get("variant")!);
    const dataResponse = await fetch(endpoint, { signal: AbortSignal.timeout(2500) });
    if (!dataResponse.ok) return response;
    const data = await dataResponse.json();
    const html = await response.text();
    const schema = JSON.stringify(data.schema).replace(/</g, "\\u003c");
    // Metadata is outside React's root. Preserve the server-rendered component
    // markup so React can hydrate; the existing catalog updates visible prices.
    const enhanced = html.replace(/(<script id="structured-data" type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (_, start, end) => start + schema + end);
    const headers = new Headers(response.headers);
    headers.delete("content-length"); headers.delete("etag");
    headers.set("Cache-Control", "public, max-age=60, must-revalidate");
    return new Response(enhanced, { status: response.status, headers });
  } catch { return response; }
};

export const config = { path: "/shop/*" };
