import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { finalizePublicCatalog } from "../commerce/public-catalog.mjs";

const ROOT = process.cwd();
const products = JSON.parse(fs.readFileSync(path.join(ROOT, "commerce/products.json"), "utf8"));
const baseline = JSON.parse(fs.readFileSync(path.join(ROOT, "commerce/catalog-baseline.json"), "utf8"));
const collections = JSON.parse(fs.readFileSync(path.join(ROOT, "commerce/collections.json"), "utf8"));

const MULTI_COLOR_ROSE_IDS = [
  "love-letters-photo-holder",
  "rose-garden-photo-holder",
  "rosy-heart-wine-holder",
  "bloom-glow-tealight-holder",
];

test("all 4 live Rose & Heart listings expose 4 valid matte colorOptions mapped 1:1 to existing WebP photos", () => {
  for (const id of MULTI_COLOR_ROSE_IDS) {
    const product = products.find(p => p.id === id);
    const baseProd = baseline.products.find(p => p.id === id);
    assert.ok(product, `Missing ${id} in commerce/products.json`);
    assert.ok(baseProd, `Missing ${id} in commerce/catalog-baseline.json`);
    assert.deepEqual(product.colorOptions, baseProd.colorOptions, `${id} colorOptions must stay in sync with catalog-baseline.json`);
    assert.equal(product.colorOptions.length, 4, `${id} must offer 4 matte colour options`);

    const seenIndices = new Set();
    for (const opt of product.colorOptions) {
      assert.ok(opt.label && opt.spoolName && opt.hex, `${id} colour option missing label/spoolName/hex`);
      assert.ok(!/overture/i.test(opt.label) && !/overture/i.test(opt.spoolName), `${id} colour option must not expose filament brand name`);
      assert.equal(typeof opt.imageIndex, "number", `${id} swatch "${opt.label}" missing numeric imageIndex`);
      assert.ok(opt.imageIndex >= 0 && opt.imageIndex < product.images.length, `${id} swatch "${opt.label}" imageIndex out of range`);
      assert.ok(!seenIndices.has(opt.imageIndex), `${id} duplicate imageIndex ${opt.imageIndex}`);
      seenIndices.add(opt.imageIndex);

      const img = product.images[opt.imageIndex];
      assert.ok(fs.existsSync(path.join(ROOT, "public", img.src)), `Missing image on disk: ${img.src}`);
      assert.ok(fs.existsSync(path.join(ROOT, "public", img.thumb)), `Missing thumb on disk: ${img.thumb}`);
    }

    // Verify variantOf child SKUs also mirror colorOptions & images cleanly
    for (const child of products.filter(p => p.variantOf === id)) {
      assert.deepEqual(child.colorOptions, product.colorOptions, `${child.id} child colorOptions must match parent`);
      assert.equal(child.images.length, product.images.length, `${child.id} child images length must match parent`);
    }
  }

  // Bloom Glow must include its 5th Heart Shape photo and wire Heart Shape variant to index 4
  const bloom = products.find(p => p.id === "bloom-glow-tealight-holder");
  assert.equal(bloom.images.length, 5, "bloom-glow-tealight-holder must include 5-1200.webp Heart Shape photo");
  assert.equal(bloom.images[4].src, "/media/shop/bloom-glow-tealight-holder/5-1200.webp");
  const heartVariant = bloom.variants.find(v => v.id === "bloom-glow-tealight-holder-heart");
  assert.equal(heartVariant?.imageIndex, 4, "bloom-glow-tealight-holder-heart variant should point to index 4");
});

test("every product in commerce/products.json has valid colorOptions, images on disk, and zero stale pre-Free-Shipping prices in copy", () => {
  const byId = new Map(products.map(p => [p.id, p]));
  for (const p of products) {
    assert.ok(Array.isArray(p.images) && p.images.length > 0, `${p.id} must have at least one image`);
    for (const img of p.images) {
      if (img.src?.startsWith("/")) {
        assert.ok(fs.existsSync(path.join(ROOT, "public", img.src)), `${p.id} missing image on disk: ${img.src}`);
      }
      if (img.thumb?.startsWith("/")) {
        assert.ok(fs.existsSync(path.join(ROOT, "public", img.thumb)), `${p.id} missing thumb on disk: ${img.thumb}`);
      }
    }
    if (Array.isArray(p.colorOptions)) {
      for (const opt of p.colorOptions) {
        if (typeof opt.imageIndex === "number") {
          assert.ok(opt.imageIndex >= 0 && opt.imageIndex < p.images.length, `${p.id} color "${opt.label}" imageIndex out of bounds`);
        }
        if (opt.variantImages) {
          for (const [vid, idx] of Object.entries(opt.variantImages)) {
            assert.ok(idx >= 0 && idx < p.images.length, `${p.id} color "${opt.label}" variantImages[${vid}] out of bounds`);
          }
        }
      }
    }
    if (Array.isArray(p.variants)) {
      for (const v of p.variants) {
        const sku = byId.get(v.id);
        assert.ok(sku, `${p.id} variant ${v.id} missing child SKU record`);
        assert.equal(sku.priceCents, v.priceCents, `${p.id} variant ${v.id} price drift`);
        if (typeof v.imageIndex === "number") {
          assert.ok(v.imageIndex >= 0 && v.imageIndex < p.images.length, `${p.id} variant ${v.id} imageIndex out of bounds`);
        }
      }
    }
  }

  // Zero stale pre-Free-Shipping dollar prices inside live non-seasonal copy
  const live = products.filter(p => !p.variantOf && !p.purchaseOnly && !p.seasonal);
  for (const p of live) {
    const displayed = new Set([p.priceCents]);
    (p.variants || []).forEach(v => displayed.add(v.priceCents));
    (p.bundleOffers || []).forEach(b => {
      const sku = byId.get(b.sku);
      if (sku) displayed.add(sku.priceCents);
      if (b.priceCents) displayed.add(b.priceCents);
    });
    if (p.addonPricing?.extraPriceCents) {
      displayed.add(p.addonPricing.extraPriceCents);
      displayed.add(p.priceCents + p.addonPricing.extraPriceCents);
    }
    if (p.groupedDesigns) {
      for (const gd of p.groupedDesigns) {
        const child = byId.get(gd.id);
        if (child) displayed.add(child.priceCents);
        for (const oid of gd.optionIds || []) {
          const opt = byId.get(oid);
          if (opt) displayed.add(opt.priceCents);
        }
      }
    }
    if (p.listingGroup) {
      const parent = byId.get(p.listingGroup);
      for (const b of parent?.bundleOffers || []) {
        const sku = byId.get(b.sku);
        if (sku) displayed.add(sku.priceCents);
      }
    }
    for (const field of ["name", "description", "included", "notes", "seoTitle", "seoDescription"]) {
      const val = p[field];
      if (typeof val !== "string") continue;
      for (const match of val.matchAll(/\$(\d+(?:\.\d{2})?)/g)) {
        const cents = Math.round(parseFloat(match[1]) * 100);
        const ctx = val.slice(Math.max(0, match.index - 22), Math.min(val.length, match.index + 32));
        if (displayed.has(cents)) continue;
        if (/save \$|shipping|YT|NT|NU|under \$|second holder only \$|more!|off/i.test(ctx)) continue;
        assert.fail(`[${p.id}] ${field} has stale price ${match[0]} (displayed: ${[...displayed].map(c => `$${(c / 100).toFixed(2)}`).join(", ")}) in "${ctx.trim()}"`);
      }
    }
  }
});

test("finalizePublicCatalog backfills colorOptions, Bloom Glow 5th image, and updated price copy onto legacy Netlify Blobs snapshots", () => {
  const legacySnapshot = {
    revision: 999,
    products: structuredClone(products).map(p => {
      if (p.id === "love-letters-photo-holder") {
        delete p.colorOptions;
        p.description = 'Choose Small ($19.99) or Large ($35.99).';
        p.images[2].alt = "Empty Love Letters crimson LOVE frame showing heart-shaped photo bezel";
      }
      if (p.id === "bloom-glow-tealight-holder") {
        delete p.colorOptions;
        p.images = p.images.slice(0, 4);
        p.images[1].alt = "Heart-shaped sculpted red rose tealight";
        p.description = "Ready to glow right out of the box ($15.99 CAD).";
      }
      if (p.id === "hikari-self-watering-planter") {
        p.seoDescription = "Modern fluted planter ($33.99–$64.99 CAD).";
      }
      return p;
    }),
    collections: structuredClone(collections),
    rows: [],
  };

  const merged = finalizePublicCatalog(legacySnapshot, baseline, [], { validate: false });
  const love = merged.products.find(p => p.id === "love-letters-photo-holder");
  assert.equal(love.colorOptions?.length, 4, "love-letters-photo-holder colorOptions must backfill from baseline");
  assert.match(love.description, /\$24\.99/, "love-letters-photo-holder description must update stale $19.99 copy");
  assert.match(love.images[2].alt, /Blush Pink/, "love-letters-photo-holder legacy alt must update");

  const bloom = merged.products.find(p => p.id === "bloom-glow-tealight-holder");
  assert.equal(bloom.colorOptions?.length, 4, "bloom-glow-tealight-holder colorOptions must backfill");
  assert.equal(bloom.images.length, 5, "bloom-glow-tealight-holder 5th Heart Shape image must backfill");
  assert.match(bloom.description, /\$20\.99/, "bloom-glow-tealight-holder description must update stale $15.99 copy");

  const hikari = merged.products.find(p => p.id === "hikari-self-watering-planter");
  assert.match(hikari.seoDescription, /\$38\.99–\$69\.99/, "hikari seoDescription must update stale price copy");
});
