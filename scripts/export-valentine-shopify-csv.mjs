import fs from "node:fs";
import path from "node:path";

const REPO = "C:/CUSTOM_BUILD_STUDIO/custom-build-studio-site";
const products = JSON.parse(fs.readFileSync(path.join(REPO, "commerce/products.json"), "utf8"));

const TARGET_IDS = new Set([
  // 18 New Valentine 2027 listings
  "nobody-bloom-bud-vase",
  "nobody-valentine-couple",
  "nobody-loves-embrace",
  "heart-instax-photo-gift-box",
  "sunae-woven-stash-table-lamp",
  "mailys-woven-table-lamp",
  "heart-shadow-box-lamp",
  "heart-bookend-bud-vase",
  "horizon-edc-charging-tray",
  "sweet-rose-ring-box",
  "bloom-frame-magnetic-photo",
  "ripple-heart-ring-box",
  "ripple-heart-gift-box",
  "amoline-heart-tray-polaroid",
  "amare-heart-phone-stand",
  "tulip-bud-vial-case",
  "rose-bloom-vial-case",
  "sweetheart-desk-proposal-box",
  // Repriced Drop 392 & Photo Holder Packs
  "bloom-glow-tealight-holder",
  "stacked-hearts-planter",
  "love-letters-photo-holder",
  "rose-garden-photo-holder",
  "rosy-heart-wine-holder",
  "personalized-photo-holder-designs-mix-pack-2",
  "personalized-photo-holder-designs-mix-pack",
]);

function csvEsc(val) {
  const s = String(val ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const headers = [
  "Handle",
  "Title",
  "Body (HTML)",
  "Vendor",
  "Product Category",
  "Type",
  "Tags",
  "Published",
  "Option1 Name",
  "Option1 Value",
  "Option2 Name",
  "Option2 Value",
  "Variant SKU",
  "Variant Grams",
  "Variant Inventory Tracker",
  "Variant Inventory Policy",
  "Variant Fulfillment Service",
  "Variant Price",
  "Variant Requires Shipping",
  "Variant Taxable",
  "Image Src",
  "Image Alt Text",
  "SEO Title",
  "SEO Description",
  "Status",
];

const rows = [headers.join(",")];
let skuCount = 0;

for (const p of products) {
  if (!TARGET_IDS.has(p.id) && p.listingGroup !== "personalized-photo-holder-designs") continue;
  if (p.id === "personalized-photo-holder-designs") continue; // grouped parent; child SKUs & mix-packs are exported individually

  const handle = p.shopifyHandle || p.id;
  const bodyHtml = `<p>${p.description}</p><p><strong>Included:</strong> ${p.included}</p>${p.dimensions ? `<p><strong>Size:</strong> ${p.dimensions}</p>` : ""}`;
  const tags = ["Valentine 2027", p.category, ...(p.searchKeywords || []).slice(0, 6)].filter(Boolean).join(", ");
  const variants = p.variants?.length
    ? p.variants
    : [{ id: p.id, label: "Standard", priceCents: p.priceCents }];

  let firstRow = true;
  for (const v of variants) {
    const priceStr = (v.priceCents / 100).toFixed(2);
    // Both Delivered SKU and -pickup partner SKU (under deliveryPolicy v2 pickupPriceDifferenceCents = 0)
    for (const mode of ["delivered", "pickup"]) {
      const sku = mode === "pickup" ? `${v.id}-pickup` : v.id;
      const fulfillmentLabel = mode === "pickup" ? "Edmonton Pickup (Free)" : "Tracked Shipping ($8.99 / Free $80+)";
      const img = firstRow && p.images?.[0] ? `https://custombuildstudio.ca${p.images[0].src}` : "";
      const alt = firstRow && p.images?.[0] ? p.images[0].alt : "";

      rows.push([
        handle,
        firstRow ? p.name : "",
        firstRow ? bodyHtml : "",
        firstRow ? "Custom Build Studio" : "",
        firstRow ? "Home & Garden > Decor" : "",
        firstRow ? p.category : "",
        firstRow ? tags : "",
        firstRow ? "TRUE" : "",
        firstRow ? (p.variantLabel || "Option") : "",
        v.label,
        firstRow ? "Fulfillment" : "",
        fulfillmentLabel,
        sku,
        "250",
        "",
        "continue",
        "manual",
        priceStr,
        mode === "delivered" ? "TRUE" : "FALSE",
        "FALSE",
        img,
        alt,
        firstRow ? (p.seoTitle || p.name) : "",
        firstRow ? (p.seoDescription || "") : "",
        firstRow ? "active" : "",
      ].map(csvEsc).join(","));
      firstRow = false;
      skuCount++;
    }
  }
}

const docsDir = path.join(REPO, "docs");
fs.mkdirSync(docsDir, { recursive: true });
const outCsv = path.join(docsDir, "valentine-2027-shopify-sync-pack.csv");
fs.writeFileSync(outCsv, rows.join("\n") + "\n", "utf8");
console.log(`✓ Wrote ${outCsv} (${skuCount} Delivered + Pickup variant rows)`);
