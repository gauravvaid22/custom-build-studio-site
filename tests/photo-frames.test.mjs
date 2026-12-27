import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import source from "../commerce/photo-frames-source.json" with { type: "json" };
import products from "../commerce/products.json" with { type: "json" };
import collections from "../commerce/collections.json" with { type: "json" };
import pricing from "../commerce/pricing.json" with { type: "json" };
import deliveryPolicy from "../commerce/delivery-policy.json" with { type: "json" };
import { discoveryProducts, fetchDiscoveryCatalog, merchantFeed, discoverySchema } from "../commerce/search-discovery.mjs";

test("every drop design includes personalization and correctly mapped media and source dimensions", () => {
  assert.equal(source.products.length, 13);
  const personalized = collections.find(c => c.id === "personalized-gifts");
  const frames = collections.find(c => c.id === "photo-frames");
  for (const item of source.products) {
    const product = products.find(p => p.id === item.id);
    assert.ok(personalized.products.includes(product.listingGroup || item.id) && frames.products.includes(product.listingGroup || item.id));
    assert.equal(product.personalization.photoCount, 1);
    const expectedPriceCents = deliveryPolicy.active
      ? (product.basePriceCents ?? item.priceCents - pricing.pickupPriceDifferenceCents) + deliveryPolicy.defaultAllowanceCents
      : item.priceCents;
    assert.equal(product.priceCents, expectedPriceCents);
    assert.ok((product.basePriceCents ?? product.priceCents - pricing.pickupPriceDifferenceCents) >= 1499);
    assert.ok(product.dimensions.includes(item.bodyMm.join(" × ")));
    assert.match(product.included, /photo printed, trimmed and fitted/);
    assert.equal(product.images.length, 4);
    for (const image of product.images) for (const path of [image.src, image.thumb]) assert.ok(existsSync("public" + path), path);
    assert.ok(existsSync("public" + product.video));
  }
});

test("photo frame search offers use verified Shopify delivered prices and exclude private photos, pickup SKUs, and hidden add-on SKUs", async () => {
  const frames = discoveryProducts.filter(p => p.personalization);
  assert.ok(frames.length >= 13, `expected at least 13 personalized discovery products, got ${frames.length}`);
  assert.equal(
    discoveryProducts.some(p => p.id === "personalized-photo-holder-addon"),
    false,
    "personalized-photo-holder-addon must be purchaseOnly and excluded from discoveryProducts",
  );
  const data = Object.fromEntries(frames.map(p => [`p${discoveryProducts.indexOf(p)}`, { title: p.name, variants: { nodes: (p.variants?.length ? p.variants : [{ id: p.id, priceCents: p.priceCents }]).flatMap(v => [
    {sku: v.id, price: {amount: (v.priceCents / 100).toFixed(2), currencyCode: "CAD"}, availableForSale: true},
    {sku: `${v.id}-pickup`, price: {amount: "19.99", currencyCode: "CAD"}, availableForSale: true},
  ])}}]));
  const catalog = await fetchDiscoveryCatalog("test", async () => Response.json({data}));
  assert.equal(catalog.length, frames.length);
  const feed = merchantFeed(catalog);
  assert.doesNotMatch(feed, /-pickup|\/shop\/photo\?|token=|personalized-photo-holder-addon/);
  assert.match(feed, /photo print|photo printed/i);
  const validCrumbs = new Set([
    collections.find(c => c.id === "photo-frames")?.name,
    collections.find(c => c.id === "roses-hearts-gifts")?.name,
    collections.find(c => c.id === "valentines-gifts")?.name,
    collections.find(c => c.id === "personalized-gifts")?.name,
  ].filter(Boolean));
  for (const item of catalog) {
    const schemaNode = discoverySchema(item)["@graph"][0];
    if (schemaNode["@type"] === "ProductGroup") {
      assert.equal(schemaNode.hasVariant[0].offers.price, (item.variants[0].priceCents / 100).toFixed(2));
    } else {
      assert.equal(schemaNode.offers.price, (item.priceCents / 100).toFixed(2));
    }
    const crumbName = discoverySchema(item)["@graph"][1].itemListElement[2].name;
    assert.ok(validCrumbs.has(crumbName), crumbName);
  }
});

test("personalized photo holders support flexible any-quantity deal ladder ($19.99 / $28.99 / $34.99 / +$9 extra) and hidden add-on SKU", () => {
  const parent = products.find(p => p.id === "personalized-photo-holder-designs");
  const pack3 = products.find(p => p.id === "personalized-photo-holder-designs-mix-pack");
  const addon = products.find(p => p.id === "personalized-photo-holder-addon");
  assert.ok(parent && pack3 && addon);
  assert.equal(parent.priceCents, 1999);
  assert.equal(parent.bundleOffers?.[0]?.quantity, 3);
  assert.equal(parent.bundleOffers?.[0]?.sku, "personalized-photo-holder-designs-mix-pack");
  assert.equal(parent.addonPricing?.sku, "personalized-photo-holder-addon");
  assert.equal(parent.addonPricing?.extraPriceCents, 900);
  assert.equal(parent.addonPricing?.maxQuantity, 20);
  assert.equal(pack3.priceCents, 3499);
  assert.equal(pack3.purchaseOnly, true);
  assert.equal(pack3.personalization?.photoCount, 3);
  assert.equal(addon.priceCents, 900);
  assert.equal(addon.purchaseOnly, true);
  assert.equal(addon.shopifyHandle, "personalized-photo-holder-addon");
  assert.equal(addon.personalization?.photoCount, 1);
});

test("deal ladder pricing math and anti-loophole cart normalization work across qty 1..8", async () => {
  const {
    computePhotoHolderTotalCents,
    computePhotoHolderSavingsCents,
    normalizePhotoHolderCart,
    PHOTO_HOLDER_ADDON_SKU,
    PHOTO_HOLDER_PACK3_SKU,
    PHOTO_HOLDER_DEFAULT_FALLBACK_SKU,
  } = await import("../src/lib/photoHolderPricing.ts");

  assert.equal(computePhotoHolderTotalCents(1, 1999, 3499, 900), 1999);
  assert.equal(computePhotoHolderTotalCents(2, 1999, 3499, 900), 2899);
  assert.equal(computePhotoHolderTotalCents(3, 1999, 3499, 900), 3499);
  assert.equal(computePhotoHolderTotalCents(4, 1999, 3499, 900), 4399);
  assert.equal(computePhotoHolderTotalCents(5, 1999, 3499, 900), 5299);
  assert.equal(computePhotoHolderTotalCents(6, 1999, 3499, 900), 6199);
  assert.equal(computePhotoHolderTotalCents(7, 1999, 3499, 900), 7099);
  assert.equal(computePhotoHolderTotalCents(8, 1999, 3499, 900), 7999);
  assert.equal(computePhotoHolderSavingsCents(3, 1999, 3499, 900), 2498);
  assert.equal(computePhotoHolderSavingsCents(4, 1999, 3499, 900), 3597);

  const baseIds = new Set(source.products.map(p => p.id));

  // Case 1: Anchor 3-pack present → add-on stays $9.00
  const withPack = [
    { lineId: "pack:1", id: PHOTO_HOLDER_PACK3_SKU, quantity: 1 },
    { lineId: "addon:1", id: PHOTO_HOLDER_ADDON_SKU, quantity: 1, attributes: [{ key: "Design SKU", value: "paw-hold-photo-frame" }] },
  ];
  assert.strictEqual(normalizePhotoHolderCart(withPack, baseIds), withPack);

  // Case 2: Customer deletes 3-pack leaving 2 add-ons → first promotes to $19.99 base SKU, second stays $9.00 add-on
  const orphanedTwo = [
    { lineId: "addon:1", id: PHOTO_HOLDER_ADDON_SKU, quantity: 1, attributes: [{ key: "Design SKU", value: "paw-hold-photo-frame" }, { key: "Holder design", value: "Paw Hold" }] },
    { lineId: "addon:2", id: PHOTO_HOLDER_ADDON_SKU, quantity: 1, attributes: [{ key: "Design SKU", value: "lavender-duo-photo-frame" }] },
  ];
  const promoted = normalizePhotoHolderCart(orphanedTwo, baseIds);
  assert.equal(promoted.length, 2);
  assert.equal(promoted[0].id, "paw-hold-photo-frame");
  assert.equal(promoted[0].quantity, 1);
  assert.equal(promoted[0].attributes.some(a => a.key === "Design SKU"), false);
  assert.equal(promoted[1].id, PHOTO_HOLDER_ADDON_SKU);

  // Case 3: Orphaned add-on with missing Design SKU falls back to default base SKU
  const missingSku = [{ lineId: "addon:3", id: PHOTO_HOLDER_ADDON_SKU, quantity: 1, attributes: [] }];
  const fallbackPromoted = normalizePhotoHolderCart(missingSku, baseIds);
  assert.equal(fallbackPromoted[0].id, PHOTO_HOLDER_DEFAULT_FALLBACK_SKU);
});
