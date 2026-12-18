import products from "./products.json" with { type: "json" };
import collections from "./collections.json" with { type: "json" };
import config from "./search-discovery.json" with { type: "json" };
import merchandising from "./shop-merchandising.json" with { type: "json" };
import christmasFeedAttributes from "./christmas-feed-attributes.json" with { type: "json" };
import lithophaneFaqs from "./lithophane-faqs.json" with { type: "json" };
import vialCaseFaqs from "./vial-case-faqs.json" with { type: "json" };
import holyWallArtFaqs from "./holy-wall-art-faqs.json" with { type: "json" };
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

export async function fetchDiscoveryCatalog(token, fetcher = fetch, sourceProducts = discoveryProducts) {
  if (!token) throw new Error("Storefront catalog connection is unavailable.");
  const fields = sourceProducts.map((p, i) => `p${i}: product(handle: ${JSON.stringify(p.shopifyHandle || p.id)}) { title variants(first: 100) { nodes { sku availableForSale price { amount currencyCode } compareAtPrice { amount currencyCode } } } }`).join("\n");
  const response = await fetcher(`https://${config.storeDomain}/api/${config.apiVersion}/graphql.json`, {
    method: "POST", headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
    body: JSON.stringify({ query: `{ ${fields} }` }), signal: AbortSignal.timeout(8000),
  });
  const result = await response.json();
  if (!response.ok || result.errors || !result.data) throw new Error("Could not verify Shopify product data.");
  const enforceSeason = sourceProducts === discoveryProducts;
  return sourceProducts.flatMap((p, i) => {
    const live = result.data[`p${i}`];
    const options = (p.variants?.length ? p.variants : [{ id: p.id }]).filter(option => !enforceSeason || isDiscoverableInSeason(option.id));
    const verified = options.flatMap(option => {
      const variant = live?.variants.nodes.find(v => v.sku === option.id);
      if (!variant || variant.price.currencyCode !== "CAD" || !Number.isFinite(Number(variant.price.amount)) || Number(variant.price.amount) < 0) return [];
      const saleAmount = Number(variant.price.amount);
      const compareAmount = variant.compareAtPrice?.currencyCode === "CAD" ? Number(variant.compareAtPrice.amount) : NaN;
      const liveCompareAtPrice = Number.isFinite(compareAmount) && compareAmount > saleAmount ? compareAmount.toFixed(2) : null;
      const detail = products.find(item => item.id === option.id) || p;
      const images = p.variantLabel === "Design" ? p.images.filter(image => image.design === option.label) : p.images;
      return [{ ...detail, images: images.length ? images : detail.images, name: live.title + (option.label ? ` — ${option.label}` : ""), parentId: p.id,
        optionLabel: option.label, variantKind: p.variantLabel === "Design" ? "pattern" : "size",
        dimensions: option.dimensions || detail.dimensions, livePrice: saleAmount.toFixed(2),
        ...(liveCompareAtPrice ? { liveCompareAtPrice } : {}), available: variant.availableForSale }];
    });
    return verified.length ? [{ ...p, name: live.title, liveVariants: verified, livePrice: verified[0].livePrice, ...(verified[0].liveCompareAtPrice ? { liveCompareAtPrice: verified[0].liveCompareAtPrice } : {}), available: verified.some(v => v.available) }] : [];
  });
}

export function discoverySchema(p) {
  const matchingCollections = collections.filter(c => config.collectionIds.includes(c.id) && c.products.includes(p.listingGroup || p.id));
  const collection = matchingCollections.find(c => c.kind === "collection") || matchingCollections.find(c => c.id === "christmas") || matchingCollections[0] || { id: "seasonal", name: "Seasonal gifts & décor" };
  const item = variant => {
    const url = productUrl(p.id, variant.id === p.id ? undefined : variant.id);
    return { "@type": "Product", "@id": `${config.origin}/shop/${p.id}/#${variant.id}`, name: variant.name, sku: variant.id,
      description: `${p.description} ${p.included} ${variant.dimensions || ""}`, category: p.category, url,
      brand: { "@type": "Brand", name: "Custom Build Studio" },
      ...(p.material ? { material: p.material } : {}),
      image: variant.images.map(i => new URL(i.src,config.origin).href),
      ...(p.searchKeywords?.length ? { keywords: p.searchKeywords.join(", ") } : {}),
      ...(variant.optionLabel ? { [variant.variantKind]: variant.optionLabel } : {}),
      offers: { "@type": "Offer", url, priceCurrency: "CAD", price: variant.livePrice,
        availability: variant.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition", seller: { "@type": "Organization", name: "Custom Build Studio" },
        shippingDetails: {
          "@type": "OfferShippingDetails",
          shippingDestination: { "@type": "DefinedRegion", addressCountry: config.shippingCountry },
          shippingRate: { "@type": "MonetaryAmount", value: Number(variant.livePrice) >= Number(config.freeShippingThreshold || 100) ? "0.00" : String(config.shippingPrice || "8.99"), currency: "CAD" },
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 3, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 7, unitCode: "DAY" },
          },
        },
        hasMerchantReturnPolicy: {
          "@type": "MerchantReturnPolicy",
          applicableCountry: config.shippingCountry,
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
          merchantReturnDays: 30,
          returnMethod: "https://schema.org/ReturnByMail",
        },
      },
    };
  };
  const variants = p.liveVariants || [p];
  return { "@context": "https://schema.org", "@graph": [
    p.variants?.length ? { "@type": "ProductGroup", productGroupID: p.id, name: p.name, description: p.description,
      url: `${config.origin}/shop/${p.id}/`, image: p.images.map(i => new URL(i.src,config.origin).href),
      variesBy: ["https://schema.org/" + variants[0].variantKind], hasVariant: variants.map(item) } : item(variants[0]),
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Shop", item: config.origin + "/shop/" },
      { "@type": "ListItem", position: 2, name: collection.name, item: config.origin + `/shop/${collection.id}/` },
      { "@type": "ListItem", position: 3, name: p.name, item: config.origin + `/shop/${p.id}/` },
    ] },
    ...(p.id === "lithophane-table-lamp" ? [{
      "@type": "FAQPage",
      mainEntity: lithophaneFaqs.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    }] : p.id === "kitty-pod-vial-case" ? [{
      "@type": "FAQPage",
      mainEntity: vialCaseFaqs.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    }] : (p.id === "christian-wall-art-designs" || p.listingGroup === "christian-wall-art-designs") ? [{
      "@type": "FAQPage",
      mainEntity: holyWallArtFaqs.map(([q, a]) => ({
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

export function getCustomLabel0(parent, p) {
  const ids = [parent?.id, p?.id, parent?.listingGroup, p?.listingGroup].filter(Boolean);
  if (ids.some(id => CHRISTMAS_TREE_HERO_IDS.has(id))) return "christmas_tree_hero";
  const category = String(parent?.category || p?.category || "");
  const inChristmasCollection = collections.find(c => c.id === "christmas")?.products?.some(id => ids.includes(id));
  if (inChristmasCollection || /^Christmas\b/i.test(category)) return "christmas_decor_general";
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
    : "Canadian-made gifts, home décor, desk accessories and custom studio pieces crafted in Edmonton, Alberta";
  const resolveFeedTitle = p => (christmasFeedAttributes[p.id]?.feedTitle || p.name).slice(0, 150);
  const productTitle = p => p.titleSource==='trained_algorithmic_media' ? '<g:structured_title><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>'+xmlEscape(resolveFeedTitle(p))+'</g:content></g:structured_title>' : '<g:title>'+xmlEscape(resolveFeedTitle(p))+'</g:title>';
  const field = (name, value) => `<g:${name}>${xmlEscape(value)}</g:${name}>`;
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Custom Build Studio Products</title><link>${config.origin}/shop/</link><description>${xmlEscape(feedDescription)}</description>${catalog.flatMap(parent => (parent.liveVariants || [parent]).map(p => {
    const customLabel0 = getCustomLabel0(parent, p);
    const extra = christmasFeedAttributes[p.id];
    const googleCategory = extra?.googleProductCategory
      ? field("google_product_category", extra.googleProductCategory)
      : customLabel0 !== "core_catalog"
        ? field("google_product_category", "Home & Garden > Decor > Seasonal & Holiday Decorations")
        : "";
    const richAttributes = extra
      ? `${extra.color ? field("color", extra.color) : ""}${extra.material ? field("material", extra.material) : ""}${(extra.highlights || []).map(h => field("product_highlight", h.slice(0, 150))).join("")}`
      : (parent.material || p.material ? field("material", parent.material || p.material) : "");
    const shippingAmount = Number(p.livePrice) >= Number(config.freeShippingThreshold || 100) ? "0.00" : String(config.shippingPrice || "8.99");
    return `<item>${field("id", p.id)}${productTitle(p)}${field("description", `${parent.description} ${p.included} ${p.dimensions || ""}`)}${field("link", productUrl(parent.id, p.id === parent.id ? undefined : p.id))}${field("image_link", new URL(p.images[0].src,config.origin).href)}${p.images.slice(1, 11).map(i => field("additional_image_link", new URL(i.src,config.origin).href)).join("")}${p.optionLabel ? field("item_group_id", parent.id) + field(p.variantKind, p.optionLabel) : ""}${field("availability", p.available ? "in_stock" : "out_of_stock")}${p.liveCompareAtPrice && Number(p.liveCompareAtPrice) > Number(p.livePrice) ? field("price", `${p.liveCompareAtPrice} CAD`) + field("sale_price", `${p.livePrice} CAD`) : field("price", `${p.livePrice} CAD`)}${field("brand", "Custom Build Studio")}${field("condition", "new")}${field("identifier_exists", "no")}${googleCategory}${field("product_type", `Shop > ${parent.category}`)}${richAttributes}${field("custom_label_0", customLabel0)}${field("custom_label_1", getCustomLabel1(p))}<g:shipping>${field("country", config.shippingCountry)}${field("price", `${shippingAmount} CAD`)}${field("min_handling_time", 1)}${field("max_handling_time", 3)}${field("min_transit_time", 2)}${field("max_transit_time", 7)}</g:shipping></item>`;
  })).join("")}</channel></rss>`;
}
