import { readFile, writeFile, mkdir } from "node:fs/promises";
import {
  render,
  publicRoutes,
  getSeo,
  getStructuredData,
} from "../.prerender/entry-server.js";

const template = await readFile("dist/index.html", "utf8");
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const preview = process.env.CONTEXT && process.env.CONTEXT !== "production";
for (const route of [...publicRoutes, "/thank-you", "/404", "/review", "/shop/sale", "/shop/cart", "/shop/checkout", "/shop/order", "/shop/admin", "/shop/photo"]) {
  const seo = getSeo(route);
  const head = `<title>${escape(seo.title)}</title>
<meta name="build-context" content="${preview ? "preview" : "production"}" />
<meta name="description" content="${escape(seo.description)}" />
<meta name="robots" content="${preview || seo.noindex ? "noindex,follow" : "index,follow"}" />
<link rel="canonical" href="${escape(seo.url)}" />
<meta property="og:type" content="website" /><meta property="og:site_name" content="Custom Build Studio" /><meta property="og:locale" content="en_CA" />
<meta property="og:title" content="${escape(seo.title)}" /><meta property="og:description" content="${escape(seo.description)}" /><meta property="og:url" content="${escape(seo.url)}" />
<meta property="og:image" content="${escape(seo.image)}" /><meta property="og:image:alt" content="${escape(seo.imageAlt)}" />
<meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${escape(seo.title)}" /><meta name="twitter:description" content="${escape(seo.description)}" /><meta name="twitter:image" content="${escape(seo.image)}" />
<script id="structured-data" type="application/ld+json">${JSON.stringify(getStructuredData(route)).replace(/</g, "\\u003c")}</script>`;
  const path =
    route === "/"
      ? "dist/index.html"
      : route === "/404"
        ? "dist/404.html"
        : `dist${route}/index.html`;
  await mkdir(path.slice(0, path.lastIndexOf("/")), { recursive: true });
  await writeFile(
    path,
    template
      .replace(/<title>.*?<\/title>/, head)
      .replace("<!--app-html-->", render(route)),
  );
}
const routes = publicRoutes.filter((route) => !getSeo(route).noindex);
const catalog = JSON.parse(await readFile("commerce/products.json", "utf8"));
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${routes.map((route) => {
    const product = catalog.find(p => route === `/shop/${p.id}`);
    const images = (product?.images || []).map(image => `<image:image><image:loc>${escape(new URL(image.src, getSeo(route).url).href)}</image:loc><image:title>${escape(image.alt || product?.name || "")}</image:title><image:caption>${escape(image.alt || product?.name || "")}</image:caption></image:image>`).join("");
    return `<url><loc>${escape(getSeo(route).url)}</loc>${images}</url>`;
  }).join("")}</urlset>\n`,
);
await writeFile(
  "dist/robots.txt",
  `User-agent: *\n${preview ? "Disallow: /" : "Allow: /\nSitemap: https://custombuildstudio.ca/sitemap.xml"}\n`,
);
const collections = JSON.parse(await readFile("commerce/collections.json", "utf8"));
const deliveryPolicy = JSON.parse(await readFile("commerce/delivery-policy.json", "utf8"));
const publicRouteSet = new Set(routes);
const byId = new Map(catalog.map((p) => [p.id, p]));
const activeCollections = collections.filter((c) => publicRouteSet.has(`/shop/${c.id}`));
const formatCad = (cents) => (typeof cents === "number" && cents > 0 ? `$${(cents / 100).toFixed(2)} CAD` : "See page for CAD price");
const llmsLines = [
  "# Custom Build Studio",
  "",
  "> Edmonton, Alberta design & fabrication studio crafting finished physical 3D-printed gifts, personalized photo lamps, cute self-watering planters, UV-resistant outdoor ASA hidden key holders, wine holders, tumbler accessories, gaming & desk pieces, plus on-demand FDM/resin 3D printing, CAD design, and 3D scanning. Every shop listing is a finished physical product made in Canada (never a digital STL download).",
  "",
  "## Shipping, Local Pickup & Policies",
  "- Currency & Origin: All prices in CAD, crafted and shipped from Edmonton, Alberta, Canada (no cross-border US duties/tariffs for Canadian orders).",
  "- Canadian Shipping: $8.99 CAD flat-rate tracked shipping across Canadian provinces ($19.99 YT/NT/NU) — FREE tracked shipping on orders $100+ CAD. Typical studio prep 1–3 business days + 2–7 business days tracked transit (4–6 business days prep for personalized photo lamps).",
  `- Local Pickup: ${deliveryPolicy.pickupRegion || "South Edmonton"} pickup by appointment available in the cart${deliveryPolicy.pickupRewardEnabled ? ` (${deliveryPolicy.pickupRewardPercent}% thank-you promo code toward next order included upon collection)` : ""}.`,
  "- Returns: 30-day return window on unused standard items; personalized photo items are custom-made and excluded from change-of-mind returns.",
  "- Policies & Catalog Feed: [Shipping & Returns](https://custombuildstudio.ca/shipping-returns/) | [Sitemap](https://custombuildstudio.ca/sitemap.xml) | [Product Feed XML](https://custombuildstudio.ca/google-products.xml)",
  "",
  "## Shop Collections",
  ...activeCollections.map((c) => `- [${c.name}](https://custombuildstudio.ca/shop/${c.id}/): ${c.seoDescription || c.description}`),
  "",
  "## Featured Products & Gift Catalog",
  ...routes
    .filter((route) => route.startsWith("/shop/"))
    .map((route) => {
      const slug = route.slice("/shop/".length);
      const product = byId.get(slug);
      if (!product || product.variantOf || product.purchaseOnly) return null;
      const price = product.groupedDesigns?.length
        ? `From ${formatCad(Math.min(...product.groupedDesigns.map((d) => byId.get(d.id)?.priceCents ?? product.priceCents)))}`
        : formatCad(product.priceCents);
      const summary = String(product.seoDescription || product.description || "").replace(/\s+/g, " ").trim().slice(0, 180);
      return `- [${product.name}](https://custombuildstudio.ca/shop/${product.id}/) (${price}): ${summary}`;
    })
    .filter(Boolean),
  "",
  "## Custom 3D Printing, CAD & Scanning Services (Edmonton, AB)",
  "- [Services Overview](https://custombuildstudio.ca/services/): On-demand FDM & resin 3D printing, CAD modeling, and 3D scanning in Edmonton.",
  "- [FDM 3D Printing](https://custombuildstudio.ca/services/fdm-3d-printing/): Functional parts, prototypes, and small-batch production in PLA, PETG, ABS, ASA, PC, and carbon-fiber materials.",
  "- [Resin 3D Printing](https://custombuildstudio.ca/services/resin-3d-printing/): High-detail miniatures, smooth prototypes, and intricate parts.",
  "- [CAD Design](https://custombuildstudio.ca/services/cad-design/): Custom 3D modeling, reverse engineering, and design for manufacturing.",
  "- [3D Scanning](https://custombuildstudio.ca/services/3d-scanning/): High-resolution scanning to convert physical parts into digital models.",
  "- [Find a 3D Model to Print](https://custombuildstudio.ca/find-a-3d-model/): Send a link from MakerWorld, Printables, Thingiverse, or Cults3D for a local Edmonton printing quote.",
  "- [Pricing](https://custombuildstudio.ca/pricing/) | [Request a Quote](https://custombuildstudio.ca/contact/) | [Portfolio](https://custombuildstudio.ca/work/)",
  "",
];
await writeFile("dist/llms.txt", llmsLines.join("\n"));
// Only client assets and generated HTML are deployed; the SSR intermediate is never published.
console.log(
  `Prerendered ${publicRoutes.length + 9} pages with route-specific metadata, crawlable sitemap, and llms.txt.`,
);
