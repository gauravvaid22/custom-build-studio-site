import staticProducts from "../data/catalog";
import staticCollections from "../../commerce/collections.json";
import defaults from "../../commerce/shop-merchandising.json";
import { PURE_HALLOWEEN_PRODUCT_IDS, PURE_CHRISTMAS_PRODUCT_IDS } from "../../commerce/merchandising.mjs";
import { matchesSearchQuery, scoreSearchQuery } from "../../commerce/storefront-search.mjs";
import { getCurrentLiveCollections, getCurrentLiveProducts } from "./catalogAvailability";

export { PURE_HALLOWEEN_PRODUCT_IDS, PURE_CHRISTMAS_PRODUCT_IDS };
export type Merchandising = typeof defaults;
export type ShopFeature = Merchandising["fallback"];
type Product = (typeof staticProducts)[number];
type Collection = (typeof staticCollections)[number];
export const shopDepartments = staticCollections.filter(collection => collection.kind === "department");
export const parentProducts = staticProducts.filter(product => !("variantOf" in product) && !("listingGroup" in product));
export const subcollections: Record<string, string[]> = {
  "gaming-desk": ["console-stands"],
  "personalized-gifts": ["photo-frames", "roses-hearts-gifts", "valentines-gifts"],
  "collectibles": ["can-holders", "tumbler-accessories"],
  "pet-accessories": ["pet-hats-costumes", "photo-frames"],
  "home-decor": ["hidden-stash-decor", "wine-holders", "roses-hearts-gifts", "valentines-gifts"],
  seasonal: defaults.activeSeason === "halloween" ? ["halloween", "masks-costumes"] : defaults.activeSeason === "christmas" ? ["christmas"] : defaults.activeSeason === "valentine" ? ["valentines-gifts"] : [],
};

export function isProductVisibleInSeason(productId: string, merchandising?: Merchandising): boolean {
  const activeSeason = merchandising?.activeSeason || defaults.activeSeason || "everyday";
  const hideOffSeason = merchandising?.hideOffSeasonProducts ?? defaults.hideOffSeasonProducts ?? true;
  if (!hideOffSeason) return true;
  if (activeSeason === "christmas") {
    return !PURE_HALLOWEEN_PRODUCT_IDS.includes(productId);
  }
  if (activeSeason === "halloween") {
    return !PURE_CHRISTMAS_PRODUCT_IDS.includes(productId);
  }
  if (activeSeason === "everyday" || activeSeason === "valentine") {
    return !PURE_HALLOWEEN_PRODUCT_IDS.includes(productId) && !PURE_CHRISTMAS_PRODUCT_IDS.includes(productId);
  }
  return true;
}
export function edmontonDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Edmonton", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(item => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function activeShopFeature(config: Merchandising, now = new Date()): ShopFeature {
  const today = edmontonDate(now);
  return config.campaign.enabled && today >= config.campaign.startDate && today <= config.campaign.endDate ? config.campaign : config.fallback;
}
/** Collection cards and filters use the lowest available option, not a stale parent price. */
export function lowestProductPrice(product: Product, priceFor: (id: string, cents: number) => number) {
  const variants = "variants" in product ? product.variants : undefined;
  return variants?.length ? Math.min(...variants.map(variant => priceFor(variant.id, variant.priceCents))) : priceFor(product.id, product.priceCents);
}
const normalize = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export interface SearchAutocompleteItem {
  id: string;
  name: string;
  category: string;
  isDesignOption: boolean;
  parentName?: string;
  priceCents: number;
  hasPriceRange: boolean;
  thumb: string;
  alt: string;
  url: string;
}

export function matchesProductSearch(
  product: Product,
  query: string,
  displayName = product.name,
  customCollections?: Collection[],
  allowTrailingPrefix = false,
) {
  const activeCollections = customCollections || getCurrentLiveCollections();
  return matchesSearchQuery(product, query, displayName, activeCollections, allowTrailingPrefix);
}

export function scoreProductSearch(
  product: Product,
  query: string,
  displayName = product.name,
  customCollections?: Collection[],
): number {
  const activeCollections = customCollections || getCurrentLiveCollections();
  return scoreSearchQuery(product, query, displayName, activeCollections);
}

export function searchCatalogAutocomplete(
  query: string,
  priceFor?: (id: string, cents: number) => number,
  nameFor?: (id: string, fallback: string) => string,
  limit = 7,
  customProducts?: Product[],
  customCollections?: Collection[],
  merchandising?: Merchandising,
): SearchAutocompleteItem[] {
  const q = normalize(query).trim();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const activeProducts = customProducts || getCurrentLiveProducts();
  const activeCollections = customCollections || getCurrentLiveCollections();
  const searchablePublicCatalog = activeProducts.filter(
    product => !("variantOf" in product) && !product.purchaseOnly && product.launchReady !== false,
  );

  const collectMatches = (allowTrailingPrefix: boolean) => {
    const scored: { item: SearchAutocompleteItem; score: number }[] = [];
    for (const product of searchablePublicCatalog) {
      if (
        !isProductVisibleInSeason(product.id, merchandising) ||
        ("listingGroup" in product && product.listingGroup && !isProductVisibleInSeason(product.listingGroup, merchandising))
      ) continue;
      const displayName = nameFor ? nameFor(product.id, product.name) : product.name;
      if (!matchesProductSearch(product, q, displayName, activeCollections, allowTrailingPrefix)) continue;

      const isDesignOption = Boolean("listingGroup" in product && product.listingGroup);
      const parentProduct = isDesignOption
        ? activeProducts.find(p => p.id === product.listingGroup)
        : undefined;

      const score = scoreProductSearch(product, q, displayName, activeCollections);
      const basePrice = priceFor ? lowestProductPrice(product, priceFor) : product.priceCents;
      const hasPriceRange = Boolean(
        ("variants" in product && product.variants && product.variants.length > 1) ||
          ("groupedDesigns" in product && product.groupedDesigns && product.groupedDesigns.length > 1),
      );

      scored.push({
        score,
        item: {
          id: product.id,
          name: displayName,
          category: product.category,
          isDesignOption,
          parentName: parentProduct
            ? (nameFor ? nameFor(parentProduct.id, parentProduct.name) : parentProduct.name)
            : undefined,
          priceCents: basePrice,
          hasPriceRange,
          thumb: product.images[0]?.thumb || product.images[0]?.src || "",
          alt: product.images[0]?.alt || displayName,
          url: `/shop/${product.id}`,
        },
      });
    }
    return scored;
  };

  let scored = collectMatches(false);
  if (scored.length === 0 && tokens[tokens.length - 1]?.length >= 3) {
    scored = collectMatches(true);
  }

  return scored
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
    .slice(0, limit)
    .map(entry => entry.item);
}
/** Never forward arbitrary search text (emails, phone numbers, etc.) to analytics. */
export function analyticsSearchTerm(query: string) {
  const activeParents = getCurrentLiveProducts().filter(product => !("variantOf" in product) && !("listingGroup" in product));
  const vocabulary = new Set(
    normalize(
      activeParents
        .map(product => `${product.name} ${product.category} ${"searchKeywords" in product && Array.isArray(product.searchKeywords) ? product.searchKeywords.join(" ") : ""}`)
        .join(" "),
    )
      .split(/[^a-z0-9]+/)
      .filter(word => word.length > 2),
  );
  return normalize(query).split(/[^a-z0-9]+/).filter(word => vocabulary.has(word)).slice(0, 8).join(" ") || "other product search";
}
