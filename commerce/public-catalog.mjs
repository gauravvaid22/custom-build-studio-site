import { validateDocument, mergeCollectionsWithBaseline } from './catalog-management.mjs';
import { groupRemainingDesigns } from './group-remaining-designs.mjs';
import { applyDefaultListingCovers } from './listing-covers.mjs';
import { prepareSearchNaming } from './search-naming.mjs';
import defaultBaseline from './catalog-baseline.json' with { type: 'json' };

export function finalizePublicCatalog(rawSnapshot, baseline = defaultBaseline, archivedInput = [], { validate = true } = {}) {
  const archivedIds = archivedInput instanceof Set ? archivedInput : new Set(archivedInput || []);
  let snapshot = structuredClone(rawSnapshot);

  // Merge newly added baseline products without resurrecting archived items
  const existingIds = new Set(snapshot.products.map(p => p.id));
  for (const baseProd of baseline.products) {
    const isActiveGroupPack = Boolean(baseProd.purchaseOnly && baseProd.listingGroup && !archivedIds.has(baseProd.listingGroup));
    if (
      !existingIds.has(baseProd.id) &&
      (isActiveGroupPack || !archivedIds.has(baseProd.id)) &&
      !(baseProd.listingGroup && archivedIds.has(baseProd.listingGroup)) &&
      !(baseProd.variantOf && archivedIds.has(baseProd.variantOf))
    ) {
      snapshot.products.push(structuredClone(baseProd));
      existingIds.add(baseProd.id);
    }
  }
  snapshot.collections = mergeCollectionsWithBaseline(snapshot.collections, baseline.collections, [], [...archivedIds]);

  snapshot = groupRemainingDesigns(snapshot);
  snapshot = prepareSearchNaming(snapshot).catalog;
  snapshot.products = applyDefaultListingCovers(snapshot.products, baseline.products);

  const baselineMap = new Map(baseline.products.map(p => [p.id, p]));
  const baselineAltBySrc = new Map(
    baseline.products.flatMap(p => (p.images || []).filter(i => i?.src && i?.alt && !/reference view/i.test(i.alt)).map(i => [i.src, i.alt]))
  );
  for (const p of snapshot.products) {
    const base = baselineMap.get(p.id);
    if (base) {
      if (base.name && !p.name) p.name = base.name;
      if (p.id === 'lithophane-table-lamp') {
        const hasLegacyLampGallery = !Array.isArray(p.images) || !p.images.some(img => typeof img?.src === 'string' && img.src.includes('/v3-'));
        if (hasLegacyLampGallery && Array.isArray(base.images) && base.images.length) {
          p.images = structuredClone(base.images);
        }
        if (base.dimensions && /230 mm|170 mm/i.test(p.dimensions || '')) {
          p.dimensions = base.dimensions;
        }
        if (base.notes) p.notes = base.notes;
        if (!p.seoEdited) {
          if (base.seoTitle) p.seoTitle = base.seoTitle;
          if (base.seoDescription) p.seoDescription = base.seoDescription;
        }
        if (Array.isArray(base.searchKeywords) && base.searchKeywords.length) {
          p.searchKeywords = base.searchKeywords;
        }
      }
      if (p.id === 'night-owl-wall-light' && Array.isArray(p.images) && p.images[0]?.src?.endsWith('/night-owl-wall-light/1-1200.webp') && Array.isArray(base.images) && base.images.length) {
        p.images = structuredClone(base.images);
      }
      if ((p.id === 'personalized-photo-holder-designs' || p.id === 'love-letters-photo-holder' || p.id === 'rose-garden-photo-holder') && Array.isArray(base.searchKeywords) && base.searchKeywords.length) {
        p.searchKeywords = base.searchKeywords;
      }
      if ((p.id === 'mini-safari-animal-figurines' || p.id === 'straw-topper-charm-designs' || p.id === 'personalized-photo-holder-designs' || p.id === 'can-holder-designs-ii') && base.bundleOffers?.length) {
        p.bundleOffers = structuredClone(base.bundleOffers);
        p.mixPackConfig = structuredClone(base.mixPackConfig);
        if (base.addonPricing) p.addonPricing = structuredClone(base.addonPricing);
        p.priceCents = base.priceCents;
        p.basePriceCents = base.basePriceCents;
        p.shippingPriceMode = base.shippingPriceMode;
        p.shippingFeeCents = base.shippingFeeCents;
        p.pickupPriceDifferenceCents = base.pickupPriceDifferenceCents;
        if (!p.seoEdited || p.id === 'personalized-photo-holder-designs') {
          p.description = base.description;
          p.included = base.included;
          p.seoTitle = base.seoTitle;
          p.seoDescription = base.seoDescription;
        }
      }
      if (p.listingGroup === 'personalized-photo-holder-designs' && base.priceCents) {
        p.priceCents = base.priceCents;
        if (base.basePriceCents) p.basePriceCents = base.basePriceCents;
        if (p.id === 'personalized-photo-holder-designs-mix-pack' || p.id === 'personalized-photo-holder-addon') {
          p.description = base.description;
          p.included = base.included;
        }
      }
      if (!p.seoEdited) {
        if (base.seoTitle && (!p.seoTitle || p.seoTitle === p.name || p.seoTitle.startsWith('Luminous Christmas Tree LED Lantern —') || p.seoTitle.includes('Green & White Holiday Mantel'))) {
          p.seoTitle = base.seoTitle;
        }
        if (base.seoDescription && (!p.seoDescription || p.seoDescription.startsWith('A character bauble with festive colour and sculpted detail.') || base.seoDescription.length > p.seoDescription.length + 25)) {
          p.seoDescription = base.seoDescription;
        }
      }
      if (Array.isArray(base.searchKeywords) && (!Array.isArray(p.searchKeywords) || !p.searchKeywords.length)) {
        p.searchKeywords = base.searchKeywords;
      }
      if (Array.isArray(base.colorOptions) && (!Array.isArray(p.colorOptions) || !p.colorOptions.length)) {
        p.colorOptions = structuredClone(base.colorOptions);
      }
      const rootIdForColorSync = p.variantOf || p.id;
      const MULTI_COLOR_ROSE_IDS = new Set([
        'love-letters-photo-holder',
        'rose-garden-photo-holder',
        'rosy-heart-wine-holder',
        'bloom-glow-tealight-holder',
      ]);
      if (MULTI_COLOR_ROSE_IDS.has(rootIdForColorSync)) {
        if (Array.isArray(base.images) && base.images.length) {
          const hasLegacyAlt = Array.isArray(p.images) && p.images.some(img => /Empty Love Letters|Heart-shaped sculpted red rose tealight|alternate heart-cut photograph|crimson LOVE/i.test(img?.alt || ''));
          if (!Array.isArray(p.images) || p.images.length < base.images.length || hasLegacyAlt) {
            p.images = structuredClone(base.images);
          }
        }
        if (!p.seoEdited) {
          if (base.description && /\$(?:15|19|21|35|43)\.99|crafted to order in rich Crimson Red|crimson PLA/i.test(p.description || '')) {
            p.description = base.description;
          }
          if (base.included && /\$(?:15|19|21|35|43)\.99|finished crimson/i.test(p.included || '')) {
            p.included = base.included;
          }
          if (base.notes && /in (?:deep )?crimson PLA/i.test(p.notes || '')) {
            p.notes = base.notes;
          }
          if (base.seoDescription && /\$(?:15|19|21|35|43)\.99/i.test(p.seoDescription || '')) {
            p.seoDescription = base.seoDescription;
          }
        }
      }
      const STALE_PRICE_COPY_IDS = new Set([
        'can-holder-designs-ii',
        'sign-and-sip-wine-cork-holder',
        'spiral-stand-wine-holder',
        'stacked-hearts-planter',
        'attitude-check-planter',
        'the-eyes-swap-planter',
        'hikari-self-watering-planter',
        'airy-scalloped-table-planter',
        'personalized-name-minimal-planter',
        'book-shaped-bookend-planter',
        'cute-smiling-frog-planter',
        'cute-kawaii-bunny-planter',
        'cute-sitting-cat-planter',
        'happy-star-sculptural-vase',
      ]);
      if (STALE_PRICE_COPY_IDS.has(rootIdForColorSync) && !p.seoEdited) {
        if (base.description && /under \$(?:20|25) CAD|\$49\.99 CAD/i.test(p.description || '')) {
          p.description = base.description;
        }
        if (base.included && /\$14\.99/.test(p.included || '')) {
          p.included = base.included;
        }
        if (base.seoDescription && /\$(?:19|21|22|24|27|29|30|32|33|39|44|49|54|64)\.99/.test(p.seoDescription || '')) {
          p.seoDescription = base.seoDescription;
        }
      }
      if (base.customTextOption && !p.customTextOption) {
        p.customTextOption = structuredClone(base.customTextOption);
      }
      if (Array.isArray(base.variants) && Array.isArray(p.variants)) {
        const baseVarMap = new Map(base.variants.map(v => [v.id, v]));
        for (const v of p.variants) {
          const bv = baseVarMap.get(v.id);
          if (!bv) continue;
          if (typeof bv.imageIndex === 'number' && typeof v.imageIndex !== 'number') {
            v.imageIndex = bv.imageIndex;
          }
          if (Array.isArray(bv.partSlots) && !Array.isArray(v.partSlots)) {
            v.partSlots = structuredClone(bv.partSlots);
          }
        }
      }
      if (base.material && !p.material) {
        p.material = base.material;
      }
      if (Array.isArray(base.images) && Array.isArray(p.images)) {
        const baseDesignBySrc = new Map(base.images.filter(i => i?.src && i?.design).map(i => [i.src, i.design]));
        for (const img of p.images) {
          if (img?.src && !img.design && baseDesignBySrc.has(img.src)) {
            img.design = baseDesignBySrc.get(img.src);
          }
        }
      }
    }
    if (p.id === 'endless-swirling-tree' && p.dimensions === 'Approximately 22 cm tall') {
      p.dimensions = 'Approximately 19 cm tall';
    }
    if (p.id === 'christmas-angel' && typeof p.seoDescription === 'string' && p.seoDescription.startsWith('Warm LED angel nativity table lamp')) {
      p.seoDescription = p.seoDescription.replace(/^Warm LED angel nativity table lamp/, 'Starry night-blue backlit LED angel nativity table lamp');
    }
    if (p.id === 'rosy-heart-wine-holder' && typeof p.description === 'string' && /Overture Red/i.test(p.description)) {
      p.description = p.description.replace(/rich Overture Red/gi, 'rich Crimson Red');
    }
    if (p.id === 'book-shaped-bookend-planter' || p.id === 'book-shaped-bookend-planter-library-3pc') {
      const stripPromo = (s) => typeof s === 'string'
        ? s.replace(/\s*[·—-]\s*Free Shipping!/gi, '').replace(/\$54\.99/g, '$59.99').replace(/\$82\.99/g, '$87.99').trim()
        : s;
      p.name = stripPromo(p.name);
      p.description = stripPromo(p.description);
      p.included = stripPromo(p.included);
      p.seoTitle = stripPromo(p.seoTitle);
      p.seoDescription = stripPromo(p.seoDescription);
      if (Array.isArray(p.variants)) {
        for (const v of p.variants) {
          if (typeof v.label === 'string') v.label = stripPromo(v.label);
        }
      }
    }
    if (Array.isArray(p.images)) {
      for (const img of p.images) {
        if (img?.src && /reference view/i.test(img.alt || '') && baselineAltBySrc.has(img.src)) {
          img.alt = baselineAltBySrc.get(img.src);
        }
      }
    }
  }

  const baselineColls = new Map((baseline.collections || []).map(c => [c.id, c]));
  const movedOutOfHomeDecor = new Set(["can-holder-designs", "can-holder-designs-ii", "straw-topper-charm-designs"]);
  for (const c of snapshot.collections) {
    const base = baselineColls.get(c.id);
    if (base) {
      if (!c.seoEdited) {
        if (base.name) c.name = base.name;
        if (base.shortName) c.shortName = base.shortName;
        if (base.eyebrow) c.eyebrow = base.eyebrow;
        if (base.heading) c.heading = base.heading;
        if (base.description) c.description = base.description;
        if (base.coverProduct) c.coverProduct = base.coverProduct;
        if (base.seoTitle) c.seoTitle = base.seoTitle;
        if (base.seoDescription) c.seoDescription = base.seoDescription;
      }
    }
    if (c.id === "home-decor" && Array.isArray(c.products)) {
      c.products = c.products.filter(id => !movedOutOfHomeDecor.has(id));
    }
    if (c.id === "planters" && Array.isArray(c.products) && Array.isArray(base?.products)) {
      const rank = new Map(base.products.map((id, idx) => [id, idx]));
      c.products = [...c.products].sort((a, b) => (rank.has(a) ? rank.get(a) : 999) - (rank.has(b) ? rank.get(b) : 999));
    }
  }

  const ids = new Set(snapshot.products.map(p => p.id));
  if (ids.size !== snapshot.products.length) throw new Error('Duplicate catalog IDs.');

  if (validate) {
    for (const root of snapshot.products.filter(p => p.bundleOffers?.length)) {
      validateDocument({
        id: root.id,
        template: 'design',
        products: snapshot.products.filter(p => p.id === root.id || p.listingGroup === root.id || snapshot.products.find(x => x.id === p.variantOf)?.listingGroup === root.id),
      });
    }
    for (const p of snapshot.products) {
      validateDocument({
        id: p.id,
        template: 'single',
        products: [{ ...p, groupedDesigns: undefined, bundleOffers: undefined }],
        pickupPriceDifferenceCents: p.pickupPriceDifferenceCents ?? 1000,
      });
    }
  }

  // Unfinished previews and retired listings never enter production products, routes or merchant feeds.
  const retiredIds = new Set([
    "headphone-stand-designs",
    "flow-stand-headphone-and-phone-holder",
    "curve-caddy-headphone-holder",
    "ring-dock-headphone-holder",
    "block-hub-headphone-and-phone-holder",
    "tower-trio-headphone-and-phone-holder",
    "arch-stand-headphone-holder",
  ]);
  const blocked = new Set([
    ...snapshot.products.filter(p => p.launchReady === false).map(p => p.id),
    ...retiredIds,
  ]);
  const products = snapshot.products.filter(p => !blocked.has(p.id) && !blocked.has(p.listingGroup) && !blocked.has(p.variantOf));
  const liveIds = new Set(products.map(p => p.id));
  const collections = snapshot.collections
    .filter(c => c.id !== "headphone-stands")
    .map(c => ({ ...c, products: c.products.filter(id => liveIds.has(id)) }))
    .filter(c => c.products.length);

  return {
    revision: snapshot.revision ?? 0,
    products,
    collections,
    rows: snapshot.rows || [],
    ...(snapshot.deliveryPolicy ? { deliveryPolicy: snapshot.deliveryPolicy } : {}),
  };
}
