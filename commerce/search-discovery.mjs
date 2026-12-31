import products from "./products.json" with { type: "json" };
import collections from "./collections.json" with { type: "json" };
import config from "./search-discovery.json" with { type: "json" };
import merchandising from "./shop-merchandising.json" with { type: "json" };
import christmasFeedAttributes from "./christmas-feed-attributes.json" with { type: "json" };
import valentineFeedAttributes from "./valentine-feed-attributes.json" with { type: "json" };
import lithophaneFaqs from "./lithophane-faqs.json" with { type: "json" };
import vialCaseFaqs from "./vial-case-faqs.json" with { type: "json" };
import holyWallArtFaqs from "./holy-wall-art-faqs.json" with { type: "json" };
import { ASA_STASH_IDS, SELF_WATERING_PLANTER_IDS, productFaqsFor } from "./product-faqs.mjs";
import { PURE_HALLOWEEN_PRODUCT_IDS, PURE_CHRISTMAS_PRODUCT_IDS } from "./merchandising.mjs";

export function isDiscoverableInSeason(id, seasonConfig = merchandising) {
  if (!seasonConfig?.hideOffSeasonProducts) return true;
  const prod = products.find(p => p.id === id);
  const checkIds = [id, prod?.listingGroup, prod?.variantOf].filter(Boolean);
  if (seasonConfig.activeSeason === "christmas") {
    return !checkIds.some(cid => PURE_HALLOWEEN_PRODUCT_IDS.includes(cid));
  }
  if (seasonConfig.activeSeason === "halloween") {
    return !checkIds.some(cid => PURE_CHRISTMAS_PRODUCT_IDS.includes(cid));
  }
  return !checkIds.some(cid => PURE_HALLOWEEN_PRODUCT_IDS.includes(cid) || PURE_CHRISTMAS_PRODUCT_IDS.includes(cid));
}

const selected = new Set(collections.filter(c => config.collectionIds.includes(c.id)).flatMap(c => c.products).flatMap(id => products.find(p => p.id === id)?.groupedDesigns?.map(design => design.id) || [id]));
export const allDiscoveryProducts = products.filter(p => selected.has(p.id) && !p.variantOf && !p.purchaseOnly && p.launchReady!==false);
export const discoveryProducts = allDiscoveryProducts.filter(p => isDiscoverableInSeason(p.id));
export const xmlEscape = value => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
export const productUrl = (id, variant) => `${config.origin}/shop/${id}/?fulfillment=delivered${variant ? "&variant=" + encodeURIComponent(variant) : ""}`;

function buildFallbackDiscoveryCatalog(sourceProducts = discoveryProducts, enforceSeason = true) {
  const byId = new Map(products.map(p => [p.id, p]));
  return sourceProducts.flatMap(p => {
    const parentGroup = p.listingGroup ? byId.get(p.listingGroup) : null;
    const fixedPackOffer = parentGroup?.bundleOffers?.length && parentGroup?.mixPackConfig?.allowSingle === false
      ? parentGroup.bundleOffers[0]
      : p.bundleOffers?.length && p.mixPackConfig?.allowSingle === false
        ? p.bundleOffers[0]
        : null;
    const packSku = fixedPackOffer ? byId.get(fixedPackOffer.sku) : null;
    const options = (p.variants?.length ? p.variants : [{ id: p.id }]).filter(option => !enforceSeason || isDiscoverableInSeason(option.id));
    const verified = options.flatMap(option => {
      const detail = byId.get(option.id) || p;
      const cents = packSku ? packSku.priceCents : (typeof option.priceCents === "number" ? option.priceCents : detail.priceCents);
      if (!Number.isFinite(cents) || cents <= 0) return [];
      const baseImages = p.variantLabel === "Design" ? p.images.filter(image => image.design === option.label) : p.images;
      const resolvedBaseImages = baseImages.length ? baseImages : detail.images;
      const orderedImages = typeof option.imageIndex === "number" && resolvedBaseImages[option.imageIndex]
        ? [resolvedBaseImages[option.imageIndex], ...resolvedBaseImages.filter((_, idx) => idx !== option.imageIndex)]
        : resolvedBaseImages;
      const displayTitle = fixedPackOffer
        ? `${p.name} (${fixedPackOffer.quantity}-Pack Mix & Match)`
        : p.name + (option.label ? ` — ${option.label}` : "");
      return [{
        ...detail,
        images: orderedImages,
        name: displayTitle,
        parentId: p.id,
        optionLabel: option.label,
        variantKind: p.variantLabel === "Design" ? "pattern" : "size",
        dimensions: option.dimensions || detail.dimensions,
        livePrice: (cents / 100).toFixed(2),
        ...(fixedPackOffer ? { multipack: fixedPackOffer.quantity } : {}),
        available: true,
      }];
    });
    return verified.length
      ? [{
          ...p,
          name: fixedPackOffer ? `${p.name} (${fixedPackOffer.quantity}-Pack Mix & Match)` : p.name,
          ...(fixedPackOffer ? { multipack: fixedPackOffer.quantity } : {}),
          liveVariants: verified,
          livePrice: verified[0].livePrice,
          available: true,
        }]
      : [];
  });
}

export async function fetchDiscoveryCatalog(token, fetcher = fetch, sourceProducts = discoveryProducts) {
  const enforceSeason = sourceProducts === discoveryProducts;
  if (!token) return buildFallbackDiscoveryCatalog(sourceProducts, enforceSeason);
  const CHUNK_SIZE = 25;
  const mergedData = {};
  try {
    for (let offset = 0; offset < sourceProducts.length; offset += CHUNK_SIZE) {
      const slice = sourceProducts.slice(offset, offset + CHUNK_SIZE);
      const fields = slice.map((p, idx) => `p${offset + idx}: product(handle: ${JSON.stringify(p.shopifyHandle || p.id)}) { title variants(first: 100) { nodes { sku availableForSale price { amount currencyCode } compareAtPrice { amount currencyCode } } } }`).join("\n");
      const response = await fetcher(`https://${config.storeDomain}/api/${config.apiVersion}/graphql.json`, {
        method: "POST", headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
        body: JSON.stringify({ query: `{ ${fields} }` }), signal: AbortSignal.timeout(8000),
      });
      const result = await response.json();
      if (!response.ok || result.errors || !result.data) throw new Error("Could not verify Shopify product data.");
      Object.assign(mergedData, result.data);
    }
  } catch {
    return buildFallbackDiscoveryCatalog(sourceProducts, enforceSeason);
  }
  const result = { data: mergedData };
  const fixedPackSkuPrice = new Map();
  for (let i = 0; i < sourceProducts.length; i++) {
    const src = sourceProducts[i];
    const liveNode = result.data[`p${i}`];
    if (!liveNode) continue;
    for (const v of liveNode.variants?.nodes || []) {
      if (v.sku && v.price?.currencyCode === "CAD" && Number.isFinite(Number(v.price.amount))) {
        fixedPackSkuPrice.set(v.sku, {
          price: Number(v.price.amount),
          compareAt: v.compareAtPrice?.currencyCode === "CAD" ? Number(v.compareAtPrice.amount) : NaN,
          available: v.availableForSale,
        });
      }
    }
  }
  return sourceProducts.flatMap((p, i) => {
    const live = result.data[`p${i}`];
    const parentGroup = p.listingGroup ? products.find(x => x.id === p.listingGroup) : null;
    const fixedPackOffer = parentGroup?.bundleOffers?.length && parentGroup?.mixPackConfig?.allowSingle === false
      ? parentGroup.bundleOffers[0]
      : null;
    const packLive = fixedPackOffer ? fixedPackSkuPrice.get(fixedPackOffer.sku) : null;
    const options = (p.variants?.length ? p.variants : [{ id: p.id }]).filter(option => !enforceSeason || isDiscoverableInSeason(option.id));
    const verified = options.flatMap(option => {
      const variant = live?.variants.nodes.find(v => v.sku === option.id);
      if (!variant || variant.price.currencyCode !== "CAD" || !Number.isFinite(Number(variant.price.amount)) || Number(variant.price.amount) < 0) return [];
      const saleAmount = packLive ? packLive.price : Number(variant.price.amount);
      const compareAmount = packLive
        ? packLive.compareAt
        : (variant.compareAtPrice?.currencyCode === "CAD" ? Number(variant.compareAtPrice.amount) : NaN);
      const liveCompareAtPrice = Number.isFinite(compareAmount) && compareAmount > saleAmount ? compareAmount.toFixed(2) : null;
      const detail = products.find(item => item.id === option.id) || p;
      const baseImages = p.variantLabel === "Design" ? p.images.filter(image => image.design === option.label) : p.images;
      const resolvedBaseImages = baseImages.length ? baseImages : detail.images;
      const orderedImages = typeof option.imageIndex === "number" && resolvedBaseImages[option.imageIndex]
        ? [resolvedBaseImages[option.imageIndex], ...resolvedBaseImages.filter((_, idx) => idx !== option.imageIndex)]
        : resolvedBaseImages;
      const displayTitle = fixedPackOffer
        ? `${live.title} (${fixedPackOffer.quantity}-Pack Mix & Match)`
        : live.title + (option.label ? ` — ${option.label}` : "");
      return [{ ...detail, images: orderedImages, name: displayTitle, parentId: p.id,
        optionLabel: option.label, variantKind: p.variantLabel === "Design" ? "pattern" : "size",
        dimensions: option.dimensions || detail.dimensions, livePrice: saleAmount.toFixed(2),
        ...(fixedPackOffer ? { multipack: fixedPackOffer.quantity } : {}),
        ...(liveCompareAtPrice ? { liveCompareAtPrice } : {}), available: packLive ? (variant.availableForSale && packLive.available) : variant.availableForSale }];
    });
    return verified.length ? [{ ...p, name: fixedPackOffer ? `${live.title} (${fixedPackOffer.quantity}-Pack Mix & Match)` : live.title, ...(fixedPackOffer ? { multipack: fixedPackOffer.quantity } : {}), liveVariants: verified, livePrice: verified[0].livePrice, ...(verified[0].liveCompareAtPrice ? { liveCompareAtPrice: verified[0].liveCompareAtPrice } : {}), available: verified.some(v => v.available) }] : [];
  });
}

export function isPersonalizedProduct(p) {
  return Boolean(p && (p.personalization || p.customTextOption || p.id === "lithophane-table-lamp"));
}

export function resolveGoogleProductCategory(parent, p) {
  const extra = christmasFeedAttributes[p?.id] || christmasFeedAttributes[parent?.id] || valentineFeedAttributes[p?.id] || valentineFeedAttributes[parent?.id];
  if (extra?.googleProductCategory) return extra.googleProductCategory;
  const customLabel0 = getCustomLabel0(parent, p);
  if (customLabel0.startsWith("christmas_")) return "Home & Garden > Decor > Seasonal & Holiday Decorations";
  const id = String(parent?.id || p?.id || "");
  const cat = String(parent?.category || p?.category || "");
  if (id === "kitty-pod-vial-case") return "Health & Beauty > Health Care > Medicine & Drugs > Pillboxes";
  if (id === "lithophane-table-lamp" || id === "night-owl-wall-light" || /lighting|lamp|night light/i.test(cat)) return "Home & Garden > Lighting > Lamps";
  if (/sculpture|dragon/i.test(id)) return "Home & Garden > Decor > Artwork > Sculptures & Statues";
  if (id === "bloom-glow-tealight-holder") return "Home & Garden > Decor > Candle Holders";
  if (id === "christian-wall-art-designs" || parent?.listingGroup === "christian-wall-art-designs") return "Home & Garden > Decor > Artwork > Decorative Plaques";
  if (id === "happy-star-sculptural-vase") return "Home & Garden > Decor > Vases";
  if (/planter/i.test(cat) || SELF_WATERING_PLANTER_IDS.has(id) || id === "stacked-hearts-planter") return "Home & Garden > Lawn & Garden > Gardening > Pots & Planters";
  if (/hidden stash/i.test(cat) || ASA_STASH_IDS.has(id)) return "Home & Garden > Decor > Home Decor Decals";
  if (/wine/i.test(cat) || /wine/i.test(id) || /cork/i.test(id)) return "Home & Garden > Kitchen & Dining > Kitchen Tools & Utensils > Wine Racks";
  if (/photo/i.test(cat) || /photo/i.test(id)) return "Home & Garden > Decor > Picture Frames";
  if (/can holder/i.test(cat) || /can-holder/i.test(id)) return "Home & Garden > Kitchen & Dining > Tableware > Drinkware > Can Coolers";
  if (/tumbler/i.test(cat) || /straw-topper/i.test(id)) return "Home & Garden > Kitchen & Dining > Tableware > Drinkware";
  if (/pet/i.test(cat)) return "Animals & Pet Supplies > Pet Supplies > Pet Apparel";
  if (/ps5|console|gaming/i.test(cat) || /console-stand|controller-holder/i.test(id)) return "Electronics > Video Game Console Accessories";
  if (/creature|collectible|figurine/i.test(cat) || /safari/i.test(id)) return "Arts & Entertainment > Hobbies & Creative Arts > Collectibles > Collectible Figurines";
  return "Home & Garden > Decor";
}

export function resolveProductMaterial(parent, p) {
  const extra = christmasFeedAttributes[p?.id] || christmasFeedAttributes[parent?.id] || valentineFeedAttributes[p?.id] || valentineFeedAttributes[parent?.id];
  if (extra?.material) return extra.material;
  if (p?.material) return p.material;
  if (parent?.material) return parent.material;
  const id = String(parent?.id || p?.id || "");
  if (ASA_STASH_IDS.has(id)) return "UV-Resistant Outdoor ASA";
  if (id === "lithophane-table-lamp") return "PLA Bioplastic & Solid Wood LED Base";
  return "PLA Bioplastic";
}

export function getCustomLabel2(parent, p) {
  const id = String(parent?.id || p?.id || "");
  const cat = String(parent?.category || p?.category || "");
  if (valentineFeedAttributes[id] || valentineFeedAttributes[parent?.id]) return "valentine_2027_hero";
  if (ASA_STASH_IDS.has(id) || /hidden stash/i.test(cat)) return "outdoor_asa_stash";
  if (SELF_WATERING_PLANTER_IDS.has(id) || id === "stacked-hearts-planter" || /planter/i.test(cat)) return "planters";
  if (/wine/i.test(cat) || /wine|cork/i.test(id)) return "wine_bar";
  if (isPersonalizedProduct(parent) || isPersonalizedProduct(p)) return "personalized_photo";
  if (/pet/i.test(cat) || id === "kitty-pod-vial-case") return "pet_gifts";
  if (/ps5|gaming|console/i.test(cat)) return "gaming_desk";
  if (/can holder|tumbler/i.test(cat)) return "drinkware_mix_pack";
  return "general_gifts";
}

export function resolveProductHighlights(parent, p) {
  const extra = christmasFeedAttributes[p?.id] || christmasFeedAttributes[parent?.id] || valentineFeedAttributes[p?.id] || valentineFeedAttributes[parent?.id];
  if (Array.isArray(extra?.highlights) && extra.highlights.length) return extra.highlights;
  const material = resolveProductMaterial(parent, p);
  const highlights = [
    `Finished physical product crafted to order in Edmonton, Alberta, Canada (not a digital file)`,
    `Made from ${material}${ASA_STASH_IDS.has(parent?.id || p?.id) ? " — weatherproof & UV-resistant for outdoor porches" : ""}`,
  ];
  if (parent?.customTextOption || p?.customTextOption) {
    highlights.push("Custom 3D-printed nameplate included — enter your name or herb label directly on the product page");
  } else if ((parent?.id || p?.id) === "lithophane-table-lamp") {
    highlights.push("100 mm cylindrical 3D lithophane lamp — matte-white relief when off, glowing warm photo when lit");
    highlights.push("Includes pale natural wooden warm-white LED base — choose Wired USB or Cordless 3xAAA Battery");
    highlights.push("Thoughtful personalized gift for Valentine's Day, anniversaries, weddings, birthdays & pet memorials");
  } else if (isPersonalizedProduct(parent) || isPersonalizedProduct(p)) {
    highlights.push("Custom photo personalization included — upload your photo directly on the product page");
  } else if (SELF_WATERING_PLANTER_IDS.has(parent?.id || p?.id)) {
    highlights.push("Two-piece self-watering reservoir design with cotton wick included");
  } else if ((parent?.id || p?.id) === "hikari-self-watering-planter") {
    highlights.push("Wickless self-watering inner soil pot in matte black with twin easy-pour side channels");
  } else if ((parent?.id || p?.id) === "airy-scalloped-table-planter") {
    highlights.push("Ceramic-feel fuzzy-skin outer shell with removable waterproof PETG inner liner & saucer");
  } else if ((parent?.id || p?.id) === "book-shaped-bookend-planter") {
    highlights.push("Functional bookshelf bookend planter with spill-proof detachable bottom water reservoir — mix & match colours on pairs & 3-book sets");
  } else if (["cute-smiling-frog-planter", "cute-kawaii-bunny-planter"].includes(parent?.id || p?.id)) {
    highlights.push("2-piece desk succulent planter with removable inner cup for mess-free sink watering — solid matte PLA colour (zero paint to peel)");
  } else if ((parent?.id || p?.id) === "cute-sitting-cat-planter") {
    highlights.push("Kawaii sitting cat succulent pot with curled upright tail & precision snap-in eyes — solid matte PLA colour (zero paint to peel)");
  } else if ((parent?.id || p?.id) === "happy-star-sculptural-vase") {
    highlights.push("Modern 4-tier 5-point star sculptural tabletop vase for dried botanicals & pampas — 2-Vase Duo lets you mix & match shades");
  } else if (p?.multipack || parent?.multipack) {
    highlights.push(`Mix & match ${p?.multipack || parent?.multipack}-pack bundle — choose your favourite designs at checkout`);
  }
  const dims = String(p?.dimensions || parent?.dimensions || "").replace(/\s+/g, " ").trim();
  if (dims && !dims.startsWith("Final dimensions")) {
    highlights.push(dims.slice(0, 145));
  }
  const inc = String(p?.included || parent?.included || "").replace(/\s+/g, " ").trim();
  if (inc && highlights.length < 4) {
    highlights.push(inc.slice(0, 145));
  }
  return highlights.slice(0, 4).map(h => h.slice(0, 150));
}

export function discoverySchema(p) {
  const matchingCollections = collections.filter(c => config.collectionIds.includes(c.id) && c.products.includes(p.listingGroup || p.id));
  const collection =
    (p.category === "Planters & pots" ? matchingCollections.find(c => c.id === "planters") : undefined) ||
    matchingCollections.find(c => c.kind === "department" && c.name.toLowerCase() === String(p.category || "").toLowerCase()) ||
    matchingCollections.find(c => c.kind === "collection") ||
    matchingCollections.find(c => c.id === "christmas") ||
    matchingCollections[0] ||
    { id: "seasonal", name: "Seasonal gifts & décor" };
  const personalized = isPersonalizedProduct(p);
  const returnPolicy = personalized
    ? {
        "@type": "MerchantReturnPolicy",
        applicableCountry: config.shippingCountry,
        returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
      }
    : {
        "@type": "MerchantReturnPolicy",
        applicableCountry: config.shippingCountry,
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 30,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
      };
  const item = variant => {
    const url = productUrl(p.id, variant.id === p.id ? undefined : variant.id);
    const material = resolveProductMaterial(p, variant);
    const colorLabels = Array.isArray(p.colorOptions) && p.colorOptions.length
      ? p.colorOptions.map(c => c.label)
      : undefined;
    return { "@type": "Product", "@id": `${config.origin}/shop/${p.id}/#${variant.id}`, name: variant.name, sku: variant.id,
      description: `${p.description} ${p.included} ${variant.dimensions || ""}`, category: p.category, url,
      brand: { "@type": "Brand", name: "Custom Build Studio" },
      ...(material ? { material } : {}),
      ...(colorLabels ? { color: colorLabels.length === 1 ? colorLabels[0] : colorLabels } : {}),
      image: variant.images.map(i => new URL(i.src,config.origin).href),
      ...(p.searchKeywords?.length ? { keywords: p.searchKeywords.join(", ") } : {}),
      ...(p.id === "lithophane-table-lamp"
        ? {
            additionalProperty: [
              { "@type": "PropertyValue", name: "Diameter", value: "100 mm (fixed)" },
              { "@type": "PropertyValue", name: "Height", value: "Varies naturally with uploaded photo aspect ratio" },
              { "@type": "PropertyValue", name: "Base Power Options", value: "Wired USB (inline switch) or Cordless AAA Battery Operated (3 x AAA, not included)" },
              { "@type": "PropertyValue", name: "Print Resolution", value: "0.12 mm layer height" },
              { "@type": "PropertyValue", name: "Light Effect", value: "Matte-white embossed 3D relief when off; warm sepia-ivory photographic glow when lit" },
              { "@type": "PropertyValue", name: "Gift Occasions", value: "Valentine's Day, Anniversary, Wedding, Birthday, Mother's Day, Father's Day, Couple Gift, Pet Memorial" },
            ],
          }
        : {}),
      ...(variant.optionLabel ? { [variant.variantKind]: variant.optionLabel } : {}),
      offers: { "@type": "Offer", url, priceCurrency: "CAD", price: variant.livePrice,
        availability: variant.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition", seller: { "@type": "Organization", name: "Custom Build Studio" },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: config.shippingCountry },
          shippingRate: { "@type": "MonetaryAmount", value: Number(config.shippingPrice || 0) <= 0 || Number(variant.livePrice) >= Number(config.freeShippingThreshold || 0) ? "0.00" : String(config.shippingPrice), currency: "CAD" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: p.id === "lithophane-table-lamp" ? 4 : 1, maxValue: p.id === "lithophane-table-lamp" ? 6 : 3, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 7, unitCode: "DAY" },
          },
        },
        hasMerchantReturnPolicy: returnPolicy,
      },
    };
  };
  const variants = p.liveVariants || [p];
  const faqs = productFaqsFor(p, { lithophaneFaqs, vialCaseFaqs, holyWallArtFaqs });
  const groupColors = Array.isArray(p.colorOptions) && p.colorOptions.length ? p.colorOptions.map(c => c.label) : undefined;
  return { "@context": "https://schema.org", "@graph": [
    p.variants?.length ? { "@type": "ProductGroup", productGroupID: p.id, name: p.name, description: p.description,
      url: `${config.origin}/shop/${p.id}/`, image: p.images.map(i => new URL(i.src,config.origin).href),
      ...(groupColors ? { color: groupColors.length === 1 ? groupColors[0] : groupColors } : {}),
      variesBy: ["https://schema.org/" + variants[0].variantKind], hasVariant: variants.map(item) } : item(variants[0]),
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: config.origin + "/" },
      { "@type": "ListItem", position: 2, name: "Shop", item: config.origin + "/shop/" },
      { "@type": "ListItem", position: 3, name: collection.name, item: config.origin + `/shop/${collection.id}/` },
      { "@type": "ListItem", position: 4, name: p.name, item: config.origin + `/shop/${p.id}/` },
    ] },
    ...(faqs.length ? [{
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    }] : []),
  ] };
}

const CHRISTMAS_TREE_HERO_IDS = new Set([
  "endless-swirling-tree",
  "luminous-tree",
  "luminous-tree-stars",
  "luminous-tree-lace",
  "luminous-tree-spiral",
  "meowy-christmas-tree-topper",
  "guiding-star-tree-topper",
  "christmas-character-ornaments",
  "santa-claus-christmas-ornament",
  "sleeping-bear-christmas-ornament",
  "sleeping-dog-christmas-ornament",
  "reindeer-head-christmas-ornament",
  "snowman-christmas-ornament",
  "sleeping-cat-christmas-ornament",
  "lying-reindeer-christmas-ornament",
  "nutcracker-christmas-ornament",
  "christmas-tree-tray",
]);

const HERO_BESTSELLER_IDS = new Set([
  "lithophane-table-lamp",
  "hikari-self-watering-planter",
  "book-shaped-bookend-planter",
  "double-arc-wine-holder",
  "octopus-wine-bottle-holder",
  "house-number-stash",
  "sneaky-cat-plaque",
  "ps5-console-stand-designs",
  "personalized-name-minimal-planter",
  "airy-scalloped-table-planter",
]);

const BUNDLE_DEAL_IDS = new Set([
  "mini-safari-animal-figurines",
  "straw-topper-charm-designs",
  "personalized-photo-holder-designs",
  "can-holder-designs-ii",
]);

export function getCustomLabel0(parent, p) {
  const ids = [parent?.id, p?.id, parent?.listingGroup, p?.listingGroup].filter(Boolean);
  if (ids.some(id => CHRISTMAS_TREE_HERO_IDS.has(id))) return "christmas_tree_hero";
  const category = String(parent?.category || p?.category || "");
  const inChristmasCollection = collections.find(c => c.id === "christmas")?.products?.some(id => ids.includes(id));
  if (inChristmasCollection || /^Christmas\b/i.test(category)) return "christmas_decor_general";
  if (ids.some(id => HERO_BESTSELLER_IDS.has(id))) return "hero_bestseller";
  if (ids.some(id => BUNDLE_DEAL_IDS.has(id)) || parent?.bundleOffers?.length) return "bundle_deal";
  return "core_catalog";
}

export function getCustomLabel1(p) {
  const price = Number(p?.livePrice);
  if (price < 30) return "under_30_cad";
  if (price <= 50) return "30_to_50_cad";
  return "over_50_cad";
}

export function merchantFeed(catalog, seasonConfig = merchandising) {
  const feedDescription = seasonConfig.activeSeason === "christmas"
    ? "Canadian-made gifts, Christmas décor, illuminated lamps and custom studio pieces crafted in Edmonton, Alberta"
    : seasonConfig.activeSeason === "halloween"
    ? "Finished gifts, accessories and Halloween products made in Edmonton"
    : seasonConfig.activeSeason === "valentine"
    ? "Canadian-made Valentine's Day 2027 gifts, custom printed photo keepsakes, couple sculptures, lamps and gifts for him crafted in Edmonton, Alberta"
    : "Canadian-made gifts, home décor, desk accessories and custom studio pieces crafted in Edmonton, Alberta";
  const cleanPromoText = s => String(s || "").replace(/\s*[·—-]\s*Free Shipping!/gi, "").trim();
  const resolveFeedTitle = p => cleanPromoText(christmasFeedAttributes[p.id]?.feedTitle || valentineFeedAttributes[p.id]?.feedTitle || valentineFeedAttributes[p.parentId]?.feedTitle || p.name).slice(0, 150);
  const productTitle = p => '<g:title>'+xmlEscape(resolveFeedTitle(p))+'</g:title>';
  const field = (name, value) => `<g:${name}>${xmlEscape(value)}</g:${name}>`;
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Custom Build Studio Products</title><link>${config.origin}/shop/</link><description>${xmlEscape(feedDescription)}</description>${catalog.flatMap(parent => (parent.liveVariants || [parent]).map(p => {
    const customLabel0 = getCustomLabel0(parent, p);
    const extra = christmasFeedAttributes[p.id] || valentineFeedAttributes[p.id] || valentineFeedAttributes[parent.id];
    const googleCategory = field("google_product_category", resolveGoogleProductCategory(parent, p));
    const materialValue = resolveProductMaterial(parent, p);
    const highlights = resolveProductHighlights(parent, p);
    const colorOpts = parent?.colorOptions?.length ? parent.colorOptions : p?.colorOptions;
    const resolvedColor = extra?.color || (colorOpts?.length ? colorOpts.slice(0, 3).map(c => c.label).join("/").slice(0, 100) : "");
    const richAttributes = `${resolvedColor ? field("color", resolvedColor) : ""}${materialValue ? field("material", materialValue) : ""}${highlights.map(h => field("product_highlight", h)).join("")}`;
    const returnLabel = isPersonalizedProduct(parent) || isPersonalizedProduct(p) ? "custom_non_returnable" : "standard_30_day";
    const multipackTag = (p.multipack || parent.multipack) ? field("multipack", p.multipack || parent.multipack) : "";
    const shippingAmount = Number(config.shippingPrice || 0) <= 0 || Number(p.livePrice) >= Number(config.freeShippingThreshold || 0) ? "0.00" : String(config.shippingPrice);
    const minHandle = parent.id === "lithophane-table-lamp" ? 4 : 1;
    const maxHandle = parent.id === "lithophane-table-lamp" ? 6 : 3;
    return `<item>${field("id", p.id)}${productTitle(p)}${field("description", cleanPromoText(`${parent.description} ${p.included} ${p.dimensions || ""}`))}${field("link", productUrl(parent.id, p.id === parent.id ? undefined : p.id))}${field("image_link", new URL(p.images[0].src,config.origin).href)}${p.images.slice(1, 11).map(i => field("additional_image_link", new URL(i.src,config.origin).href)).join("")}${p.optionLabel ? field("item_group_id", parent.id) + field(p.variantKind, cleanPromoText(p.optionLabel)) : ""}${multipackTag}${field("availability", p.available ? "in_stock" : "out_of_stock")}${p.liveCompareAtPrice && Number(p.liveCompareAtPrice) > Number(p.livePrice) ? field("price", `${p.liveCompareAtPrice} CAD`) + field("sale_price", `${p.livePrice} CAD`) : field("price", `${p.livePrice} CAD`)}${field("brand", "Custom Build Studio")}${field("condition", "new")}${field("identifier_exists", "no")}${googleCategory}${field("product_type", `Shop > ${parent.category}`)}${richAttributes}${field("ships_from_country", config.shippingCountry)}${field("return_policy_label", returnLabel)}${field("custom_label_0", customLabel0)}${field("custom_label_1", getCustomLabel1(p))}${field("custom_label_2", getCustomLabel2(parent, p))}<g:shipping>${field("country", config.shippingCountry)}${field("service", "Free Tracked Canadian Shipping")}${field("price", `${shippingAmount} CAD`)}${field("min_handling_time", minHandle)}${field("max_handling_time", maxHandle)}${field("min_transit_time", 2)}${field("max_transit_time", 7)}</g:shipping></item>`;
  })).join("")}</channel></rss>`;
}
