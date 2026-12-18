import test from 'node:test';
import assert from 'node:assert/strict';
import products from '../commerce/products.json' with { type: 'json' };
import collections from '../commerce/collections.json' with { type: 'json' };
import { discoveryProducts } from '../commerce/search-discovery.mjs';

test('grouped listings retain every real design, fit and production SKU', () => {
  const expected = {
    'can-holder-designs': [6, 6],
    'halloween-candy-holder-designs': [6, 6],
    'ps5-console-stand-designs': [6, 12],
    'personalized-photo-holder-designs': [13, 13],
    'christmas-character-figurines': [3, 3],
    'christmas-character-ornaments': [8, 8],
    'luminous-tree': [3, 3],
    'christmas-trinket-trays': [3, 3],
  };
  for (const [id, counts] of Object.entries(expected)) {
    const group = products.find(p => p.id === id);
    assert.equal(group.groupedDesigns.length, counts[0]);
    const ids = group.groupedDesigns.flatMap(design => design.optionIds);
    assert.equal(new Set(ids).size, counts[1]);
    assert.deepEqual(new Set(group.variants.map(v => v.id)), new Set(ids));
    for (const design of group.groupedDesigns) {
      const item = products.find(p => p.id === design.id);
      assert.equal(item.listingGroup, id);
      assert.ok(item.images.length > 0);
      for (const sku of design.optionIds) assert.ok(products.find(p => p.id === sku));
      assert.ok(!collections.some(c => c.products.includes(design.id)), 'Only the grouped card is listed');
    }
  }
  const canGroup = products.find(p => p.id === 'can-holder-designs');
  assert.equal(canGroup.priceCents, 1999);
  assert.deepEqual(canGroup.variants.map(v => v.priceCents), [1999, 2299, 2499, 2999, 2499, 1999]);
  for (const option of canGroup.variants) assert.equal(option.priceCents, products.find(p => p.id === option.id).priceCents);
  assert.equal(discoveryProducts.filter(p => p.listingGroup === 'personalized-photo-holder-designs').length, 13, 'All individual grouped photo-holder designs remain discoverable in the merchant feed');
  assert.equal(discoveryProducts.filter(p => p.category === 'Personalized photo holders').length, 15, 'All grouped and standalone personalized photo holders remain discoverable in the merchant feed');
  assert.equal(discoveryProducts.filter(p => p.category === 'PS5 console stands').length, 6);
});
