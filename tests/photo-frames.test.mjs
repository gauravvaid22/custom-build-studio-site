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

test("photo frame search offers use verified Shopify delivered prices and exclude private photos and pickup SKUs", async () => {
  const frames = discoveryProducts.filter(p => p.personalization);
  assert.equal(frames.length, 22);
  const data = Object.fromEntries(frames.map(p => [`p${discoveryProducts.indexOf(p)}`, { title: p.name, variants: { nodes: (p.variants?.length ? p.variants : [{ id: p.id, priceCents: p.priceCents }]).flatMap(v => [
    {sku: v.id, price: {amount: (v.priceCents / 100).toFixed(2), currencyCode: "CAD"}, availableForSale: true},
    {sku: `${v.id}-pickup`, price: {amount: "19.99", currencyCode: "CAD"}, availableForSale: true},
  ])}}]));
  const catalog = await fetchDiscoveryCatalog("test", async () => Response.json({data}));
  assert.equal(catalog.length, 22);
  const feed = merchantFeed(catalog);
  assert.doesNotMatch(feed, /-pickup|\/shop\/photo\?|token=/);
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

test("personalized photo holders support 1 for $16.99, Couple 2-Pack for $27.99, and pick-and-choose 3 for $35.99 pack", () => {
  const parent = products.find(p => p.id === "personalized-photo-holder-designs");
  const pack2 = products.find(p => p.id === "personalized-photo-holder-designs-mix-pack-2");
  const pack3 = products.find(p => p.id === "personalized-photo-holder-designs-mix-pack");
  assert.ok(parent && pack2 && pack3);
  assert.equal(parent.priceCents, 1699);
  assert.equal(parent.bundleOffers?.[0]?.quantity, 2);
  assert.equal(parent.bundleOffers?.[0]?.sku, "personalized-photo-holder-designs-mix-pack-2");
  assert.equal(parent.bundleOffers?.[1]?.quantity, 3);
  assert.equal(parent.bundleOffers?.[1]?.sku, "personalized-photo-holder-designs-mix-pack");
  assert.equal(pack2.priceCents, 2799);
  assert.equal(pack2.purchaseOnly, true);
  assert.equal(pack2.personalization?.photoCount, 2);
  assert.equal(pack3.priceCents, 3599);
  assert.equal(pack3.purchaseOnly, true);
  assert.equal(pack3.personalization?.photoCount, 3);
});
