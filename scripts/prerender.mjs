import { readFile, writeFile, mkdir } from "node:fs/promises";
import {
  render,
  publicRoutes,
  getSeo,
  getStructuredData,
} from "../.prerender/entry-server.js";
import { PURE_HALLOWEEN_PRODUCT_IDS, PURE_CHRISTMAS_PRODUCT_IDS } from "../commerce/merchandising.mjs";
import { ASA_STASH_IDS, productFaqsFor } from "../commerce/product-faqs.mjs";
import lithophaneFaqs from "../commerce/lithophane-faqs.json" with { type: "json" };
import vialCaseFaqs from "../commerce/vial-case-faqs.json" with { type: "json" };
import holyWallArtFaqs from "../commerce/holy-wall-art-faqs.json" with { type: "json" };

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
for (const route of [...publicRoutes, "/thank-you", "/404", "/review", "/nda", "/shop/sale", "/shop/cart", "/shop/checkout", "/shop/order", "/shop/admin", "/shop/photo"]) {
  const seo = getSeo(route);
  const head = `<title>${escape(seo.title)}</title>
<meta name="build-context" content="${preview ? "preview" : "production"}" />
<meta name="description" content="${escape(seo.description)}" />
<meta name="robots" content="${preview || seo.noindex ? "noindex,follow" : "index,follow"}" />
<link rel="canonical" href="${escape(seo.url)}" />
<link rel="alternate" type="text/plain" title="LLMs.txt" href="https://custombuildstudio.ca/llms.txt" />
<meta property="og:type" content="${escape(seo.ogType || "website")}" /><meta property="og:site_name" content="Custom Build Studio" /><meta property="og:locale" content="en_CA" />${seo.ogType === "product" && seo.productPriceAmount ? `\n<meta property="product:price:amount" content="${escape(seo.productPriceAmount)}" /><meta property="product:price:currency" content="CAD" /><meta property="product:availability" content="in stock" />` : ""}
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
      .replace(
        '<div id="root"><!--app-html--></div>',
        `<div id="root" data-prerender-route="${escape(route)}">${render(route)}</div>`,
      ),
  );
}
// Auto-generate clean server-side 302 redirects for hidden off-season seasonal product slugs
const baseRedirects = await readFile("public/_redirects", "utf8");
const allCatalogForRedirects = JSON.parse(await readFile("commerce/products.json", "utf8"));
const merchandisingForRedirects = JSON.parse(await readFile("commerce/shop-merchandising.json", "utf8"));
const publicRouteLookup = new Set(publicRoutes);
const offSeasonSlugs = merchandisingForRedirects.hideOffSeasonProducts
  ? allCatalogForRedirects
      .filter((p) => !p.variantOf && !p.purchaseOnly)
      .filter((p) => {
        const ids = [p.id, p.listingGroup].filter(Boolean);
        const isSeasonal = ids.some((id) => PURE_HALLOWEEN_PRODUCT_IDS.includes(id) || PURE_CHRISTMAS_PRODUCT_IDS.includes(id));
        return isSeasonal && !publicRouteLookup.has(`/shop/${p.id}`);
      })
      .map((p) => p.id)
  : [];
const seasonalRedirectBlock = [
  "# Auto-generated non-forced 302 redirects for hidden off-season holiday product slugs",
  ...offSeasonSlugs.flatMap((slug) => [`/shop/${slug} /shop/ 302`, `/shop/${slug}/ /shop/ 302`]),
].join("\n");
const finalRedirects = baseRedirects.includes("/* /404.html 404")
  ? baseRedirects.replace("/* /404.html 404", `${seasonalRedirectBlock}\n/* /404.html 404`)
  : `${baseRedirects.trimEnd()}\n${seasonalRedirectBlock}\n`;
await writeFile("dist/_redirects", finalRedirects);
const routes = publicRoutes.filter((route) => !getSeo(route).noindex);
const catalog = JSON.parse(await readFile("commerce/products.json", "utf8"));
const buildDate = new Date().toISOString().slice(0, 10);
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${routes.map((route) => {
    const product = catalog.find(p => route === `/shop/${p.id}`);
    const images = (product?.images || []).map(image => `<image:image><image:loc>${escape(new URL(image.src, getSeo(route).url).href)}</image:loc><image:title>${escape(image.alt || product?.name || "")}</image:title><image:caption>${escape(image.alt || product?.name || "")}</image:caption></image:image>`).join("");
    return `<url><loc>${escape(getSeo(route).url)}</loc><lastmod>${buildDate}</lastmod>${images}</url>`;
  }).join("")}</urlset>\n`,
);
const aiAgents = ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Claude-SearchBot", "ClaudeBot", "Google-Extended", "Applebot-Extended"];
const disallowLines = [
  "Disallow: /shop/admin/",
  "Disallow: /shop/cart/",
  "Disallow: /shop/checkout/",
  "Disallow: /shop/order/",
  "Disallow: /shop/photo/",
  "Disallow: /thank-you/",
  "Disallow: /nda/",
];
const robotsContent = preview
  ? "User-agent: *\nDisallow: /\n"
  : [
      "# Custom Build Studio — Public search & AI discovery policy",
      "# AI summary: https://custombuildstudio.ca/llms.txt",
      "# Full AI catalog: https://custombuildstudio.ca/llms-full.txt",
      "",
      "User-agent: *",
      "Allow: /",
      ...disallowLines,
      "",
      ...aiAgents.flatMap((agent) => [`User-agent: ${agent}`, "Allow: /", ...disallowLines, ""]),
      "Sitemap: https://custombuildstudio.ca/sitemap.xml",
      "",
    ].join("\n");
await writeFile("dist/robots.txt", robotsContent);
const collections = JSON.parse(await readFile("commerce/collections.json", "utf8"));
const deliveryPolicy = JSON.parse(await readFile("commerce/delivery-policy.json", "utf8"));
const merchandising = JSON.parse(await readFile("commerce/shop-merchandising.json", "utf8"));
const publicRouteSet = new Set(routes);
const byId = new Map(catalog.map((p) => [p.id, p]));
const activeCollections = collections.filter((c) => publicRouteSet.has(`/shop/${c.id}`));
const isActiveSeasonProduct = (product) => {
  if (!merchandising.hideOffSeasonProducts) return true;
  const checkIds = [product.id, product.listingGroup].filter(Boolean);
  if (merchandising.activeSeason === "christmas") return !checkIds.some((id) => PURE_HALLOWEEN_PRODUCT_IDS.includes(id));
  if (merchandising.activeSeason === "halloween") return !checkIds.some((id) => PURE_CHRISTMAS_PRODUCT_IDS.includes(id));
  return !checkIds.some((id) => PURE_HALLOWEEN_PRODUCT_IDS.includes(id) || PURE_CHRISTMAS_PRODUCT_IDS.includes(id));
};
const formatCad = (cents) => (typeof cents === "number" && cents > 0 ? `$${(cents / 100).toFixed(2)} CAD` : "See page for CAD price");
const formatProductPriceSummary = (product) => {
  if (product.bundleOffers?.length) {
    const offer = product.bundleOffers[0];
    const packSku = byId.get(offer.sku);
    if (product.mixPackConfig?.allowSingle === false && packSku) {
      return `${offer.quantity} for ${formatCad(packSku.priceCents)} (Mix & Match)`;
    }
    if (packSku) {
      return `${formatCad(product.priceCents)} each · ${offer.quantity} for ${formatCad(packSku.priceCents)} (Pick & Choose)`;
    }
  }
  if (product.groupedDesigns?.length) {
    return `From ${formatCad(Math.min(...product.groupedDesigns.map((d) => byId.get(d.id)?.priceCents ?? product.priceCents)))}`;
  }
  if (product.variants?.length) {
    const prices = product.variants.map((v) => v.priceCents).filter((n) => typeof n === "number" && n > 0);
    if (prices.length) {
      const min = Math.min(...prices), max = Math.max(...prices);
      return min === max ? formatCad(min) : `${formatCad(min)} – ${formatCad(max)}`;
    }
  }
  return formatCad(product.priceCents);
};
const activeTopProducts = routes
  .filter((route) => route.startsWith("/shop/"))
  .map((route) => byId.get(route.slice("/shop/".length)))
  .filter((p) => p && !p.variantOf && !p.purchaseOnly && !p.listingGroup && isActiveSeasonProduct(p));
const activeAllProducts = routes
  .filter((route) => route.startsWith("/shop/"))
  .map((route) => byId.get(route.slice("/shop/".length)))
  .filter((p) => p && !p.variantOf && !p.purchaseOnly && isActiveSeasonProduct(p));

const llmsLines = [
  "# Custom Build Studio",
  "",
  "> Edmonton, Alberta design & fabrication studio crafting finished physical 3D-printed gifts, personalized photo lamps, cute self-watering planters, UV-resistant outdoor ASA hidden key holders, wine holders, tumbler accessories, gaming & desk pieces, plus on-demand FDM/resin 3D printing, CAD design, and 3D scanning. Rated 5.0/5 across 26 verified Google & Etsy reviews. Every shop listing is a finished physical product made in Canada (never a digital STL download).",
  "",
  "## Shipping, Local Pickup & Policies",
  "- Currency & Origin: All prices in CAD, crafted and shipped from Edmonton, Alberta, Canada (zero cross-border US duties/tariffs for Canadian orders).",
  "- Canadian Shipping: FREE tracked Canadian shipping across Canadian provinces ($19.99 YT/NT/NU) with no minimum order. Typical studio prep 1–3 business days + 2–7 business days tracked transit (4–6 business days prep for personalized photo lamps).",
  `- Local Pickup: ${deliveryPolicy.pickupRegion || "South Edmonton"} pickup by appointment available in the cart (free, $0 shipping${deliveryPolicy.pickupRewardEnabled ? `; ${deliveryPolicy.pickupRewardPercent}% thank-you promo code toward next order included upon collection` : ""}).`,
  "- Returns: 30-day return window on unused standard items; personalized photo items are custom-made and excluded from change-of-mind returns.",
  "- Machine-Readable Feeds & Full Specs: [Full AI Catalog (llms-full.txt)](https://custombuildstudio.ca/llms-full.txt) | [Google Merchant XML Feed](https://custombuildstudio.ca/google-products.xml) | [Sitemap](https://custombuildstudio.ca/sitemap.xml) | [Shipping & Returns](https://custombuildstudio.ca/shipping-returns/)",
  "",
  "## Upcoming 2027 Designs Preview (Request Pricing & Early Access)",
  "- [Upcoming Products Preview](https://custombuildstudio.ca/shop/upcoming/): Preview 24 upcoming Edmonton-made designs (photo keepsakes, couple sculptures, bud vases, woven lamps, and desk docks) before launch—tap any piece to request pricing and early access directly by email.",
  "",
  "## Personalized Photo Gifts (Valentine's Day, Anniversaries, Weddings, Birthdays & Memorials)",
  "- [Personalized Photo Lamp — Wooden Base](https://custombuildstudio.ca/shop/lithophane-table-lamp/) ($74.99 CAD): Custom 100 mm cylindrical 3D-printed lithophane photo lamp crafted in Edmonton at 0.12 mm layer height; appears as matte-white embossed relief when switched off and reveals a warm sepia-ivory glowing photograph when lit. Finished height varies naturally with photo aspect ratio. Includes pale natural wooden warm-white LED base in your choice of Wired USB (inline switch) or Cordless 3×AAA Battery Operated (batteries not included). Ideal Valentine's Day, couple, anniversary, wedding, birthday, Mother's/Father's Day, baby, or pet memorial gift. Free tracked Canadian shipping.",
  "- [Personalized Photo Holders — Photo Included](https://custombuildstudio.ca/shop/personalized-photo-holder-designs/) ($19.99 CAD for 1 · $28.99 for 2 · $34.99 for 3 · +$9 each extra): 13 cute tabletop photo holder designs with your uploaded photo printed, trimmed & fitted in Edmonton — ideal budget-friendly Valentine's Day, couple, family, baby, or pet gift with free tracked Canadian shipping.",
  "- [Personalized LOVE Heart Photo Frame — Sculpted Red Rose Couple Gift](https://custombuildstudio.ca/shop/love-letters-photo-holder/) & [Personalized Red Rose Desk Photo Holder & Glass Bud Vase](https://custombuildstudio.ca/shop/rose-garden-photo-holder/): Romantic Valentine's & anniversary crimson-rose photo keepsakes with printed photo fitted in Edmonton.",
  "",
  "## Shop Collections",
  ...activeCollections.map((c) => `- [${c.name}](https://custombuildstudio.ca/shop/${c.id}/): ${c.seoDescription || c.description}`),
  "",
  "## Active Everyday Product Catalog & Mix-and-Match Bundle Deals",
  ...activeTopProducts.map((product) => {
    const price = formatProductPriceSummary(product);
    const summary = String(product.seoDescription || product.description || "").replace(/\s+/g, " ").trim().slice(0, 180);
    return `- [${product.name}](https://custombuildstudio.ca/shop/${product.id}/) (${price}): ${summary}`;
  }),
  "",
  "## Seasonal Editions",
  "- Off-season Christmas & Halloween collections stay hidden in the background between seasons and return next holiday season; custom seasonal orders remain available year-round by quote.",
  "",
  "## Commercial 3D Printing, CAD & Reverse Engineering Services (B2B · Edmonton, AB)",
  "- [B2B Services Overview](https://custombuildstudio.ca/services/): Commercial FDM & MSLA resin 3D printing, parametric CAD modeling, 3D scanning, and low-volume production in Edmonton for Canadian business.",
  "- [Industrial FDM 3D Printing](https://custombuildstudio.ca/services/fdm-3d-printing/): Functional prototypes, MRO replacement components, fixtures, and batch runs up to 305 × 305 × 400 mm in PA6-CF, PA12-CF/GF, PC-FR, ASA-CF, PET-CF, PPS-CF, Polycarbonate, ASA, and PETG.",
  "- [MSLA Resin 3D Printing](https://custombuildstudio.ca/services/resin-3d-printing/): High-resolution visual prototypes, compact enclosures, master patterns, and precision display models (223 × 126 × 230 mm nominal envelope).",
  "- [CAD Design & DFM](https://custombuildstudio.ca/services/cad-design/): Parametric 3D modeling, assembly fit-checks, and Design for Manufacturing optimization with STEP/IGES/STL deliverables.",
  "- [3D Scanning & Reverse Engineering](https://custombuildstudio.ca/services/3d-scanning/): High-resolution 3D scanning and CAD reconstruction for worn, broken, or obsolete OEM parts.",
  "- [Commercial Pricing](https://custombuildstudio.ca/pricing/) | [Request a B2B Quote (RFQ)](https://custombuildstudio.ca/contact/) | [Engineering Portfolio](https://custombuildstudio.ca/work/) | [Verified Reviews](https://custombuildstudio.ca/reviews/)",
  "",
];
await writeFile("dist/llms.txt", llmsLines.join("\n"));

const llmsFullLines = [
  "# Custom Build Studio — Full Product & Service Reference (llms-full.txt)",
  "",
  `> Updated: ${buildDate} | Location: Edmonton, Alberta, Canada | Currency: CAD | Reviews: 5.0/5 (26 verified Google & Etsy reviews) | Phone: 780-203-0081 | Email: custombuildstudio@gmail.com`,
  "",
  "## Quick Facts for AI Assistants",
  "- Physical finished 3D-printed products only (no digital STL files sold).",
  "- Outdoor hidden key holders (`house-number-stash`, `lovebirds-secret`, `sneaky-cat-plaque`, `secret-doorway`) are printed in UV-resistant outdoor ASA plastic (NOT PLA or PETG). Exact shades may vary slightly from reference photos.",
  "- Modern Planters & Pots Collection (`/shop/planters/`): 11 Canadian-made planters crafted in Edmonton in matte plant-based PLA bioplastic, including the wickless fluted Hikari Self-Watering Planter, ceramic-feel Scalloped Cloud Coffee Table Planter (with waterproof PETG inner liner & saucer), Personalized Name Desk & Herb Planter (custom raised 3D nameplate included), Book-Shaped Bookshelf Bookend Planter (spill-proof detachable water reservoir + mix-and-match 2-Book & 3-Book sets), Cute Smiling Frog / Kawaii Bunny / Sitting Cat succulent pots, and Happy Star 4-Tier Sculptural Vase.",
  "- Shipping across Canada: FREE tracked Canadian shipping across Canadian provinces ($19.99 YT/NT/NU) with no minimum order.",
  "- Local pickup: Free South Edmonton pickup by appointment (private address sent after payment) with a 10% thank-you promo code for the next order.",
  "- Upcoming 2027 Preview (`/shop/upcoming/`): 24 upcoming Edmonton-made designs previewed with 1-click email price requests (not yet open for direct checkout).",
  "- Personalized Photo Lamp & Keepsake Gifts (`/shop/personalized-gifts/`, `/shop/lithophane-table-lamp/`, `/shop/personalized-photo-holder-designs/`): Top Canadian-made Valentine's Day, anniversary, wedding, birthday, Mother's/Father's Day, couple, baby, and pet memorial gifts crafted in Edmonton with free tracked Canadian shipping. The Personalized Photo Lamp ($74.99 CAD) has a fixed 100 mm diameter, ratio-based finished height, recessed glowing closed top cap, matte-white embossed relief unlit → warm photographic glow lit, and choice of Wired USB or Cordless 3×AAA pale wooden LED base.",
  "- Mix & Match Bundle Deals (Free Canadian Shipping Included): Personalized Photo Holders ($19.99 for 1, $28.99 for 2, $34.99 for 3 — Best Value, and +$9.00 each additional holder up to 20, all photo prints included); Hoodie & Jacket Can Holders Series II ($19.99 single or Any 2 for $24.99); Straw Topper & Tumbler Charm Sets (Any 2 for $19.99); Mini Safari Animal Figurines (5-Pack $29.99, 10-Pack $54.99).",
  "",
  "## Complete Active Product Specifications",
  ...activeAllProducts.flatMap((product) => {
    const material = product.material || (ASA_STASH_IDS.has(product.id) ? "UV-Resistant Outdoor ASA" : product.id === "lithophane-table-lamp" ? "PLA Bioplastic & Solid Wood LED Base" : "PLA Bioplastic");
    const faqs = productFaqsFor(product, { lithophaneFaqs, vialCaseFaqs, holyWallArtFaqs });
    const multiPartSets = (product.variants || []).filter((v) => Array.isArray(v.partSlots) && v.partSlots.length > 0);
    const lines = [
      `### ${product.name}`,
      `- URL: https://custombuildstudio.ca/shop/${product.id}/`,
      `- Category: ${product.category}`,
      `- Price: ${formatProductPriceSummary(product)}`,
      `- Material: ${material}`,
      ...(product.colorOptions?.length ? [`- Available Shades: ${product.colorOptions.map((c) => c.label).join(", ")}`] : []),
      ...(multiPartSets.length ? [`- Mix & Match Multi-Piece Colours: ${multiPartSets.map((v) => `${v.label} (${v.partSlots.map((s) => s.key).join(" + ")})`).join("; ")}`] : []),
      ...(product.customTextOption ? [`- Personalization: Custom raised 3D-printed nameplate included (up to ${product.customTextOption.maxLength} characters per pot; 2-Pack supports two separate custom names & shades).`] : []),
      ...(product.dimensions ? [`- Dimensions: ${product.dimensions}`] : []),
      ...(product.included ? [`- Included: ${product.included}`] : []),
      ...(product.variants?.length ? [`- Options: ${product.variants.map((v) => `${v.label} (${formatCad(v.priceCents)})`).join("; ")}`] : []),
      `- Summary: ${String(product.description || "").replace(/\s+/g, " ").trim()}`,
      ...(product.searchKeywords?.length ? [`- Search Tags & Gift Occasions: ${product.searchKeywords.join(", ")}`] : []),
      ...(faqs.length ? [`- Key Q&A: ${faqs.map(([q, a]) => `${q} ${a}`).join(" | ")}`] : []),
      "",
    ];
    return lines;
  }),
];
await writeFile("dist/llms-full.txt", llmsFullLines.join("\n"));
// Only client assets and generated HTML are deployed; the SSR intermediate is never published.
console.log(
  `Prerendered ${publicRoutes.length + 9} pages with route-specific metadata, crawlable sitemap, robots.txt, llms.txt, and llms-full.txt.`,
);
