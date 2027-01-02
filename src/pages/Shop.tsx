import Managed3DViewer from "../components/Managed3DViewer";
import Valentine3DViewer, {
  VALENTINE_3D_MODEL_IDS,
  VALENTINE_STUDIO_SWATCHES,
  type StudioSwatch,
} from "../components/Valentine3DViewer";
import {StockStatus} from "../components/StockStatus";
import { shippingFee, productShippingFee } from "../lib/fulfillmentPricing";
import { MediaStage } from "../components/MediaStage";
import { MixPackOrder } from "../components/MixPackOrder";
import { FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { CatalogProduct } from "../data/catalog";
import settings from "../../commerce/settings.json";
import headphoneSearch from "../../commerce/headphone-search.json";
import christmasFaqs from "../../commerce/christmas-faqs.json";
import valentineFaqs from "../../commerce/valentine-faqs.json";
import "../valentine.css";
import lithophaneFaqs from "../../commerce/lithophane-faqs.json";
import vialCaseFaqs from "../../commerce/vial-case-faqs.json";
import holyWallArtFaqs from "../../commerce/holy-wall-art-faqs.json";
import { productFaqsFor } from "../../commerce/product-faqs.mjs";
import { business, reviewSummary, verifiedReviews } from "../data/business";
import {
  FALLBACK_SUMMARY,
  fetchPublicReviews,
  formatReviewDate,
  type LiveReviewSummary,
  type PublicReview,
  type ReviewAggregate,
  reviewPhotoUrl,
} from "../lib/reviews";
import { ShopDisplayAdmin } from "../components/ShopDisplayAdmin";
import { ModelDiscoveryAdmin } from "../components/ModelDiscoveryAdmin";
import { MobilePurchaseBar } from "../components/MobilePurchaseBar";
import { analyticsSearchTerm, isProductVisibleInSeason, lowestProductPrice, matchesProductSearch, scoreProductSearch, subcollections, PURE_CHRISTMAS_PRODUCT_IDS, PURE_HALLOWEEN_PRODUCT_IDS } from "../lib/shopDiscovery";
import { useShopFeature, useShopMerchandising } from "../components/SiteContent";
import { PageIntro } from "../components/Shared";
import { useCart, money } from "../components/Cart";
import { NotFound } from "./Studio";
import { shippingEstimate } from "./StorePolicy";
import storePolicy from "../../commerce/store-policy.json";
import "../shop.css";
import { trackShop, trackShopInteraction } from "../components/Analytics";
import { createShopifyCheckout, fulfillmentSku, shopifyConfigured } from "../lib/shopify";
import { useShopifyCatalog } from "../components/ShopifyCatalog";
import { type ProductContent, type SiteContent, useProductContent, useSiteContent } from "../components/SiteContent";
import { LithophaneProduct } from "../components/LithophaneProduct";
import { UpcomingTeaserStrip } from "../components/UpcomingProducts";
import deliveryPolicy from "../../commerce/delivery-policy.json" with {type:"json"};
import { PickupPreference, FulfillmentSelector, PICKUP_PRICE_DIFFERENCE, useFulfillment } from "../components/Fulfillment";
import { LithophaneAdmin } from "../components/LithophaneAdmin";
import { SaleAdmin } from "../components/SaleAdmin";
const Product3DAdmin=lazy(()=>import("../components/Product3DAdmin"));
const InventoryAdmin=lazy(()=>import("../components/InventoryAdmin").then(m=>({default:m.InventoryAdmin})));
const ProductManager=lazy(()=>import("../components/ProductManager").then(module=>({default:module.ProductManager})));
const ReviewsAdmin=lazy(()=>import("../components/ReviewsAdmin").then(m=>({default:m.ReviewsAdmin})));
const DeliveryAdmin=lazy(()=>import("../components/DeliveryAdmin").then(module=>({default:module.DeliveryAdmin})));
const NdaAdminPanel=lazy(()=>import("../components/NdaAdminPanel"));
import originalCategoryIds from "../../commerce/catalog-original-categories.json";
import { useCatalogAvailability, useLiveCatalog, getCurrentLiveProducts } from "../lib/catalogAvailability";
import { ProductDesignPicker } from "../components/ProductDesignPicker";
import { ShopCategoryNavigation } from "../components/ShopCategoryNavigation";
import { PhotoPrintOrder, PhotoMixPackOrder } from "../components/PhotoPrintOrder";
import frameSource from "../../commerce/photo-frames-source.json";
import consoleSource from "../../commerce/console-stands-source.json";
import candyCanSource from "../../commerce/candy-can-source.json";
import tumblerSource from "../../commerce/tumbler-accessories-source.json";
import { analyticsTestMode, setAnalyticsTestMode } from "../lib/analyticsPreferences";
import { productGallery } from "../lib/productGallery";
const consolePriceItems = consoleSource.products.flatMap(product => product.options.map(option => ({ ...option, name: `${product.name} — ${option.label}` })));

type Product = CatalogProduct;
type ProductVariant = NonNullable<CatalogProduct["variants"]>[number];
const variantsFor = (product: Product): ProductVariant[] =>
  "variants" in product ? product.variants || [] : [];
const isVariant = (product: Product) => "variantOf" in product;
const catalogProduct = (id: string, list: Product[] = getCurrentLiveProducts()) => list.find((product) => product.id === id);
const groupListings = (items: Product[], list: Product[] = getCurrentLiveProducts()) => [...new Map(items.map(item => {
  const grouped = "listingGroup" in item ? catalogProduct(item.listingGroup || "", list) || item : item;
  return [grouped.id, grouped] as const;
})).values()];
type Order = {
  id: string;
  number: string;
  createdAt: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  detailsStatus: string;
  deliveryStatus: string;
  fulfillment: string;
  testMode: boolean;
  canPay: boolean;
  paymentEligible: boolean;
  customRequest?: string;
  ownerNotification?: {status: string};
  notificationPreview?: string;
  revision?: string;
  paymentEmail: string;
  productionTime: string;
  pickupInstructions: string;
  customer: { name: string; email: string; phone: string };
  address: null | { street: string; city: string; postal: string };
  notes: string;
  subtotalCents: number;
  fulfillmentCents: number;
  taxCents: number;
  totalCents: number;
  lines: {
    id: string;
    name: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
  }[];
  history: { at: string; action: string; note?: string }[];
};
async function api(
  action: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const authHeaders = Object.fromEntries(Object.entries(headers).filter(([name,value])=>name.toLowerCase()!=="authorization" || value.trim()!=="Bearer"));
  const result = await fetch(`/.netlify/functions/shop?action=${action}`, {
    signal: AbortSignal.timeout(20000),
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...authHeaders },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data;
  try {
    data = await result.json();
  } catch {
    throw Error("The order service is unavailable. Please try again later.");
  }
  if (!result.ok) throw Error(data.error || "Unable to complete this request.");
  return data;
}
export function ShopNav({ showFulfillment = true }: { showFulfillment?: boolean } = {}) {
  const { sale } = useShopifyCatalog();
  const { collections } = useLiveCatalog();
  const merchandising = useShopMerchandising();
  const departmentCollections = collections.filter((collection) => collection.kind === "department" && (merchandising.hideOffSeasonProducts !== true || !["everyday", "valentine"].includes(merchandising.activeSeason) || collection.id !== "seasonal"));
  const departments = merchandising.departments.map(id => departmentCollections.find(collection => collection.id === id)).filter(Boolean);
  return (
    <>
    <nav className="shop-nav container" aria-label="Shop categories">
      <Link className="shop-nav-home" to="/shop">Shop</Link>
      <ShopCategoryNavigation links={[
        ...(merchandising.activeSeason === "valentine" ? [{ id: "valentine-special", label: "💕 Valentine Special" }] : []),
        ...(merchandising.activeSeason === "christmas" ? [{ id: "christmas-special", label: "🎄 Christmas Special" }] : []),
        ...(merchandising.activeSeason === "halloween" ? [{ id: "halloween-special", label: "🎃 Halloween Special" }] : []),
        { id: "all", label: "Shop all" },
        ...departments.filter(c => merchandising.hideOffSeasonProducts !== true || (merchandising.activeSeason === "christmas" ? !["halloween", "masks-costumes"].includes(c!.id) : merchandising.activeSeason === "halloween" ? c!.id !== "christmas" : !["halloween", "masks-costumes", "christmas", "seasonal"].includes(c!.id))).map(collection => ({ id: collection!.id, label: collection!.shortName })),
        ...(sale ? [{ id: "sale", label: `${sale.percentage}% off`, sale: true }] : []),
        { id: "gifts-under-25", label: "$25 & under" },
      ]} />
    </nav>
    {sale && <Link className="shop-sale-ribbon" to={merchandising.activeSeason === "christmas" && sale.collectionId === "christmas" ? "/shop/christmas-special/" : "/shop/sale"}><strong>{sale.percentage}% off · {sale.title}</strong><span>{sale.endAt ? `${merchandising.activeSeason === "christmas" && sale.collectionId === "christmas" ? "Early Christmas savings · ends " : "Shop before "}${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(new Date(sale.endAt))} ↗` : "Shop sale products ↗"}</span></Link>}
    {showFulfillment && <FulfillmentSelector />}
    </>
  );
}
function ShopNotice() {
  const { mode } = useFulfillment();
  const content = useSiteContent();
  return (
    <div className="shop-notice container">
      {settings.pricesAreProvisional
        ? "Collection preview — prices and production details are being reviewed. "
        : ""}
      Finished physical products <span aria-hidden="true">·</span> No digital files{" "}
      <span aria-hidden="true">·</span> {mode === "pickup" ? "Free Edmonton pickup by appointment" : "FREE tracked Canadian shipping across provinces"}{" "}
      <span aria-hidden="true">·</span> Secure Shopify checkout
    </div>
  );
}
function ProductImage({
  product,
  index = 0,
  large = false,
}: {
  product: Product;
  index?: number;
  large?: boolean;
}) {
  const image = product?.images[index] || product?.images[0];
  const primarySrc = large ? (image?.src || image?.thumb) : (image?.thumb || image?.src);
  const fullSrc = image?.src || image?.thumb;
  const thumbSrc = image?.thumb || image?.src;
  return primarySrc ? (
    <img
      className={product.galleryOverviewCover && index === 0 ? "shop-overview-cover" : undefined}
      src={primarySrc}
      srcSet={thumbSrc && fullSrc && thumbSrc !== fullSrc ? `${thumbSrc} 480w, ${fullSrc} 1200w` : undefined}
      sizes={large ? "(max-width: 700px) 90vw, 45vw" : "(max-width: 700px) 90vw, (max-width: 1000px) 45vw, 30vw"}
      alt={image?.alt || product.name}
      loading={large ? "eager" : "lazy"}
      decoding="async"
      width="900"
      height="900"
    />
  ) : (
    <div className="shop-image-pending">Product photography pending</div>
  );
}
function formatCartAttributeEntries(attributes?: { key: string; value: string }[]): string[] {
  if (!attributes?.length) return [];
  const entries: string[] = [];
  let photoAdded = false;
  for (const attr of attributes) {
    if (!attr.key || !attr.value) continue;
    if (attr.key === "Design SKU") continue;
    if (attr.key === "Personalization photo") {
      if (!photoAdded) {
        entries.push("✓ Personalization photo attached");
        photoAdded = true;
      }
      continue;
    }
    if (/^Personalization photo \d+$/.test(attr.key)) {
      entries.push(`✓ ${attr.key.replace("Personalization ", "")} attached`);
      continue;
    }
    if (attr.key === "Original filename") {
      entries.push(attr.value);
      continue;
    }
    if (attr.key === "Filament colour" || attr.key === "Colour") {
      entries.push(`Colour: ${attr.value}`);
      continue;
    }
    if (attr.key === "Custom nameplate text") {
      entries.push(`Nameplate: ${attr.value}`);
      continue;
    }
    if (/choices|designs/i.test(attr.key)) {
      entries.push(attr.value);
      continue;
    }
    entries.push(`${attr.key}: ${attr.value}`);
  }
  return entries;
}
function AddProduct({
  product,
  variantId,
  onVariantChange,
  onColorSelect,
  activePreviewThumb,
  formId,
  showStock = true,
}: {
  product: Product;
  variantId?: string;
  onVariantChange?: (id: string) => void;
  onColorSelect?: (imageIndex: number, hex?: string) => void;
  activePreviewThumb?: { src: string; label?: string };
  formId?: string;
  showStock?: boolean;
}) {
  const { add,remainingFor } = useCart();
  const { priceFor, nameFor } = useShopifyCatalog();
  const { products } = useLiveCatalog();
  const [quantity, setQuantity] = useState(1);
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [slotColorIdxs, setSlotColorIdxs] = useState<Record<string, number>>({});
  const [slotTexts, setSlotTexts] = useState<Record<string, string>>({});
  const [customText, setCustomText] = useState("");
  const [addError, setAddError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [confirmationKey, setConfirmationKey] = useState(0);
  const confirmationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const variants = variantsFor(product);
  const colorOptions = product.colorOptions || [];
  const activeColor = colorOptions[selectedColorIdx] || colorOptions[0];
  const customTextOpt = product.customTextOption;
  const variantLabel =
    "variantLabel" in product && typeof product.variantLabel === "string"
      ? product.variantLabel
      : "Bottle diameter";
  const selectedId = variantId || variants[0]?.id;
  const activeVariantObj = variants.find((v) => v.id === selectedId);
  const partSlots = activeVariantObj?.partSlots || [];
  const hasSlotTextOptions = partSlots.some((slot) => Boolean(slot.textOption));
  useEffect(() => {
    setSelectedColorIdx(0);
    setCustomText("");
    setSlotTexts({});
  }, [product.id]);
  useEffect(() => {
    if (!partSlots.length) {
      setSlotColorIdxs({});
      return;
    }
    const defaults: Record<string, number> = {};
    for (const slot of partSlots) {
      const idx = typeof slot.defaultColorIdx === "number" && slot.defaultColorIdx >= 0 && slot.defaultColorIdx < colorOptions.length
        ? slot.defaultColorIdx
        : 0;
      defaults[slot.key] = idx;
    }
    setSlotColorIdxs(defaults);
  }, [product.id, selectedId]);
  useEffect(
    () => () => {
      if (confirmationTimer.current) clearTimeout(confirmationTimer.current);
    },
    [],
  );
  const orderProduct = selectedId ? catalogProduct(selectedId, products) || product : product;
  const available=remainingFor(orderProduct.id);
  const getSlotColorIdx = (slot: NonNullable<typeof partSlots>[number]) => {
    const raw = slotColorIdxs[slot.key] ?? slot.defaultColorIdx ?? 0;
    return raw >= 0 && raw < colorOptions.length ? raw : 0;
  };
  const resolveColorImageIndex = (colorOpt: NonNullable<Product["colorOptions"]>[number] | undefined, vId: string | undefined) => {
    if (!colorOpt) return undefined;
    if (vId && colorOpt.variantImages && typeof colorOpt.variantImages[vId] === "number") {
      return colorOpt.variantImages[vId];
    }
    return colorOpt.imageIndex;
  };
  const allSlotsMatchFirst = partSlots.length > 1 && partSlots.every((slot) => getSlotColorIdx(slot) === getSlotColorIdx(partSlots[0]));
  return (
    <form
      id={formId}
      className="shop-add"
      onSubmit={(e) => {
        e.preventDefault();
        if ("launchReady" in product && product.launchReady === false) return;
        setAddError("");
        const attrs: { key: string; value: string }[] = [];
        const summaryParts: string[] = [];
        if (partSlots.length > 0 && colorOptions.length > 0) {
          for (const slot of partSlots) {
            const slotColor = colorOptions[getSlotColorIdx(slot)] || colorOptions[0];
            attrs.push({ key: slot.key, value: slotColor.spoolName });
            const shortPiece = slot.label.split("·")[0].trim();
            if (slot.textOption) {
              const trimmedSlotText = (slotTexts[slot.key] || "").trim();
              attrs.push({
                key: slot.textOption.attributeKey,
                value: trimmedSlotText || "Blank plaque (no custom text)",
              });
              summaryParts.push(`${shortPiece}: ${slotColor.label}${trimmedSlotText ? ` ("${trimmedSlotText}")` : ""}`);
            } else {
              summaryParts.push(`${shortPiece}: ${slotColor.label}`);
            }
          }
        } else {
          if (activeColor) {
            attrs.push({ key: "Colour", value: activeColor.spoolName });
            summaryParts.push(activeColor.label);
          }
          if (customTextOpt) {
            const trimmed = customText.trim();
            attrs.push({ key: customTextOpt.attributeKey, value: trimmed || "Blank plaque (no custom text)" });
            if (trimmed) summaryParts.push(`Name: "${trimmed}"`);
          }
        }
        if (!add(orderProduct.id, quantity, attrs.length ? attrs : undefined)) { setConfirmation(""); setAddError("This quantity is not available. Review your cart or refresh to check stock."); return; }
        const summaryExtras = summaryParts.join(" · ");
        setConfirmation(`${quantity} × ${nameFor(orderProduct.id, orderProduct.name)}${summaryExtras ? ` (${summaryExtras})` : ""}`);
        setConfirmationKey((current) => current + 1);
        if (confirmationTimer.current) clearTimeout(confirmationTimer.current);
        confirmationTimer.current = setTimeout(() => setConfirmation(""), 9000);
      }}
    >
      {variants.length > 0 && !("groupedDesigns" in product) && (
        variants.length <= 4 ? (
          <fieldset className="shop-variant-cards-group">
            <legend>{variantLabel}</legend>
            <div className="shop-variant-cards" role="radiogroup" aria-label={`${variantLabel} for ${nameFor(product.id, product.name)}`}>
              {variants.map((variant) => {
                const isSelected = variant.id === selectedId;
                const shortLabel = variant.label.split(/\s+—\s+/)[0]?.trim() || variant.label;
                const subLabel = variant.label.includes(" — ") ? variant.label.split(/\s+—\s+/).slice(1).join(" · ") : "";
                return (
                  <button
                    key={variant.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`shop-variant-card${isSelected ? " is-selected" : ""}`}
                    onClick={() => {
                      const nextVariantId = variant.id;
                      onVariantChange?.(nextVariantId);
                      const matchedVariant = variants.find((v) => v.id === nextVariantId);
                      if (matchedVariant?.partSlots?.length && typeof matchedVariant.imageIndex === "number") {
                        onColorSelect?.(matchedVariant.imageIndex);
                        return;
                      }
                      const colorVariantIdx = activeColor?.variantImages?.[nextVariantId];
                      if (typeof colorVariantIdx === "number") {
                        onColorSelect?.(colorVariantIdx);
                      } else if (matchedVariant && typeof matchedVariant.imageIndex === "number") {
                        onColorSelect?.(matchedVariant.imageIndex);
                      } else {
                        const fallbackIdx = resolveColorImageIndex(activeColor, nextVariantId);
                        if (typeof fallbackIdx === "number") onColorSelect?.(fallbackIdx);
                      }
                    }}
                  >
                    <span className="shop-variant-card-top">
                      <strong>{shortLabel}</strong>
                      <span className="shop-variant-card-price">{money(priceFor(variant.id, variant.priceCents))}</span>
                    </span>
                    {subLabel && <small>{subLabel}</small>}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <label className="shop-variant-select">
            {variantLabel}
            <select
              value={selectedId}
              onChange={(event) => {
                const nextVariantId = event.target.value;
                onVariantChange?.(nextVariantId);
                const matchedVariant = variants.find((v) => v.id === nextVariantId);
                if (matchedVariant?.partSlots?.length && typeof matchedVariant.imageIndex === "number") {
                  onColorSelect?.(matchedVariant.imageIndex);
                  return;
                }
                const colorVariantIdx = activeColor?.variantImages?.[nextVariantId];
                if (typeof colorVariantIdx === "number") {
                  onColorSelect?.(colorVariantIdx);
                } else if (matchedVariant && typeof matchedVariant.imageIndex === "number") {
                  onColorSelect?.(matchedVariant.imageIndex);
                } else {
                  const fallbackIdx = resolveColorImageIndex(activeColor, nextVariantId);
                  if (typeof fallbackIdx === "number") onColorSelect?.(fallbackIdx);
                }
              }}
              aria-label={`${variantLabel} for ${nameFor(product.id, product.name)}`}
            >
              {variants.map((variant) => (
                <option key={variant.id} value={variant.id}>
                  {variant.label} · {money(priceFor(variant.id, variant.priceCents))}
                </option>
              ))}
            </select>
          </label>
        )
      )}
      {showStock && colorOptions.length > 0 && partSlots.length > 0 && (
        <fieldset className="shop-color-picker shop-multi-color-picker">
          <legend>
            Mix &amp; match colours <strong>({partSlots.length} pieces)</strong>
          </legend>
          <div className="shop-multi-toolbar">
            {activePreviewThumb?.src && (
              <div className="shop-multi-mobile-preview" aria-live="polite">
                <img src={activePreviewThumb.src} alt="" width="40" height="40" />
                <span>{activePreviewThumb.label || "Selected preview"}</span>
              </div>
            )}
            <span className="shop-multi-hint">Choose any colour for each piece — tap a shade to preview it.</span>
            <div className="shop-multi-actions">
              {partSlots.length > 1 && (
                <button
                  type="button"
                  className="shop-multi-action-btn"
                  disabled={allSlotsMatchFirst}
                  onClick={() => {
                    const firstIdx = getSlotColorIdx(partSlots[0]);
                    const next: Record<string, number> = {};
                    for (const s of partSlots) next[s.key] = firstIdx;
                    setSlotColorIdxs(next);
                  }}
                >
                  {allSlotsMatchFirst ? "All matching" : "Match all to #1"}
                </button>
              )}
              {typeof activeVariantObj?.imageIndex === "number" && (
                <button
                  type="button"
                  className="shop-multi-action-btn"
                  onClick={() => onColorSelect?.(activeVariantObj.imageIndex!)}
                >
                  Set photo
                </button>
              )}
            </div>
          </div>
          <div className="shop-part-slots">
            {partSlots.map((slot, slotIndex) => {
              const slotColorIdx = getSlotColorIdx(slot);
              const slotColor = colorOptions[slotColorIdx] || colorOptions[0];
              const slotTextValue = slotTexts[slot.key] || "";
              return (
                <div className="shop-part-slot" key={slot.key}>
                  <div className="shop-part-slot-head">
                    <span className="shop-part-badge" aria-hidden="true">{slotIndex + 1}</span>
                    <strong>{slot.label}</strong>
                    <span className="shop-part-picked">{slotColor.label}</span>
                  </div>
                  <div
                    className="shop-color-swatches shop-color-swatches-compact"
                    role="group"
                    aria-label={`${slot.label} colour options`}
                  >
                    {colorOptions.map((opt, idx) => {
                      const isSelected = idx === slotColorIdx;
                      return (
                        <button
                          type="button"
                          key={`${slot.key}-${opt.label}`}
                          className={`shop-color-swatch shop-color-swatch-compact${isSelected ? " is-selected" : ""}`}
                          aria-pressed={isSelected}
                          aria-label={`${slot.label}: ${opt.label}`}
                          title={opt.label}
                          onClick={() => {
                            setSlotColorIdxs((prev) => ({ ...prev, [slot.key]: idx }));
                            const targetIdx = resolveColorImageIndex(opt, slot.previewVariantId);
                            if (typeof targetIdx === "number") onColorSelect?.(targetIdx, opt.hex);
                            trackShopInteraction("select_variant", { item_id: `${product.id}:${slot.key}:${opt.label}` });
                          }}
                        >
                          <span
                            className="shop-color-dot"
                            style={{ background: opt.hex }}
                            aria-hidden="true"
                          >
                            {opt.accentHex && <span className="shop-color-dot-accent" style={{ background: opt.accentHex }} />}
                          </span>
                          <span className="shop-color-label">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {slot.textOption && (
                    <label className="shop-slot-text-field">
                      <span>
                        {slot.textOption.label}
                        <small className="shop-char-count">{slotTextValue.length} / {slot.textOption.maxLength}</small>
                      </span>
                      <input
                        type="text"
                        maxLength={slot.textOption.maxLength}
                        placeholder={slot.textOption.placeholder}
                        value={slotTextValue}
                        onChange={(e) => setSlotTexts((prev) => ({ ...prev, [slot.key]: e.target.value }))}
                        aria-label={slot.textOption.label}
                      />
                    </label>
                  )}
                </div>
              );
            })}
          </div>
          <p className="shop-color-spool-note">
            Each piece is crafted to order in matte plant-based PLA bioplastic and listed individually in your cart &amp; order summary.
          </p>
        </fieldset>
      )}
      {showStock && colorOptions.length > 0 && partSlots.length === 0 && (
        <fieldset className="shop-color-picker">
          <legend>
            Colour: <strong>{activeColor.label}</strong>
          </legend>
          <div className="shop-color-swatches" role="group" aria-label={`Colour options for ${nameFor(product.id, product.name)}`}>
            {colorOptions.map((opt, idx) => {
              const isSelected = idx === selectedColorIdx;
              return (
                <button
                  type="button"
                  key={opt.label}
                  className={`shop-color-swatch${isSelected ? " is-selected" : ""}`}
                  aria-pressed={isSelected}
                  aria-label={opt.label}
                  title={opt.label}
                  onClick={() => {
                    setSelectedColorIdx(idx);
                    const targetIdx = resolveColorImageIndex(opt, selectedId);
                    if (typeof targetIdx === "number") onColorSelect?.(targetIdx, opt.hex);
                    trackShopInteraction("select_variant", { item_id: `${product.id}:${opt.label}` });
                  }}
                >
                  <span
                    className="shop-color-dot"
                    style={{ background: opt.hex }}
                    aria-hidden="true"
                  >
                    {opt.accentHex && <span className="shop-color-dot-accent" style={{ background: opt.accentHex }} />}
                  </span>
                  <span className="shop-color-label">{opt.label}</span>
                </button>
              );
            })}
          </div>
          <p className="shop-color-spool-note">Selected finish: <strong>{activeColor.spoolName}</strong> · Select any shade to preview it in a real space.</p>
        </fieldset>
      )}
      {customTextOpt && !hasSlotTextOptions && (
        <label className="shop-custom-text-field">
          <span>
            {customTextOpt.label}
            <small className="shop-char-count">{customText.length} / {customTextOpt.maxLength}</small>
          </span>
          <input
            type="text"
            maxLength={customTextOpt.maxLength}
            placeholder={customTextOpt.placeholder}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            aria-label={customTextOpt.label}
          />
          {customTextOpt.helper && <small className="shop-custom-text-helper">{customTextOpt.helper}</small>}
        </label>
      )}
      {showStock && <StockStatus ids={[orderProduct.id]}/>}
      <label>
        Quantity
        <input
          aria-label={`Quantity for ${nameFor(product.id, product.name)}`}
          type="number"
          min="1"
          max={Math.max(1,Math.min(20,available))}
          step="1"
          required
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
      </label>
      <button className="button" type="submit" disabled={available<1 || ("launchReady" in product && product.launchReady === false)}>
        {"launchReady" in product && product.launchReady === false ? "Preview only — ordering not open" : <>Add to cart <span aria-hidden="true">+</span></>}
      </button>
      {addError && <p className="shop-checkout-error" role="alert">{addError}</p>}
      {confirmation && (
        <div
          className="shop-added-confirmation"
          key={confirmationKey}
          role="status"
          aria-live="polite"
        >
          <span className="shop-added-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false">
              <path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20 8H7" />
              <circle cx="10" cy="19" r="1.25" />
              <circle cx="17" cy="19" r="1.25" />
              <polyline points="10,10 11.6,11.6 15,8.2" />
            </svg>
          </span>
          <span>
            <strong>Added to cart</strong>
            <small>{confirmation}</small>
          </span>
          <Link className="shop-added-checkout-btn" to="/shop/cart">Cart &amp; Checkout →</Link>
        </div>
      )}
    </form>
  );
}
function ShopProductCard({ product, listId }: { product: Product; listId?: string }) {
  const { priceFor, nameFor, compareAtFor, sale } = useShopifyCatalog();
  const { products: liveCatalogProducts } = useLiveCatalog();
  const managedProducts = useProductContent();
  const managed = product.id === "lithophane-table-lamp" ? managedProducts["lithophane-table-lamp"] : null;
  const displayName = nameFor(product.id, product.name);
  const displayPrice = managed ? priceFor(product.id, managed.priceCents) : lowestProductPrice(product, priceFor);
  const lowestVariant = [...variantsFor(product)].sort((a, b) => priceFor(a.id, a.priceCents) - priceFor(b.id, b.priceCents))[0];
  const regularPrice = compareAtFor(managed ? product.id : lowestVariant?.id || product.id);
  const alternate = "galleryOverviewCover" in product && product.galleryOverviewCover ? undefined : product.images[1];
  const variants = variantsFor(product);
  const hasPriceRange = variants.length > 1 && variants.some(
    (variant) => priceFor(variant.id, variant.priceCents) !== priceFor(variants[0].id, variants[0].priceCents),
  );
  const fixedPackOffer = product.bundleOffers?.length && product.mixPackConfig?.allowSingle === false ? product.bundleOffers[0] : null;
  const fixedPackSku = fixedPackOffer ? catalogProduct(fixedPackOffer.sku, liveCatalogProducts) : null;
  const multiPackOffer = product.bundleOffers?.length && product.mixPackConfig?.allowSingle !== false ? product.bundleOffers[0] : null;
  const multiPackSku = multiPackOffer ? catalogProduct(multiPackOffer.sku, liveCatalogProducts) : null;
  const cardPrice = fixedPackSku ? priceFor(fixedPackSku.id, fixedPackSku.priceCents) : displayPrice;
  return (
    <article className="shop-card" onClick={(event) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link?.getAttribute("href")?.startsWith(`/shop/${product.id}`)) trackShop("select_item", [{ id: product.id, quantity: 1, priceCents: displayPrice }], undefined, listId);
    }}>
      <Link className="shop-card-image" to={`/shop/${product.id}`}>
        <ProductImage product={product} />
        {(alternate?.thumb || alternate?.src) && (
          <img
            className="shop-card-alternate"
            src={alternate.thumb || alternate.src}
            srcSet={alternate.thumb && alternate.src && alternate.thumb !== alternate.src ? `${alternate.thumb} 480w, ${alternate.src} 1200w` : undefined}
            sizes="(max-width: 700px) 90vw, (max-width: 1000px) 45vw, 30vw"
            alt=""
            loading="lazy"
            decoding="async"
            width="900"
            height="900"
            aria-hidden="true"
          />
        )}
        <span className="shop-badge">{product.category}</span>
        {regularPrice && <span className="shop-sale-badge">{sale?.percentage}% OFF</span>}
      </Link>
      <div className="shop-card-body">
        <StockStatus ids={variants.length?variants.map(v=>v.id):[product.id]}/>
        <p className="eyebrow">Made in Edmonton</p>
        <h3><Link to={`/shop/${product.id}`}>{displayName}</Link></h3>
        <p className="shop-price">
          {fixedPackOffer ? `${fixedPackOffer.quantity} for ` : hasPriceRange ? "From " : ""}{money(cardPrice)}
          {multiPackOffer && multiPackSku && product.id !== "mini-safari-animal-figurines" ? (
            <>{" · "}<span className="shop-price-bundle">{multiPackOffer.quantity} for {money(priceFor(multiPackSku.id, multiPackSku.priceCents))}&nbsp;<span>CAD</span></span></>
          ) : (
            <>&nbsp;<span>CAD</span></>
          )}
        </p>
        {regularPrice && <p className="shop-regular-price">Regular {money(regularPrice)}&nbsp;CAD</p>}{product.shippingPriceMode==='per-order'&&<p className="small"><strong>Mix & match</strong> · {money(productShippingFee(product.id))} delivery once per order</p>}
        {product.colorOptions && product.colorOptions.length > 0 && (
          <div className="shop-card-swatches">
            <span className="sr-only">{`${product.colorOptions.length} colour ${product.colorOptions.length === 1 ? "option" : "options"}`}</span>
            <span className="shop-card-dots" aria-hidden="true">
              {product.colorOptions.map((c) => (
                <span key={c.label} className="shop-card-dot" style={{ background: c.hex }} title={c.label} />
              ))}
            </span>
            <span className="shop-card-swatch-text">
              {product.colorOptions.length > 1 ? `${product.colorOptions.length} matte colours` : product.colorOptions[0].label}
              {product.customTextOption ? " · Custom name" : ""}
            </span>
          </div>
        )}
        {"personalization" in product ? (
          <>
            <p className="shop-card-mobile-perk">Photo print included</p>
            <p className="small">{product.addonPricing && multiPackOffer && multiPackSku ? `Your photo print included · 1–${product.addonPricing.maxQuantity} mix & match (+${money(product.addonPricing.extraPriceCents)}/extra)` : multiPackOffer ? `Your photo print included · Pick & choose 1 or ${multiPackOffer.quantity}` : "Your photo print included"}</p>
            <Link className="button" to={`/shop/${product.id}`}>{product.colorOptions && product.colorOptions.length > 1 ? "Personalize & choose colour ↗" : "Personalize yours ↗"}</Link>
          </>
        ) : product.customTextOption ? (
          <>
            <p className="shop-card-mobile-perk">Custom name included</p>
            <Link className="button" to={`/shop/${product.id}`}>Personalize &amp; choose colour ↗</Link>
          </>
        ) : managed ? (
          <>
            <p className="shop-card-mobile-perk">Custom photo · LED base</p>
            <Link className="button" to={`/shop/${product.id}`}>{managed.available ? "Personalize yours ↗" : "View details ↗"}</Link>
          </>
        ) : fixedPackOffer ? (
          <>
            <p className="shop-card-mobile-perk">Bundle · mix &amp; match {fixedPackOffer.quantity}</p>
            <p className="small">Bundle deal · mix &amp; match any {fixedPackOffer.quantity} · Free Canadian shipping</p>
            <Link className="button" to={`/shop/${product.id}`}>Pick any {fixedPackOffer.quantity} for {money(cardPrice)} ↗</Link>
          </>
        ) : multiPackOffer && multiPackSku && product.id !== "mini-safari-animal-figurines" ? (
          <>
            <p className="shop-card-mobile-perk">1 or {multiPackOffer.quantity}-pack bundle</p>
            <p className="small">Pick &amp; choose 1 or {multiPackOffer.quantity} designs</p>
            <Link className="button" to={`/shop/${product.id}`}>Choose designs ↗</Link>
          </>
        ) : variantsFor(product).length ? (
          <Link className="button" to={`/shop/${product.id}`}>
            {product.colorOptions && product.colorOptions.length > 1
              ? "Choose style & colour ↗"
              : "variantLabel" in product && product.variantLabel === "Design"
                ? "Choose design ↗"
                : "variantLabel" in product && product.variantLabel === "Console model"
                  ? "Choose console model ↗"
                  : "variantLabel" in product && typeof product.variantLabel === "string" && !/size|diameter/i.test(product.variantLabel)
                    ? "Choose option ↗"
                    : "Choose size ↗"}
          </Link>
        ) : product.colorOptions && product.colorOptions.length > 1 ? (
          <Link className="button" to={`/shop/${product.id}`}>Choose colour ↗</Link>
        ) : (
          <Link className="button" to={`/shop/${product.id}`}>View details &amp; buy ↗</Link>
        )}
      </div>
    </article>
  );
}

function BenefitIcon({ type }: { type: string }) {
  const paths: Record<string, React.ReactNode> = {
    local: <><path d="M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Z"/><circle cx="12" cy="10" r="2"/></>,
    made: <><path d="M4 17 17 4l3 3L7 20H4v-3Z"/><path d="m14 7 3 3"/></>,
    checkout: <><rect x="4" y="7" width="16" height="11" rx="2"/><path d="M4 11h16M8 15h3"/></>,
    shipping: <><path d="M3 6h11v11H3zM14 10h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[type]}</svg>;
}

function ShopBenefits() {
  const { mode } = useFulfillment();
  const content = useSiteContent();
  const turnaround = content.productionTime.replace(/Usually /i, "");
  const formattedTurnaround = turnaround.charAt(0).toUpperCase() + turnaround.slice(1);
  return (
    <div className="shop-benefits" aria-label="Shopping benefits">
      <div><BenefitIcon type="local"/><span><strong>Made in Edmonton</strong><small>Small-batch studio craft</small></span></div>
      <div><BenefitIcon type="made"/><span><strong>Fast turnaround</strong><small>{formattedTurnaround}</small></span></div>
      <div><BenefitIcon type="checkout"/><span><strong>Secure checkout</strong><small>Powered by Shopify</small></span></div>
      <div><BenefitIcon type="shipping"/><span><strong>{mode === "pickup" ? "Edmonton pickup" : "Tracked shipping"}</strong><small>{mode === "pickup" ? "By appointment" : "Across Canada"}</small></span></div>
    </div>
  );
}

function ShopSearch() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  useEffect(() => setQuery(params.get("q") || ""), [params]);
  return <form className="container shop-search" role="search" onSubmit={event => {
    event.preventDefault();
    navigate(`/shop/all${query.trim() ? `?q=${encodeURIComponent(query.trim().slice(0, 80))}` : ""}#products`);
  }}>
    <label className="shop-search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><span className="sr-only">Search shop products</span><input type="search" maxLength={80} placeholder="Find a gift, mask or desk accessory…" value={query} onChange={event => setQuery(event.target.value)} /></label>
    <button type="submit">Search <span aria-hidden="true">→</span></button>
  </form>;
}
function ProductGrid({ listed, listId }: { listed: Product[]; listId: string }) {
  const archived = useCatalogAvailability();
  listed = listed.filter(p=>!archived.includes(p.id));
  const grid = useRef<HTMLDivElement>(null);
  const { mode } = useFulfillment();
  const { priceFor } = useShopifyCatalog();
  const signature = listed.map(product => `${product.id}:${lowestProductPrice(product, priceFor)}`).join(",");
  useEffect(() => {
    if (!grid.current || !listed.length) return;
    const track = () => trackShop("view_item_list", listed.map(product => ({ id: product.id, quantity: 1, priceCents: lowestProductPrice(product, priceFor) })), mode, listId);
    if (!("IntersectionObserver" in window)) { track(); return; }
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { track(); observer.disconnect(); } }, { threshold: 0.1 });
    observer.observe(grid.current);
    return () => observer.disconnect();
  }, [listId, signature, mode]);
  return <div className="shop-grid" ref={grid} data-list-id={listId}>{listed.map(product => <ShopProductCard key={product.id} product={product} listId={listId} />)}</div>;
}
function CollectionTiles({ ids, compact = false }: { ids: string[]; compact?: boolean }) {
  const merchandising = useShopMerchandising();
  const { products, collections } = useLiveCatalog();
  return <div className={compact ? "shop-subcollection-grid" : "shop-collection-grid"}>
    {ids.map((id, index) => {
      const collection = collections.find(item => item.id === id);
      const visibleIds = collection ? collection.products.filter(pid => isProductVisibleInSeason(pid, merchandising)) : [];
      const coverId = collection && (isProductVisibleInSeason(collection.coverProduct, merchandising) ? collection.coverProduct : visibleIds[0]);
      const cover = coverId ? catalogProduct(coverId, products) : undefined;
      if (!collection || !cover || !visibleIds.length) return null;
      return <Link className="shop-collection-card" style={{ "--delay": `${(index % 3) * 70}ms` } as React.CSSProperties} key={id} to={`/shop/${id}/`}>
        <CollectionCover collectionId={id} product={cover} /><span className="shop-collection-overlay"><small>{visibleIds.length} {visibleIds.length === 1 ? "product" : "products"}</small><strong>{collection.name}</strong><span>Shop collection <span className="shop-collection-arrow" aria-hidden="true">→</span></span></span>
      </Link>;
    })}
  </div>;
}
const CUSTOM_COLLECTION_COVERS: Record<string, { src: string; alt: string; objectPosition?: string }> = {
  "hidden-stash-decor": {
    src: "/media/shop/_collections/hidden-stash-decor-4x3-1440.webp",
    alt: "Outdoor Hidden Key Holders crafted in UV-resistant outdoor ASA — house number key safes, cat welcome plaques, lovebirds and miniature fairy doors",
  },
  "wine-holders": {
    src: "/media/shop/_collections/wine-holders-4x3-1440.webp",
    alt: "Wine Holders & Bar Décor collection on a warm dining sideboard — sculptural bottle stands and decorative wine cork collectors",
  },
  "pet-accessories": {
    src: "/media/shop/party-hat-pet-costume/1-1200.webp",
    alt: "Cat wearing a sculpted Happy Purr-day birthday party hat in warm studio lighting",
    objectPosition: "50% 40%",
  },
  "home-decor": {
    src: "/media/shop/_collections/wine-holders-4x3-1440.webp",
    alt: "Home & Décor collection on a warm dining sideboard — sculptural red wine rack and decorative barrel cork collector",
  },
  "roses-hearts-gifts": {
    src: "/media/shop/_collections/roses-hearts-gifts-4x3-1440.webp",
    alt: "Roses & Hearts Gifts collection on sunlit oak — crimson sculpted rose heart wine holder and personalized LOVE couple photo frame",
  },
  "planters": {
    src: "/media/shop/_collections/planters-studio-4x3-1440.webp",
    alt: "Planters & Pots collection on a sunlit oak shelf — Hikari fluted self-watering planter, scalloped ceramic-feel coffee table planter, smiling frog pot, and cream sitting cat planter",
  },
};
function CollectionCover({ collectionId, product, large = false }: { collectionId: string; product: Product; large?: boolean }) {
  if (collectionId === "photo-frames") return <img className="photo-frame-collection-cover" src="/media/shop/personalized-photo-holder-designs/cover-photo-1200.webp" srcSet="/media/shop/personalized-photo-holder-designs/cover-photo-480.webp 480w, /media/shop/personalized-photo-holder-designs/cover-photo-1200.webp 1200w" sizes="(max-width: 700px) 90vw, 45vw" alt="Four personalized photo holder styles with sample photos" loading={large ? "eager" : "lazy"} decoding="async" width="565" height="753" />;
  const customCover = CUSTOM_COLLECTION_COVERS[collectionId];
  if (customCover) return <img src={customCover.src} alt={customCover.alt} style={customCover.objectPosition ? { objectPosition: customCover.objectPosition } : undefined} loading={large ? "eager" : "lazy"} decoding="async" width="1440" height="1080" />;
  return <ProductImage product={product} large={large} />;
}
function StudioProof() {
  return <section className="container shop-studio-proof" aria-labelledby="shop-studio-proof-title">
    <div className="shop-studio-proof-copy"><p className="eyebrow">★★★★★ {reviewSummary.rating} RATED EDMONTON STUDIO · {reviewSummary.totalCount} PUBLIC REVIEWS</p><h2 id="shop-studio-proof-title">Made in Edmonton. Trusted by real buyers.</h2><p>Custom Build Studio designs and crafts finished gifts and custom parts in Edmonton, rated 5.0★ across Google Business Profile and Etsy.</p><div className="button-row"><Link className="text-link" to="/reviews">Read verified customer reviews →</Link><a className="text-link" href={business.googleProfile} target="_blank" rel="noreferrer">Google reviews ({reviewSummary.googleCount}) ↗</a><Link className="text-link" to="/work">See our studio work ↗</Link></div></div>
    <div className="shop-studio-assurances"><Link to="/shipping-returns"><BenefitIcon type="shipping"/><span><strong>Clear shipping & returns</strong><small>FREE tracked Canadian shipping &amp; 30-day returns →</small></span></Link><Link to="/contact"><BenefitIcon type="local"/><span><strong>A question before you buy?</strong><small>Ask us about size, colour or custom work →</small></span></Link></div>
  </section>;
}
export function Shop() {
  const { mode } = useFulfillment();
  const { priceFor, nameFor, sale } = useShopifyCatalog();
  const { products, collections, rows: adminRows } = useLiveCatalog();
  const content = useSiteContent();
  const merchandising = useShopMerchandising();
  const feature = useShopFeature();
  const evergreenProducts = products.filter((product) => !("variantOf" in product) && !("listingGroup" in product) && !product.purchaseOnly);
  const cover = catalogProduct(feature.coverProduct, products) || evergreenProducts[0];
  const featured = groupListings(feature.featuredIds.map(id => catalogProduct(id, products)).filter((product): product is Product => Boolean(product)), products);
  const featuredIdSet = new Set(featured.map(p => p.id));
  const visibleEvergreenCount = evergreenProducts.filter(product => isProductVisibleInSeason(product.id, merchandising)).length;
  const budget = evergreenProducts.filter(product => !featuredIdSet.has(product.id) && isProductVisibleInSeason(product.id, merchandising) && lowestProductPrice(product, priceFor) <= 2500).slice(0, 4);

  return <>
    <ShopNav showFulfillment={false} />
    <section className="shop-hero shop-hub-hero shop-campaign-hero" aria-labelledby="shop-campaign-title"><div className="container shop-hero-grid">
      <div className="shop-campaign-copy"><p className="eyebrow">{feature.eyebrow}</p><h1 id="shop-campaign-title">{feature.title}</h1><p className="lead">{feature.description}</p><Link className="button" to={`/shop/${feature.destination}/`}>{feature.buttonLabel} ↗</Link><p className="shop-campaign-assurance"><BenefitIcon type={mode === "pickup" ? "local" : "shipping"} />{mode === "pickup" ? "Edmonton pickup by appointment" : "Crafted to order in Edmonton · Ready in 2–3 business days"}</p></div>
      {cover && <Link to={`/shop/${cover.id}/`} className="shop-hero-photo" onClick={() => trackShop("select_item", [{ id: cover.id, quantity: 1, priceCents: lowestProductPrice(cover, priceFor) }], mode, "shop_campaign")}><ProductImage product={cover} index={feature.imageIndex} large /><span><strong>{nameFor(cover.id, cover.name)}</strong><small>Explore this product ↗</small></span></Link>}
    </div></section>
    <div className="shop-above-fold-trust" aria-label="Studio craftsmanship and review highlights">
      <div className="container shop-above-fold-trust-inner">
        <Link to="/reviews" className="shop-trust-pill shop-trust-pill-reviews">
          <strong>★★★★★ {reviewSummary.rating} Rated Studio</strong>
          <span>{reviewSummary.totalCount} Google &amp; Etsy reviews →</span>
        </Link>
        <div className="shop-trust-pill">
          <strong>Finished Physical Pieces</strong>
          <span>Crafted to order in Edmonton (2–3 days)</span>
        </div>
        <div className="shop-trust-pill">
          <strong>{mode === "pickup" ? "Free Edmonton Pickup" : "FREE Tracked CA Shipping"}</strong>
          <span>{mode === "pickup" ? "$0 shipping · private pickup" : "Included on every provincial order · Free pickup"}</span>
        </div>
        <Link to="/shipping-returns" className="shop-trust-pill">
          <strong>Secure Shopify Checkout</strong>
          <span>30-day standard returns →</span>
        </Link>
      </div>
    </div>
    <section className="section shop-featured-section" id="featured"><div className="container"><div className="section-heading"><div><p className="eyebrow">FEATURED RIGHT NOW</p><h2>{feature.featuredTitle}</h2></div><Link className="text-link" to="/shop/all">See all products →</Link></div><ProductGrid listed={featured} listId="shop_featured" /></div></section>
    {sale && <section className="container shop-sale-feature shop-sale-feature-compact" aria-label="Current shop sale"><div><p className="eyebrow">{sale.percentage}% OFF · LIMITED TIME</p><h2>{sale.title}</h2><Link className="button" to={merchandising.activeSeason === "christmas" && sale.collectionId === "christmas" ? "/shop/christmas-special/" : "/shop/sale"}>{merchandising.activeSeason === "christmas" && sale.collectionId === "christmas" ? `Shop ${sale.percentage}% off Christmas ↗` : "Explore sale products ↗"}</Link></div></section>}
    <section className="section shop-collections-section" id="collections"><div className="container"><div className="section-heading"><div><p className="eyebrow">SHOP BY DEPARTMENT</p><h2>Personalized gifts, Valentine’s finds, planters &amp; more.</h2></div><p>Explore photo lamps, custom frames, birthday &amp; Valentine’s Day gifts, cute planters, pet gifts, wine holders, and desk docks.</p></div><CollectionTiles ids={[...merchandising.departments, ...collections.filter(c=>c.kind==="department"&&!merchandising.departments.includes(c.id)&&!originalCategoryIds.includes(c.id)&&(!["everyday","valentine"].includes(merchandising.activeSeason)||c.id!=="seasonal")).map(c=>c.id)]} /><div className="shop-collection-shortcuts"><Link to="/shop/roses-hearts-gifts">Valentine’s &amp; Roses ↗</Link><Link to="/shop/photo-frames">Personalized photo holders ↗</Link><Link to="/shop/gifts-under-25">Gifts $25 &amp; under ↗</Link><Link to="/shop/all">Browse all {visibleEvergreenCount} products ↗</Link><Link to="/shop/hidden-stash-decor">Outdoor ASA key holders ↗</Link><Link to="/shop/wine-holders">Wine holders &amp; bar ↗</Link><Link to="/shop/console-stands">PS5 console stands ↗</Link><Link to="/shop/upcoming">Upcoming 2027 preview ↗</Link></div></div></section>
    {merchandising.showBudgetGifts && budget.length > 0 && <section className="section shop-under-section"><div className="container"><div className="section-heading"><div><p className="eyebrow">LITTLE GIFTS / $25 & UNDER</p><h2>Small gifts. Easy choices.</h2></div><Link className="text-link" to="/shop/gifts-under-25">Explore gifts $25 & under →</Link></div><ProductGrid listed={budget} listId="shop_budget_gifts" /></div></section>}
    <UpcomingTeaserStrip />
    {adminRows.filter(row=>row.enabled&&(!row.startAt||Date.now()>=Date.parse(row.startAt))&&(!row.endAt||Date.now()<Date.parse(row.endAt))).map(row=><section className="section" key={row.id}><div className="container"><div className="section-heading"><div><h2>{row.title}</h2><p>{row.description}</p></div></div>{row.kind!=="information"&&<ProductGrid listed={row.productIds.map(id => catalogProduct(id, products)).filter((p):p is Product=>Boolean(p))} listId={`admin_row_${row.id}`}/>}</div></section>)}
    {merchandising.showStudioProof && <StudioProof />}
    <section className="shop-how section"><div className="container detail-columns"><div><p className="eyebrow">FROM YOUR CART TO YOUR DOOR</p><h2>Simple from the first click.</h2><p>Choose your product and options, add to cart, then pay securely through Shopify. Your order goes directly to the studio.</p><Link className="text-link" to="/shipping-returns">Shipping & returns →</Link></div><div><h3>{mode === "pickup" ? "Pickup to suit your schedule." : "FREE tracked Canadian shipping."}</h3><p>{mode === "pickup" ? "Collect free in South Edmonton by appointment. We email the private address after ordering." : "Every ready-to-ship order includes FREE tracked shipping across Canadian provinces ($19.99 YT/NT/NU). Local South Edmonton pickup is free in your cart (+10% off your next order)."}</p><p>{content.productionTime.replace(/ready to ship/gi, mode === "pickup" ? "ready for pickup" : "ready to ship")}.</p><Link className="text-link" to="/contact?service=3d-printing&mode=personal">Need a custom colour or size? Ask us →</Link></div></div></section>
  </>;
}

export function ShopSale() {
  const { sale } = useShopifyCatalog();
  const { products } = useLiveCatalog();
  const merchandising = useShopMerchandising();
  if (!sale) return <><ShopNav/><section className="section"><div className="container note-panel"><h1>No sale is active right now.</h1><p>Explore the full collection and check back for new promotions.</p><Link className="button" to="/shop">Shop all products ↗</Link></div></section></>;
  const featured = groupListings(sale.productIds.map((id) => catalogProduct(id, products)).filter((product): product is Product => Boolean(product)), products);
  return <>
    <ShopNav showFulfillment={false}/>
    <section className="shop-sale-hero"><div className="container"><p className="eyebrow">CUSTOM BUILD STUDIO / LIMITED PROMOTION</p><div className="shop-sale-hero-percent">{sale.percentage}% OFF</div><h1>{sale.title}</h1><p>Explore selected pieces at sale prices. Every item is a finished physical product made in Edmonton.</p>{sale.endAt && <p className="shop-sale-deadline">Ends {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(sale.endAt))}</p>}<a className="button" href="#sale-products">Shop the sale ↘</a>{merchandising.activeSeason === "christmas" && sale.collectionId === "christmas" && <Link className="button button-dark shop-sale-showcase-btn" to="/shop/christmas-special/">Explore 3D Christmas Showcase ↗</Link>}</div></section>
    <FulfillmentSelector/><ShopNotice/>
    <section className="section" id="sale-products"><div className="container"><div className="section-heading"><div><p className="eyebrow">ON SALE NOW</p><h2>{featured.length} {featured.length === 1 ? "product" : "products"} to explore.</h2></div><p>The price shown includes shipping. Sale prices carry through to secure Shopify checkout.</p></div><div className="shop-grid">{featured.map((product) => <ShopProductCard key={product.id} product={product}/>)}</div></div></section>
    <section className="container"><ShopBenefits/></section>
  </>;
}

export function HalloweenSpecial() {
  const merchandising = useShopMerchandising();
  const { products, collections } = useLiveCatalog();
  if (merchandising.activeSeason !== "halloween" && merchandising.hideOffSeasonProducts) {
    return <Navigate to={merchandising.activeSeason === "christmas" ? "/shop/christmas-special" : "/shop"} replace />;
  }
  const { mode } = useFulfillment();
  const halloweenSpecialIds = collections.find((collection) => collection.id === "halloween")?.products || [];
  const featured = halloweenSpecialIds.map((id) => catalogProduct(id, products)!).filter(Boolean);
  const masks = ["pumpkin-head-halloween-mask", "carved-in-fear-halloween-mask"]
    .map((id) => catalogProduct(id, products)!).filter(Boolean);
  const otherPieces = featured.filter((product) => !masks.some((mask) => mask.id === product.id));
  return (
    <div className="halloween-special">
      <ShopNav showFulfillment={false} />
      <section className="halloween-special-hero">
        <div className="halloween-fog halloween-fog-one" aria-hidden="true" />
        <div className="halloween-fog halloween-fog-two" aria-hidden="true" />
        <span className="halloween-ember halloween-ember-one" aria-hidden="true" />
        <span className="halloween-ember halloween-ember-two" aria-hidden="true" />
        <div className="container halloween-special-hero-content">
          <nav className="halloween-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/shop">Gifts &amp; Décor</Link>
            <span aria-hidden="true">/</span>
            <span>Halloween Special</span>
          </nav>
          <p className="eyebrow">LIMITED SEASON / Made in Edmonton</p>
          <h1>Dark details.<br /><span>Built to haunt.</span></h1>
          <p className="lead">
            Explore the complete seasonal collection: sculptural ghosts,
            pumpkin lights, wearable masks, skeleton characters, dishes and graveyard details.
          </p>
          <div className="button-row">
            <a className="button halloween-button" href="#halloween-masks">
              Explore the masks ↘
            </a>
            <Link className="button button-dark" to="/shop/halloween">
              Shop all Halloween ↗
            </Link>
          </div>
          <ul className="halloween-special-facts" aria-label="Collection details">
            <li><strong>{featured.length}</strong><span>Halloween pieces</span></li>
            <li><strong>{mode === "pickup" ? "Local" : "Free"}</strong><span>{mode === "pickup" ? "Edmonton pickup" : "tracked Canadian shipping"}</span></li>
            <li><strong>Edmonton</strong><span>printed locally</span></li>
          </ul>
        </div>
      </section>
      <FulfillmentSelector />
      <ShopNotice />
      <section className="section halloween-special-products halloween-mask-section" id="halloween-masks" aria-labelledby="halloween-mask-heading">
        <div className="container">
          <div className="section-heading halloween-special-heading">
            <div>
              <p className="eyebrow">FINISHED & WEARABLE</p>
              <h2 id="halloween-mask-heading">Two masks. Two ways to haunt.</h2>
            </div>
            <p>Pick your style, then choose a size. See the full gallery and video on each product page.</p>
          </div>
          <div className="shop-grid halloween-special-grid">
            {masks.map((product, index) => (
              <div className="halloween-product-reveal" style={{ "--halloween-delay": `${index * 90}ms` } as React.CSSProperties} key={product.id}>
                <ShopProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section halloween-special-products" id="halloween-special-products">
        <div className="container">
          <div className="section-heading halloween-special-heading">
            <div>
              <p className="eyebrow">THE HALLOWEEN SPECIAL</p>
              <h2>More Halloween character.</h2>
            </div>
            <p>Explore the rest of the seasonal collection, made locally in Edmonton.</p>
          </div>
          <div className="shop-grid halloween-special-grid">
            {otherPieces.map((product, index) => (
              <div
                className="halloween-product-reveal"
                style={{ "--halloween-delay": `${index * 90}ms` } as React.CSSProperties}
                key={product.id}
              >
                <ShopProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section halloween-special-process">
        <div className="container detail-columns">
          <div>
            <p className="eyebrow">SEASONAL / STRUCTURAL / LOCAL</p>
            <h2>Halloween character, made with precision.</h2>
          </div>
          <div>
            <p>
              Each piece is printed to order by Custom Build Studio in Edmonton.
              Product pages show the finished dimensions, included items, full
              image galleries and video where available.
            </p>
            <Link className="text-link" to="/shop/halloween">
              Browse the full Halloween collection →
            </Link>
          </div>
        </div>
      </section>
      <section className="container"><ShopBenefits /></section>
    </div>
  );
}

export function ShopCollection({ id }: { id: string }) {
  const merchandising = useShopMerchandising();
  const { products, collections } = useLiveCatalog();
  if ((id === "halloween" || id === "masks-costumes") && merchandising.activeSeason !== "halloween" && merchandising.hideOffSeasonProducts) {
    return <Navigate to={merchandising.activeSeason === "christmas" ? "/shop/christmas-special" : "/shop"} replace />;
  }
  if ((id === "christmas" || (id === "seasonal" && ["everyday", "valentine"].includes(merchandising.activeSeason))) && merchandising.activeSeason !== "christmas" && merchandising.hideOffSeasonProducts) {
    return <Navigate to="/shop" replace />;
  }
  const departmentCollections = collections.filter((collection) => collection.kind === "department" && (merchandising.hideOffSeasonProducts !== true || !["everyday", "valentine"].includes(merchandising.activeSeason) || collection.id !== "seasonal"));
  const evergreenProducts = products.filter((product) => !("variantOf" in product) && !("listingGroup" in product) && !product.purchaseOnly);
  const collection = id === "all" ? {
    id: "all",
    name: "Shop All Products",
    shortName: "Shop all",
    eyebrow: "THE COMPLETE COLLECTION",
    heading: "Find your next favourite.",
    description: "Explore every finished product made by Custom Build Studio — personalized photo gifts, birthday surprises, Valentine’s Day keepsakes, planters, pet gifts, and home décor.",
    seoDescription: "Browse all finished Custom Build Studio products made in Edmonton: personalized photo lamps, birthday gifts, Valentine’s Day keepsakes, planters, pet gifts, and home décor.",
    coverProduct: "lithophane-table-lamp",
    products: evergreenProducts.filter(p => isProductVisibleInSeason(p.id, merchandising)).map((product) => product.id),
    kind: "curated",
  } : collections.find((item) => item.id === id);
  const { priceFor, nameFor } = useShopifyCatalog();
  const { mode } = useFulfillment();
  const [params, setParams] = useSearchParams();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  const query = hydrated ? (params.get("q") || "").slice(0, 80) : "";
  const sort = hydrated && ["price-low", "price-high"].includes(params.get("sort") || "") ? params.get("sort")! : "featured";
  const department = hydrated ? (params.get("category") || "") : "";
  const priceLimit = hydrated && ["2500", "5000", "10000"].includes(params.get("max") || "") ? Number(params.get("max")) : Infinity;
  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  const listed = !collection
    ? []
    : id === "gifts-under-25"
      ? products.filter(p => !isVariant(p) && !p.purchaseOnly && isProductVisibleInSeason(p.id, merchandising) && lowestProductPrice(p, priceFor) <= 2500)
      : id === "all" && query.trim()
        ? products.filter(p => !isVariant(p) && !p.purchaseOnly && p.launchReady !== false && isProductVisibleInSeason(p.id, merchandising))
        : groupListings(collection.products.map(productId => catalogProduct(productId, products)!).filter(Boolean).filter(p => isProductVisibleInSeason(p.id, merchandising)), products);
  const category = collections.find(item => item.id === department && item.kind === "department");
  const filtered = listed.filter(product => matchesProductSearch(product, query, nameFor(product.id, product.name), collections) &&
    (id !== "all" || !category || category.products.includes(product.id) || ("listingGroup" in product && product.listingGroup && category.products.includes(product.listingGroup))) && lowestProductPrice(product, priceFor) <= priceLimit);
  const hasSearchQuery = Boolean(query.trim());
  const sorted = [...filtered].sort((a, b) =>
    sort === "price-low" ? lowestProductPrice(a, priceFor) - lowestProductPrice(b, priceFor) :
    sort === "price-high" ? lowestProductPrice(b, priceFor) - lowestProductPrice(a, priceFor) :
    hasSearchQuery ? scoreProductSearch(b, query, nameFor(b.id, b.name), collections) - scoreProductSearch(a, query, nameFor(a.id, a.name), collections) : 0,
  );
  useEffect(() => {
    if (!query.trim()) return;
    const timer = setTimeout(() => trackShopInteraction("search", { search_term: analyticsSearchTerm(query), result_count: sorted.length, fulfillment_method: mode }), 700);
    return () => clearTimeout(timer);
  }, [query, sorted.length, mode]);
  if (!collection) return <NotFound />;
  const cover = (isProductVisibleInSeason(collection.coverProduct, merchandising) && catalogProduct(collection.coverProduct, products)) || listed[0] || catalogProduct(collection.coverProduct, products)!;
  return (
    <>
      <ShopNav showFulfillment={false} />
      <nav className="container shop-breadcrumbs" aria-label="Breadcrumb">
        <Link to="/shop">Shop</Link><span aria-hidden="true">/</span><span>{collection.name}</span>
      </nav>
      <section className={`shop-collection-hero shop-category-hero${id === "headphone-stands" ? " shop-headphone-hero" : ""}`}>
        <div className="container shop-hero-grid">
          <div>
            <p className="eyebrow">{collection.eyebrow}</p>
              <h1>{id === "headphone-stands" ? "Headphone stands. A better desk." : collection.heading}</h1>
            <p className="lead">{collection.description}</p>

            <a className="button" href="#products">View {listed.length} {listed.length === 1 ? "product" : "products"} ↘</a>
          </div>
          <div className="shop-collection-hero-image">{cover && <CollectionCover collectionId={id} product={cover} large/>}</div>
        </div>
      </section>
      {(subcollections[id]?.length || id === "personalized-gifts") && <section className="container shop-subcollections" aria-label="Explore this collection"><CollectionTiles ids={subcollections[id] || []} compact />{id === "personalized-gifts" && <Link className="shop-personal-lamp-link" to="/shop/lithophane-table-lamp"><ProductImage product={catalogProduct("lithophane-table-lamp", products)!} /><span><strong>Personalized Photo Lamps</strong><small>Your photo, softly illuminated →</small></span></Link>}</section>}
      {id === "valentines-gifts" && (
        <section className="container" aria-label="Interactive Valentine's Day 2027 3D Showcase">
          <div className="val-collection-showcase-banner">
            <div>
              <strong>🧊 Interactive Valentine&apos;s Day 2027 Studio Experience</strong>
              <span>Spin 6 flagship pieces in real WebGL2 3D, preview your own photos live inside our frames, and build an $80+ Free-Shipping Gift Box.</span>
            </div>
            <Link to="/shop/valentine-special/">Open Interactive 3D Showcase &amp; Gift Matcher ↗</Link>
          </div>
        </section>
      )}
      <FulfillmentSelector />
      <ShopNotice/>
      <section className="section" id="products">
        <div className="container">
          <div className="shop-collection-toolbar"><div><h2>{collection.name}</h2></div></div>
          <div className="shop-discovery-filters" aria-label="Filter products">
            <label className="shop-filter-query">Search this collection<input type="search" maxLength={80} value={query} placeholder="Product name or idea" onChange={event => updateFilter("q", event.target.value)} /></label>
            {id === "all" && <label>Category<select value={category?.id || ""} onChange={event => updateFilter("category", event.target.value)}><option value="">All categories</option>{departmentCollections.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>}
            <label>Budget<select value={Number.isFinite(priceLimit) ? String(priceLimit) : ""} onChange={event => updateFilter("max", event.target.value)}><option value="">All prices</option><option value="2500">$25 & under</option><option value="5000">$50 & under</option><option value="10000">$100 & under</option></select></label>
            <label>Sort products<select value={sort} onChange={event => updateFilter("sort", event.target.value === "featured" ? "" : event.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
          </div>
          <div className="shop-results"><p role="status" aria-live="polite">{sorted.length} {sorted.length === 1 ? "product" : "products"}{query.trim() ? ` matching “${query.trim()}”` : ""} · {mode === "pickup" ? "Pickup" : "Delivered"} prices</p>{(query || category || Number.isFinite(priceLimit) || sort !== "featured") && <button className="text-link" type="button" onClick={() => { const next = new URLSearchParams(params); ["q", "category", "max", "sort"].forEach(key => next.delete(key)); setParams(next, { replace: true, preventScrollReset: true }); }}>Clear filters ×</button>}</div>
          {sorted.length ? <ProductGrid listed={sorted} listId={`collection_${id}`} /> : (
            <div className="shop-empty-results">
              <h3>No products match yet.</h3>
              <p>Try a popular search below, clear your filters, or ask us to custom print what you need:</p>
              <div className="design-direct-links-grid" style={{ justifyContent: "center", margin: "1rem 0" }}>
                {["Spare key hider", "Self-watering planter", "Photo lamp", "Photo holders", "Can holders", "Wine holder", "Cat gifts", "PS5 stand"].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="design-direct-link-chip"
                    onClick={() => updateFilter("q", suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
              <Link className="text-link" to="/contact">Ask the studio for a custom print →</Link>
            </div>
          )}
        </div>
      </section>
      <section className="section shop-related-collections">
        <div className="container">
          <div className="section-heading"><div><p className="eyebrow">KEEP EXPLORING</p><h2>Another kind of curious.</h2></div></div>
          <div className="shop-related-links">
            {departmentCollections.filter((item) => item.id !== collection.id).slice(0, 4).map((item) => (
              <Link key={item.id} to={`/shop/${item.id}/`}>{item.name}<span>↗</span></Link>
            ))}
          </div>
        </div>
      </section>
      <section className="container"><ShopBenefits/></section>
      {id === "headphone-stands" && <section className="section"><div className="container faq-layout">
        <div><p className="eyebrow">FIND YOUR DESK COMPANION</p><h2>Choosing your headphone stand.</h2><Link className="text-link" to="/contact/">Ask us about fit or colour ↗</Link></div>
        <div className="faq-list">{headphoneSearch.faqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div>
      </div></section>}
      {id === "christmas" && <section className="section"><div className="container faq-layout">
        <div>
          <p className="eyebrow">EDMONTON STUDIO · HOLIDAY GIFT GUIDE</p>
          <h2>Christmas gifts made in Edmonton, shipped across Canada.</h2>
          <p className="small" style={{ marginTop: "0.75rem" }}>
            Explore our full interactive holiday showcase or jump straight to any individual ornament, tree topper, or illuminated lamp below.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "0.75rem" }}>
            {merchandising.activeSeason === "christmas" && <Link className="text-link" to="/shop/christmas-special/">Explore Christmas Special Showcase ↗</Link>}
            <Link className="text-link" to="/shipping-returns/">Shipping &amp; 30-day returns ↗</Link>
          </div>
        </div>
        <div className="faq-list">{christmasFaqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div>
      </div></section>}
      {id === "valentines-gifts" && <section className="section"><div className="container faq-layout">
        <div>
          <p className="eyebrow">EDMONTON STUDIO · VALENTINE&apos;S DAY 2027 GUIDE</p>
          <h2>Handcrafted Valentine gifts with printed photos fitted in Edmonton.</h2>
          <p className="small" style={{ marginTop: "0.75rem" }}>
            Try our live 3D CAD viewer, test your own photo inside our frames, or use the 15-second Gift Matcher concierge.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "0.75rem" }}>
            <Link className="text-link" to="/shop/valentine-special/">Open Interactive Valentine 2027 Special ↗</Link>
            <Link className="text-link" to="/shipping-returns/">Shipping &amp; 30-day returns ↗</Link>
          </div>
        </div>
        <div className="faq-list">{valentineFaqs.map(([question, answer]) => <details key={question}><summary>{question}<span aria-hidden="true">+</span></summary><p>{answer}</p></details>)}</div>
      </div></section>}
      <section className="section shop-collection-copy">
        <div className="container detail-columns">
          <div><p className="eyebrow">LOCALLY MADE</p><h2>{collection.name} in Edmonton</h2></div>
          <p>{collection.seoDescription} Every listing is for a finished physical product. Product pages show what is included, available options and the details to check before ordering.</p>
        </div>
      </section>
    </>
  );
}
export function ShopProduct({ previewCatalog, previewId }: { previewCatalog?: Product[]; previewId?: string } = {}) {
  const { products: liveProducts, collections: liveCollections, archived } = useLiveCatalog();
  const activeCatalog = previewCatalog || liveProducts;
  const catalogProduct = (id: string) => activeCatalog.find(product => product.id === id);
  const evergreenProducts = activeCatalog.filter((product) => !("variantOf" in product) && !("listingGroup" in product));
  const { mode } = useFulfillment();
  const { priceFor, nameFor, compareAtFor, sale } = useShopifyCatalog();
  const content = useSiteContent();
  const merchandising = useShopMerchandising();
  const { id: routeId } = useParams();
  const id = previewId || routeId;
  const [searchParams, setSearchParams] = useSearchParams();
  const product = activeCatalog.find((p) => p.id === id);
  const parentPack = product && "listingGroup" in product && product.listingGroup ? catalogProduct(product.listingGroup) : null;
  const useParentPhotoPack = Boolean(parentPack?.bundleOffers?.length && "personalization" in parentPack);
  const useParentPack = Boolean(parentPack?.bundleOffers?.length && (parentPack?.mixPackConfig?.allowSingle === false || parentPack?.id === "can-holder-designs-ii"));
  const galleryProduct = (useParentPhotoPack || useParentPack) && parentPack ? parentPack : product;
  const isChildPackPage = Boolean(product && galleryProduct && galleryProduct.id !== product.id);
  const defaultChildOptionId = isChildPackPage && product && galleryProduct && "groupedDesigns" in galleryProduct
    ? (galleryProduct.groupedDesigns?.find(design => design.id === product.id || design.optionIds.includes(product.id))?.optionIds[0] || product.id)
    : "";
  const galleryVariants = galleryProduct ? variantsFor(galleryProduct) : [];
  const [index, setIndex] = useState(0);
  const [pdpStageMode, setPdpStageMode] = useState<"photos" | "3d">("photos");
  const [pdp3dSwatch, setPdp3dSwatch] = useState<StudioSwatch | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [showAllDesigns, setShowAllDesigns] = useState(true);
  const pendingImageIndexRef = useRef<number | null>(null);
  const lastProductIdRef = useRef<string | undefined>(id);
  const [productReviews, setProductReviews] = useState<PublicReview[]>([]);
  const [productAggregate, setProductAggregate] = useState<ReviewAggregate>({ count: 0, average: 0, formatted: "" });
  const [liveSummary, setLiveSummary] = useState<LiveReviewSummary>(FALLBACK_SUMMARY);
  useEffect(() => {
    if (!product?.id) return;
    const controller = new AbortController();
    void fetchPublicReviews(product.id, controller.signal).then((data) => {
      if (!data || controller.signal.aborted) return;
      setProductReviews(data.reviews || []);
      setProductAggregate(data.aggregate || { count: 0, average: 0, formatted: "" });
      if (data.summary) setLiveSummary(data.summary);
    });
    return () => controller.abort();
  }, [product?.id]);
  useEffect(() => {
    const productChanged = lastProductIdRef.current !== id;
    lastProductIdRef.current = id;
    if (productChanged) {
      pendingImageIndexRef.current = null;
      setPdpStageMode("photos");
      setPdp3dSwatch(null);
    }
    const requested = searchParams.get("variant") || "";
    if (requested === "all") {
      setSelectedVariantId("");
      setShowAllDesigns(true);
      setIndex(0);
      return;
    }
    const matchedVariant = galleryProduct ? variantsFor(galleryProduct).find(v => v.id === requested) : undefined;
    const matchedGrouped = galleryProduct && "groupedDesigns" in galleryProduct
      ? galleryProduct.groupedDesigns?.find(design => design.id === requested || design.optionIds.includes(requested))
      : undefined;
    const valid = Boolean(matchedVariant || matchedGrouped);
    if (valid) {
      setSelectedVariantId(matchedVariant?.id || matchedGrouped?.optionIds[0] || requested);
      setShowAllDesigns(false);
    } else if (isChildPackPage && defaultChildOptionId) {
      setSelectedVariantId(defaultChildOptionId);
      setShowAllDesigns(false);
    } else {
      setSelectedVariantId("");
      setShowAllDesigns(true);
    }
    if (pendingImageIndexRef.current !== null) {
      setIndex(pendingImageIndexRef.current);
      pendingImageIndexRef.current = null;
      return;
    }
    if (valid && galleryProduct && matchedVariant) {
      const nextGallery = productGallery(galleryProduct, matchedVariant.id, activeCatalog);
      const mapPhotoIndex = (photoIdx: number) =>
        nextGallery.images.length > 0 && photoIdx === 0 ? 0 : nextGallery.videos.length + photoIdx;
      if (typeof matchedVariant.imageIndex === "number") {
        setIndex(mapPhotoIndex(matchedVariant.imageIndex));
        return;
      }
      const photo = galleryProduct.images.findIndex(image => "design" in image && image.design === matchedVariant.label);
      if (photo >= 0) {
        setIndex(mapPhotoIndex(photo));
        return;
      }
    }
    setIndex(0);
  }, [id, searchParams, galleryProduct?.id, isChildPackPage, defaultChildOptionId]);
  if (!product || archived.includes(product.id)) return <><ShopNav/><section className="section container"><h1>This item is unavailable.</h1><Link className="button" to="/shop">Browse the shop</Link></section></>;
  if (!previewCatalog && (!isProductVisibleInSeason(product.id, merchandising) || ("listingGroup" in product && product.listingGroup && !isProductVisibleInSeason(product.listingGroup, merchandising)))) return <Navigate to="/shop" replace />;
  if(product.purchaseOnly){const root=product.listingGroup || catalogProduct(product.variantOf || "")?.listingGroup;return <><ShopNav/><section className="section container"><h1>Choose the animals for your pack</h1><Link className="button" to={`/shop/${root || ""}`}>Build your pack →</Link></section></>;}
  if (product.id === "lithophane-table-lamp") return <div className="lithophane-dark-shell"><ShopNav showFulfillment={false} /><LithophaneProduct /></div>;
  const variants = galleryVariants;
  const activePreviewId = showAllDesigns ? "" : (selectedVariantId || (isChildPackPage ? defaultChildOptionId : ""));
  const selectedVariant = catalogProduct(activePreviewId || variants[0]?.id || product.id) || product;
  const mediaProduct = galleryProduct && "groupedDesigns" in galleryProduct ? catalogProduct(galleryProduct.groupedDesigns?.find(design => design.optionIds.includes(selectedVariant.id))?.id || "") || selectedVariant : product;
  const gallery = productGallery(galleryProduct || product, activePreviewId, activeCatalog);
  const images = gallery.images;
  const videos = gallery.videos;
  const leadWithPhoto = images.length > 0;
  const galleryItems = [
    ...(leadWithPhoto ? [{ kind: "photo" as const, photoIndex: 0, item: images[0] }] : []),
    ...videos.map((v, vi) => ({ kind: "video" as const, videoIndex: vi, item: v })),
    ...(leadWithPhoto ? images.slice(1) : images).map((img, ii) => ({ kind: "photo" as const, photoIndex: leadWithPhoto ? ii + 1 : ii, item: img })),
  ];
  const activeItem = galleryItems[index] || galleryItems[0];
  const showingVideo = activeItem?.kind === "video";
  const activeVideo = showingVideo ? activeItem.item : undefined;
  const isHalloweenMask = product.id === "pumpkin-head-halloween-mask" || product.id === "carved-in-fear-halloween-mask";
  const isPumpkinHeadMask = product.id === "pumpkin-head-halloween-mask";
  const maskSizeEmail = isHalloweenMask
    ? `mailto:custombuildstudio@gmail.com?subject=${encodeURIComponent(`Custom ear-to-ear size for ${product.name}`)}&body=${encodeURIComponent(`Hi Custom Build Studio,\n\nI would like a custom ear-to-ear size for the ${product.name}. My measurement is: ___ mm.\n\nPlease let me know the price and fit details before I order.\n`)}`
    : "";
  const productionMessage = content.productionTime.replace(/ready to ship/gi, mode === "pickup" ? "ready for pickup" : "ready to ship");
  const deliveryEstimate = shippingEstimate;
  const previewOnly = "launchReady" in product && product.launchReady === false;
  const activeImage = activeItem?.kind === "photo" ? activeItem.item : undefined;
  const selectedImage = activeImage?.image;
  const selectedDesign =
    (activeItem?.kind === "video" ? activeItem.item.label : activeImage?.label) || (selectedImage && "design" in selectedImage && typeof selectedImage.design === "string"
      ? selectedImage.design
      : undefined);
  const chooseVariant = (variantId: string) => {
    trackShopInteraction("select_variant", { item_id: variantId });
    const targetProduct = galleryProduct || product;
    const matchedGrouped = "groupedDesigns" in targetProduct
      ? targetProduct.groupedDesigns?.find(design => design.id === variantId || design.optionIds.includes(variantId))
      : undefined;
    const resolvedId = matchedGrouped && !variants.some(v => v.id === variantId)
      ? (matchedGrouped.optionIds[0] || variantId)
      : variantId;
    setPdpStageMode("photos");
    setSelectedVariantId(resolvedId);
    setShowAllDesigns(false);
    setSearchParams({ variant: resolvedId, ...(previewCatalog ? { analytics_test: "1" } : {}) }, { replace: true, preventScrollReset: true });
    const matched = variants.find((variant) => variant.id === resolvedId);
    const mapPhotoIndex = (photoIdx: number) => (leadWithPhoto && photoIdx === 0 ? 0 : videos.length + photoIdx);
    if (!("groupedDesigns" in targetProduct) && matched && typeof matched.imageIndex === "number") {
      setIndex(mapPhotoIndex(matched.imageIndex));
      return;
    }
    const label = matched?.label;
    const imageIndex = targetProduct.images.findIndex(
      (image) => "design" in image && image.design === label,
    );
    if (!("groupedDesigns" in targetProduct) && imageIndex >= 0) setIndex(mapPhotoIndex(imageIndex));
    else if (!targetProduct.colorOptions?.length) setIndex(0);
  };
  const isChristmasProduct = PURE_CHRISTMAS_PRODUCT_IDS.includes(product.id) || product.category === "Christmas décor" || Boolean(product.listingGroup && PURE_CHRISTMAS_PRODUCT_IDS.includes(product.listingGroup));
  const hasValentine3D = VALENTINE_3D_MODEL_IDS.has(product.id);
  const isValentineProduct = hasValentine3D || liveCollections.some(c => c.id === "valentines-gifts" && c.products.includes(product.listingGroup || product.id));
  const selectColorAndPreview = (imgIdx: number | undefined, hex?: string) => {
    if (hex) {
      const normHex = hex.trim().toLowerCase();
      const matchedSw = VALENTINE_STUDIO_SWATCHES.find(sw => sw.hex.toLowerCase() === normHex)
        || (normHex === "#232425" ? VALENTINE_STUDIO_SWATCHES.find(sw => sw.id === "black") || null : null);
      if (matchedSw) setPdp3dSwatch(matchedSw);
    }
    if (typeof imgIdx === "number") {
      const exactGalleryIdx = galleryItems.findIndex(entry => entry.kind === "photo" && entry.photoIndex === imgIdx);
      const target = exactGalleryIdx >= 0
        ? exactGalleryIdx
        : (imgIdx === 0 ? 0 : Math.min(galleryItems.length - 1, Math.max(0, videos.length + imgIdx)));
      pendingImageIndexRef.current = target;
      setPdpStageMode("photos");
      setIndex(target);
    }
  };
  return (
    <>
      {previewCatalog && <div className="container" style={{paddingTop: 20}}><Link className="text-link" to="/preview/christmas?analytics_test=1">← Back to Christmas Special preview</Link></div>}
      <ShopNav showFulfillment={false} />
      {previewOnly ? <p className="shop-notice container">Design preview · proposed CAD item prices · ordering not open</p> : productShippingFee(product.id) ? <p className="shop-notice container">CAD prices · {mode === "pickup" ? "Edmonton pickup · no shipping fee" : `${money(productShippingFee(product.id))} tracked Canadian shipping once per order`}</p> : null}
      <section className="section shop-detail-section">
        <div className="container">
          <div className="shop-pdp-topbar">
            <nav className="breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link> <span aria-hidden="true">/</span> <Link to="/shop/">Shop</Link> <span aria-hidden="true">/</span> {product.category === "Planters & pots" && <><Link to="/shop/planters/">Planters &amp; Pots</Link> <span aria-hidden="true">/</span> </>}{isChristmasProduct && merchandising.activeSeason === "christmas" && <><Link to="/shop/christmas-special/">Christmas Special</Link> <span aria-hidden="true">/</span> <Link to="/shop/christmas/">Christmas</Link> <span aria-hidden="true">/</span> </>}{isValentineProduct && merchandising.activeSeason === "valentine" && <><Link to="/shop/valentine-special/">Valentine Special</Link> <span aria-hidden="true">/</span> </>}{"personalization" in product && <><Link to="/shop/personalized-gifts/">Lamps &amp; Personalized Gifts</Link> <span aria-hidden="true">/</span> <Link to="/shop/photo-frames/">Photo Holders</Link> <span aria-hidden="true">/</span> </>}{product.category === "PS5 console stands" && <><Link to="/shop/console-stands/">PS5 Console Stands</Link> <span aria-hidden="true">/</span> </>}{product.category === "Headphone stands" && <><Link to="/shop/headphone-stands/">Headphone Stands</Link> <span aria-hidden="true">/</span> </>}<span>{nameFor(product.id, product.name)}</span></nav>
            {isChristmasProduct && merchandising.activeSeason === "christmas" && !previewCatalog && <Link className="shop-back-xmas-pill" to="/shop/christmas-special/">🎄 Explore All Christmas 3D Showcase ↗</Link>}
            {isValentineProduct && merchandising.activeSeason === "valentine" && !previewCatalog && <Link className="shop-back-xmas-pill" to="/shop/valentine-special/">💕 Explore Valentine 3D Showcase &amp; Gift Matcher ↗</Link>}
          </div>
          <div className="shop-detail">
            <div>
              {hasValentine3D && (
                <div className="shop-pdp-3d-toggle" role="tablist" aria-label="Switch product photos or interactive 3D CAD viewer">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={pdpStageMode === "photos"}
                    className={pdpStageMode === "photos" ? "is-active" : ""}
                    onClick={() => setPdpStageMode("photos")}
                  >
                    📷 Studio Photos ({galleryItems.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={pdpStageMode === "3d"}
                    className={pdpStageMode === "3d" ? "is-active" : ""}
                    onClick={() => setPdpStageMode("3d")}
                  >
                    🧊 Interactive 3D Studio
                  </button>
                </div>
              )}
              {hasValentine3D && pdpStageMode === "3d" ? (
                <Valentine3DViewer
                  compact
                  modelId={product.id}
                  productName={product.name}
                  poster={selectedVariant.images[0]?.src || product.images[0]?.src}
                  activeSwatch={pdp3dSwatch}
                  onSwatchSelect={setPdp3dSwatch}
                />
              ) : (
                <MediaStage media={galleryItems.map(entry => entry.kind === "video" ? {src:entry.item.src,alt:(entry.item.label ? entry.item.label + " " : "")+"product video",video:true,poster:entry.item.owner.images[0]?.src} : {src:entry.item.image.src,alt:entry.item.image.alt})} index={index} onChange={setIndex}/>
              )}
              {!hasValentine3D && <Managed3DViewer onlyUploaded modelId={selectedVariantId || product.id} productName={selectedVariant.name} poster={selectedVariant.images[0]?.src}/>}
              {gallery.designCount > 0 && <div className="shop-gallery-scope">
                <span>{gallery.overview ? `Explore all ${gallery.designCount} designs` : "Selected design photos"}</span>
                {gallery.overview ? <span className="small">Browse photos · choose below ↓</span> : <button type="button" className="text-link" onClick={() => { setIndex(0); setShowAllDesigns(true); setSelectedVariantId(""); const nextParams = new URLSearchParams(searchParams); if (isChildPackPage) nextParams.set("variant", "all"); else nextParams.delete("variant"); setSearchParams(nextParams, { replace: true, preventScrollReset: true }); }}>Show all designs</button>}
              </div>}
              {selectedDesign && (
                <p className="shop-design-indicator" role="status">
                  Viewing <strong>{selectedDesign}</strong>
                </p>
              )}
              <div className={`shop-thumbs${gallery.overview ? " shop-thumbs-overview" : ""}`} aria-label="Product media">
                {galleryItems.map((entry, mediaIndex) => entry.kind === "video" ? (
                  <button
                    className="shop-video-thumb"
                    key={entry.item.src}
                    aria-label={`View ${entry.item.label ? `${entry.item.label} ` : ""}product video ${entry.videoIndex + 1}`}
                    aria-pressed={pdpStageMode === "photos" && index === mediaIndex}
                    onClick={() => { setPdpStageMode("photos"); setIndex(mediaIndex); trackShopInteraction("product_media", { item_id: product.id, media_type: "video", media_index: mediaIndex }); }}
                  >
                    <img
                      src={entry.item.owner.images[0].thumb}
                      alt=""
                      loading="lazy"
                      width="90"
                      height="90"
                    />
                    <span aria-hidden="true">▶</span>
                  </button>
                ) : (
                  <button
                    key={entry.item.image.src}
                    aria-label={`View ${entry.item.label ? `${entry.item.label} ` : "design" in entry.item.image ? `${entry.item.image.design} ` : ""}product photo ${entry.photoIndex + 1}`}
                    aria-pressed={pdpStageMode === "photos" && index === mediaIndex}
                    onClick={() => { setPdpStageMode("photos"); setIndex(mediaIndex); trackShopInteraction("product_media", { item_id: product.id, media_type: "photo", media_index: mediaIndex }); }}
                  >
                    <img
                      src={entry.item.image.thumb}
                      alt=""
                      loading="lazy"
                      width="90"
                      height="90"
                    />
                  </button>
                ))}
              </div>
              <p className="small">
                Colours will be similar to the main photo; shades may vary.
                Props are not included.
              </p>
            </div>
            <div className="shop-detail-info">
              <p className="eyebrow">{product.category} / Made in Edmonton</p>
              <h1>{nameFor(product.id, product.name)}</h1>
              {"launchReady" in product && product.launchReady === false && <p className="note-panel" role="status">Preview only. This listing is being prepared; checkout is not open until its product details and fulfillment are confirmed.</p>}
              <div className="shop-pdp-meta-row">
              <p className="shop-price">
                {(() => {
                  const parentGroup = "listingGroup" in product && product.listingGroup ? catalogProduct(product.listingGroup) : null;
                  const fixedOnlyOffer = product.bundleOffers?.length && product.mixPackConfig?.allowSingle === false
                    ? product.bundleOffers[0]
                    : parentGroup?.bundleOffers?.length && parentGroup.mixPackConfig?.allowSingle === false
                      ? parentGroup.bundleOffers[0]
                      : null;
                  const fixedOnlySku = fixedOnlyOffer ? catalogProduct(fixedOnlyOffer.sku) : null;
                  if (fixedOnlyOffer && fixedOnlySku) {
                    return <>{fixedOnlyOffer.quantity} for {money(priceFor(fixedOnlySku.id, fixedOnlySku.priceCents))} </>;
                  }
                  const bundleOffer = product.bundleOffers?.[0] || parentGroup?.bundleOffers?.[0];
                  const bundleSku = bundleOffer ? catalogProduct(bundleOffer.sku) : null;
                  const addonOffer = product.addonPricing || parentGroup?.addonPricing;
                  if (bundleOffer && bundleSku && product.id !== "mini-safari-animal-figurines" && product.mixPackConfig?.allowSingle !== false) {
                    return (
                      <>
                        {money(priceFor(selectedVariant.id, selectedVariant.priceCents))} · {bundleOffer.quantity} for {money(priceFor(bundleSku.id, bundleSku.priceCents))}
                        {addonOffer ? ` · +${money(addonOffer.extraPriceCents)}/extra` : ""}{" "}
                      </>
                    );
                  }
                  return <>{money(priceFor(selectedVariant.id, selectedVariant.priceCents))} </>;
                })()}
                <span>
                  CAD
                  {settings.pricesAreProvisional ? " · provisional price" : ""}
                </span>
              </p>
              {compareAtFor(selectedVariant.id) && <p className="shop-regular-price"><strong className="shop-sale-inline">{sale?.percentage}% OFF</strong> Regular {money(compareAtFor(selectedVariant.id)!)} CAD</p>}
              <a className="shop-pdp-rating-pill" href="#studio-reviews">
                <span className="reviews-stars" aria-hidden="true">★★★★★</span>
                {productAggregate.count > 0 ? (
                  <>
                    <strong>{productAggregate.formatted} ({productAggregate.count} {productAggregate.count === 1 ? "Product Review" : "Product Reviews"})</strong>
                    <span>· {liveSummary.rating} Studio Rating ↓</span>
                  </>
                ) : (
                  <>
                    <strong>{liveSummary.rating} Studio Rating</strong>
                    <span>· {liveSummary.totalCount} Google &amp; Etsy Reviews ↓</span>
                  </>
                )}
              </a>
              </div>
              {product.shippingPriceMode==='per-order'&&<div className="note-panel bulk-delivery-savings"><strong>Mix & match — save on delivery</strong><p>{money(priceFor(selectedVariant.id,selectedVariant.priceCents))} CAD per item + {money(productShippingFee(product.id))} delivery once per order. Add more designs without another delivery charge.</p><div className="button-row">{[1,3,5].map(q=><span key={q}><strong>{q} {q===1?'item':'items'}</strong> · {money(q*priceFor(selectedVariant.id,selectedVariant.priceCents)+productShippingFee(product.id))} CAD</span>)}</div><small>Examples include delivery, before any applicable tax. Existing design choices stay the same.</small></div>}{!product.bundleOffers?.length && "groupedDesigns" in product && <ProductDesignPicker designs={product.groupedDesigns || []} selectedId={selectedVariant.id} onChange={chooseVariant} catalog={activeCatalog} showDropdown={Boolean(previewCatalog)} />}
              {!previewCatalog && "groupedDesigns" in product && product.groupedDesigns && (
                <nav className="design-direct-links" aria-label={`${product.name} individual design pages`}>
                  <span className="design-direct-links-title">Direct design pages:</span>
                  <div className="design-direct-links-grid">
                    {product.groupedDesigns.map(design => {
                      const targetProd = catalogProduct(design.id);
                      const label = targetProd ? nameFor(targetProd.id, targetProd.name) : design.label;
                      return (
                        <Link
                          key={design.id}
                          to={`/shop/${design.id}/`}
                          className={`design-direct-link-chip ${selectedVariant.id === design.id || selectedVariant.id.startsWith(design.id) ? "active" : ""}`}
                        >
                          {label}
                        </Link>
                      );
                    })}
                  </div>
                </nav>
              )}
              {!previewCatalog && "listingGroup" in product && product.listingGroup && product.listingGroup !== "personalized-photo-holder-designs" && (() => {
                const siblings = activeCatalog
                  .filter(p => p.id !== product.id && "listingGroup" in p && p.listingGroup === product.listingGroup && !("variantOf" in p) && !p.purchaseOnly)
                  .slice(0, 6);
                return (
                  <nav className="sibling-designs-strip" aria-label="More designs in this collection">
                    <div className="sibling-designs-header">
                      <span className="design-direct-links-title">More designs in this set — combine in one order:</span>
                      <Link to={`/shop/${product.listingGroup}/?design=${product.id}`} className="text-link">
                        View all options →
                      </Link>
                    </div>
                    {siblings.length > 0 && (
                      <div className="sibling-designs-grid">
                        {siblings.map(sib => {
                          const thumb = sib.images?.[0]?.thumb || sib.images?.[0]?.src;
                          return (
                            <Link key={sib.id} to={`/shop/${sib.id}/`} className="sibling-design-card">
                              {thumb && <img src={thumb} alt="" width="48" height="48" loading="lazy" />}
                              <span>
                                <strong>{nameFor(sib.id, sib.name)}</strong>
                                <small>{money(priceFor(sib.id, sib.priceCents))} CAD</small>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </nav>
                );
              })()}
              {(() => {
                if (product.bundleOffers?.length && "personalization" in product) return <PhotoMixPackOrder product={product} activePreviewId={activePreviewId} onPreview={chooseVariant} />;
                if (useParentPhotoPack && parentPack) return <PhotoMixPackOrder product={parentPack} initialDesignId={product.id} activePreviewId={activePreviewId} onPreview={chooseVariant} />;
                if (product.bundleOffers?.length) return <MixPackOrder product={product} activePreviewId={activePreviewId} onPreview={chooseVariant} />;
                if (useParentPack && parentPack) return <MixPackOrder product={parentPack} initialDesignId={product.id} activePreviewId={activePreviewId} onPreview={chooseVariant} />;
                if ("personalization" in product) {
                  const standaloneVariants = !("groupedDesigns" in product) ? variantsFor(product) : [];
                  const selectedOptionLabel = standaloneVariants.find(v => v.id === selectedVariant.id)?.label || selectedVariant.name;
                  const photoGuide = product.id === "love-letters-photo-holder"
                    ? {
                        label: selectedVariant.id === "love-letters-photo-holder-large" ? "Heart-cut photo print (Large ~72 × 74 mm)" : "Heart-cut photo print (Small ~40 × 41 mm)",
                        sizeNote: "Printed, heart-trimmed and fitted behind the LOVE bezel before shipping",
                        cropNote: "Best with centered faces or couples — removable back lets you swap photos later.",
                        attributeSummary: `One heart-trimmed photo printed and fitted for ${selectedOptionLabel}`,
                      }
                    : product.id === "rose-garden-photo-holder"
                      ? {
                          label: "Polaroid-style desk photo print (~3.5 × 4.2 in)",
                          sizeNote: "Printed, trimmed and fitted into the sculpted rose slot",
                          cropNote: "Upload your original photo — we crop cleanly for the rose-garden stand.",
                          attributeSummary: `One Polaroid-style desk photo printed and fitted for ${selectedOptionLabel}`,
                        }
                      : product.id === "cat-ching-moments-photo-holder"
                        ? {
                            heading: "5 mini Polaroid prints included",
                            label: "5 × Instax Mini / Polaroid-style prints (~54 × 86 mm)",
                            sizeNote: "Printed & trimmed for the Cat Yarn 'I Love You' wire loops before shipping",
                            cropNote: "Upload 1 to 5 photos directly below — if you upload 1 photo, we print it across all 5 slots.",
                            attributeSummary: "5 mini Polaroid prints included",
                          }
                        : product.id === "heartstring-photo-holder"
                          ? {
                              heading: "3 mini Polaroid prints included",
                              label: "3 × Instax Mini / Polaroid-style prints (~54 × 86 mm)",
                              sizeNote: "Printed & trimmed for the Red String of Fate heart-loop wire before shipping",
                              cropNote: "Upload 1 to 3 photos directly below — we print and fit all 3 before shipping.",
                              attributeSummary: "3 mini Polaroid prints included",
                            }
                          : product.id === "framed-with-love-magnetic-frame"
                            ? {
                                heading: selectedVariant.id === "framed-with-love-magnetic-frame-3pack" ? "3 printed photos included" : "1 printed photo included",
                                label: selectedVariant.id === "framed-with-love-magnetic-frame-3pack" ? "3 × magnetic fridge frame prints (~54 × 86 mm each)" : "1 × magnetic fridge frame print (~54 × 86 mm)",
                                sizeNote: "Printed, trimmed & fitted behind the magnetic back cover before shipping",
                                cropNote: selectedVariant.id === "framed-with-love-magnetic-frame-3pack"
                                  ? "Upload 1 to 3 photos directly below — all 3 fridge prints are included!"
                                  : "Add your preferred doodle style ('Love', 'Hearts Border', or 'you and me') in the note box below.",
                                attributeSummary: `${selectedVariant.id === "framed-with-love-magnetic-frame-3pack" ? "3" : "1"} printed fridge-frame photo(s) included for ${selectedOptionLabel}`,
                              }
                            : product.id === "puzzled-love-magnetic-collage"
                              ? {
                                  heading: "2 printed photos included",
                                  label: "1 Heart Frame print + 1 Polaroid Frame print",
                                  sizeNote: "Both photos printed, trimmed & fitted into your interlocking magnetic tiles before shipping",
                                  cropNote: "Upload Photo 1 (Heart Tile) and Photo 2 (Polaroid Tile) directly below!",
                                  attributeSummary: `2 custom magnetic collage photos printed & fitted for ${selectedOptionLabel}`,
                                }
                              : product.id === "heart-instax-photo-gift-box"
                                ? {
                                    heading: "All 4 printed photos fitted & included!",
                                    label: "4 × mini heart-lid photo prints (~45 × 52 mm windows)",
                                    sizeNote: "Printed, precision-trimmed & fitted into your sculpted heart lid in Edmonton before shipping",
                                    cropNote: "Upload 1 to 4 distinct couple photos right below — we print and fit all 4 windows in our studio!",
                                    attributeSummary: "4 printed & fitted heart-lid photographs included",
                                  }
                                : product.id === "bloom-frame-magnetic-photo"
                                  ? {
                                      heading: "Printed photo(s) + raised 3D nameplate included!",
                                      label: selectedVariant.id.includes("polaroid") ? "Polaroid 600 square print (~79 × 79 mm)" : "Instax Mini print (~54 × 86 mm)",
                                      sizeNote: "Printed, trimmed & fitted behind the magnetic back cover before shipping",
                                      cropNote: "Upload your photo(s) and enter your custom couple nameplate text in the dedicated field below!",
                                      attributeSummary: `Printed magnetic rose frame photo(s) included for ${selectedOptionLabel}`,
                                    }
                                  : product.id === "amoline-heart-tray-polaroid"
                                    ? {
                                        heading: "1 printed Polaroid-style photo included",
                                        label: "Upright vanity Polaroid-style print (~3.2 × 3.8 in)",
                                        sizeNote: "Printed & trimmed in Edmonton to stand cleanly in the ribbed perimeter slot",
                                        cropNote: "Upload your favourite couple, Galentine, or pet photograph — arrives gift-ready!",
                                        attributeSummary: "One printed upright Polaroid-style photo included with Amoline Heart Tray",
                                      }
                                    : undefined;
                  const maxPhotosForPdp =
                    product.id === "cat-ching-moments-photo-holder" ? 5 :
                    product.id === "heart-instax-photo-gift-box" ? 4 :
                    product.id === "heartstring-photo-holder" ? 3 :
                    product.id === "puzzled-love-magnetic-collage" ? 2 :
                    product.id === "framed-with-love-magnetic-frame" ? (selectedVariant.id.endsWith("-3pack") ? 3 : 1) :
                    product.id === "bloom-frame-magnetic-photo" ? (
                      selectedVariant.id.endsWith("-5pack") ? 5 :
                      selectedVariant.id.endsWith("-3pack") ? 3 :
                      selectedVariant.id.endsWith("-2pack") ? 2 : 1
                    ) : 1;
                  const nameplateOpt =
                    product.id === "bloom-frame-magnetic-photo"
                      ? {
                          label: "Custom raised 3D nameplate text (included)",
                          placeholder: "e.g. ALEX & MAYA · 02.14.27 (or leave blank)",
                          maxLength: 22,
                          attributeKey: "Custom nameplate text",
                        }
                      : undefined;
                  return (
                    <PhotoPrintOrder
                      key={product.id}
                      productId={selectedVariant.id}
                      handoffProductId={product.id}
                      variants={standaloneVariants.length ? standaloneVariants.map(v => ({ id: v.id, label: v.label, priceCents: priceFor(v.id, v.priceCents) })) : undefined}
                      variantLabel={"variantLabel" in product && typeof product.variantLabel === "string" ? product.variantLabel : undefined}
                      onVariantChange={standaloneVariants.length ? chooseVariant : undefined}
                      colorOptions={product.colorOptions}
                      onColorSelect={selectColorAndPreview}
                      photoGuide={photoGuide}
                      maxPhotos={maxPhotosForPdp}
                      nameplateOption={nameplateOpt}
                    />
                  );
                }
                return <AddProduct product={product} variantId={selectedVariant.id} onVariantChange={chooseVariant} onColorSelect={selectColorAndPreview} activePreviewThumb={selectedImage ? { src: selectedImage.thumb || selectedImage.src, label: selectedDesign } : undefined} formId="product-purchase-form" />;
              })()}
              <p className="lead">{product.description}</p>{"groupedDesigns" in product && <p className="small"><strong>{nameFor(mediaProduct.id, mediaProduct.name)}</strong> — {mediaProduct.description}</p>}
              {"material" in product && typeof product.material === "string" && product.material.includes("ASA") && (
                <div className="note-panel asa-material-callout" role="note">
                  <strong>UV-Resistant Outdoor ASA Material (Not PLA or PETG)</strong>
                  <p>Specially crafted in weather-resistant ASA plastic designed for outdoor sun, rain, and frost. <em>Note: Exact colours will not match sample photos identically — slight shade variations are normal.</em></p>
                </div>
              )}
              {product.category === "Pet hats & costumes" && <div className="note-panel"><strong>Fully assembled · Standard size</strong><p>Costume elastic, straps and the pieces listed for your chosen design are included. Fit varies by pet; <a href="mailto:custombuildstudio@gmail.com?subject=Paw%20Couture%20fit%20question">ask us about fit before ordering</a> if unsure. For short, supervised photo moments.</p></div>}
              <ul className="shop-purchase-facts" aria-label="Purchase details">
                <li>{previewOnly ? previewCatalog ? "Proposed price · FREE tracked Canadian shipping" : "Checkout setup pending" : mode === "pickup" ? "Free pickup in South Edmonton by appointment" : "FREE tracked Canadian shipping across provinces ($19.99 YT/NT/NU) — or free South Edmonton pickup in cart"}</li>
                <li>{previewCatalog ? "Preparation and delivery timing to confirm before launch" : mode === "pickup" ? productionMessage : deliveryEstimate}</li>
                <li>{previewCatalog ? "Checkout stays closed during review" : "Secure payment through Shopify · 30-day standard returns"}</li>
              </ul>
              <dl className="shop-core-details"><dt>Included</dt><dd>{product.bundleOffers?.length ? (product.id !== "mini-safari-animal-figurines" ? product.included : "Your chosen 5-animal pack or 10-animal pack (Mix & Match bundle). Select the animals below.") : selectedVariant.included}</dd>{!selectedVariant.dimensions.startsWith("Final dimensions") && <><dt>{isHalloweenMask ? "Ear-to-ear size" : "Approximate size"}</dt><dd>{selectedVariant.dimensions.replace("Source model: approximately", "Approximately").replace("Finished size: approximately", "Approximately").replace("Final printed dimensions require production review.", "Finished size may vary slightly.")}</dd></>}</dl>
              <div className="shop-trust-links">
                <Link to="/shop/cart">View cart &amp; checkout ↗</Link>
                <a href={business.googleProfile} target="_blank" rel="noreferrer">
                  Google reviews ({reviewSummary.googleCount}) ↗
                </a>
                <a href={business.etsyReviews} target="_blank" rel="noreferrer">
                  Etsy reviews ({reviewSummary.etsyCount}) ↗
                </a>
                <a href="tel:+17802030081">Call/text 780-203-0081</a>
              </div>
              <p className="shop-purchase-policy">{"personalization" in product ? "Your photo print is included. Personalized orders are excluded from change-of-mind returns." : product.customTextOption ? "Your custom 3D-printed nameplate is included. Personalized nameplate orders are excluded from change-of-mind returns." : `Unused standard products can be returned within ${storePolicy.returnWindowDays} days. Custom-size orders are excluded.`} <Link to="/shipping-returns">Details →</Link></p>
              {isHalloweenMask && (
                <div className="shop-mask-fit-guide" aria-label="Halloween mask size guide">
                  <div className="shop-mask-fit-heading">
                    <svg viewBox="0 0 112 76" role="img" aria-label="Straight line across the face from ear to ear">
                      <path d="M20 45c-7-3-9 3-6 11 2 6 6 8 10 7M92 45c7-3 9 3 6 11-2 6-6 8-10 7M22 50C20 25 31 9 56 9s36 16 34 41c-2 19-17 26-34 26S24 69 22 50Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                      <path d="M16 49h80m-80 0 7-4m-7 4 7 4m73-4-7-4m7 4-7 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <div><strong>Choose your ear-to-ear size</strong><span>Measure straight across at ear level, not around your head.</span></div>
                  </div>
                  <div className="shop-mask-fit-sizes">
                    {variants.map((variant) => (
                      <span key={variant.id} className={selectedVariant.id === variant.id ? "is-selected" : ""}>
                        {variant.label} <strong>{variant.dimensions.match(/\b\d+ mm\b/)?.[0]}</strong>
                      </span>
                    ))}
                  </div>
                  <p>{isPumpkinHeadMask
                    ? "These are planned inner ear-to-ear sizes for Pumpkin Head. Its final fit has not yet been verified; ask us before ordering if fit is critical."
                    : "These are measured inner spans across the Carved in Fear mask at ear level. Fit can still vary by wearer."}</p>
                  <a href={maskSizeEmail}>Need a custom ear-to-ear size? Email us for a quote →</a>
                </div>
              )}
              {product.category === "PS5 console stands" && <div className="shop-mask-fit-guide" aria-label="PS5 compatibility guide">
                <strong>Match your console before ordering</strong>
                <p>Choose Original PS5 or PS5 Slim using the model selector. These are different fitted versions. PS5 Pro compatibility is not offered. The console in the photos is shown for scale and is not included.</p>
                <a href={`mailto:custombuildstudio@gmail.com?subject=${encodeURIComponent(`Fit question: ${product.name}`)}`}>Not sure which PS5 you have? Send us a photo →</a>
              </div>}

              <details className="shop-product-more"><summary>Product details, care & returns <span aria-hidden="true">+</span></summary><dl className="shop-specs">
                {previewCatalog && <><dt>Design notes</dt><dd>{mediaProduct.notes}</dd></>}
                <dt>What you receive</dt>
                <dd>{selectedVariant.included} No STL or digital download.</dd>
                {!selectedVariant.dimensions.startsWith("Final dimensions") && <>
                  <dt>{isHalloweenMask ? "Ear-to-ear size" : "Approximate size"}</dt>
                  <dd>{selectedVariant.dimensions.replace("Source model: approximately", "Approximately").replace("Finished size: approximately", "Approximately").replace("Final printed dimensions require production review.", "Finished size may vary slightly.")}</dd>
                </>}
                {variants.length > 0 && product.id === "octopus-wine-bottle-holder" && <>
                  <dt>Size guide</dt>
                  <dd>
                    Choose by the widest diameter of your bottle. A typical 750 mL
                    Bordeaux-style bottle is close to 3 in wide. Burgundy-style
                    bottles are often wider, around 3.2 in or more. Bottle shapes
                    vary, so measure your bottle at its widest point before ordering.
                  </dd>
                </>}
                {isHalloweenMask && <>
                  <dt>Fit guide</dt>
                  <dd>Measure straight across at ear level, from one ear to the other. Do not measure around your head. This inner span alone cannot guarantee a comfortable fit. For a custom ear-to-ear size, <a href={maskSizeEmail}>email us before checkout</a> for a quote.</dd>
                </>}
                <dt>Colour & finish</dt>
                <dd>{isHalloweenMask ? "Orange and green colouring will be similar to the reference photos; exact shades and hand-finished details may vary. Contact us before checkout with colour questions." : "Similar to the main photo. Contact us before checkout to request a different colour."}</dd>
                {"personalization" in product && <><dt>Photo & size guide</dt><dd>{product.notes} The photo print is included in the price. Upload a clear original image; we crop it for the holder and follow your notes where practical. Camera designs are decorative holders, not working cameras.</dd></>}
                <dt>Timing & handoff</dt>
                <dd>
                  {previewOnly ? "Fulfillment is being prepared; checkout is not open yet." : `${productionMessage.replace(/\.$/, "")}. ${mode === "pickup" ? "Pickup by appointment in Southeast Edmonton. We email your private pickup details after ordering." : `${deliveryEstimate} ${productShippingFee(product.id) ? `${money(productShippingFee(product.id))} tracked shipping once per order across Canada.` : "Free standard tracked shipping across Canada."}`}`}
                </dd>
                <dt>Ordering & payment</dt>
                <dd>Secure payment is handled through Shopify. Contact us before checkout for special requests.</dd>
                <dt>Returns</dt>
                <dd>Unused standard products: request a return within {storePolicy.returnWindowDays} days of delivery. Personalized and custom-size orders are excluded from change-of-mind returns. <Link to="/shipping-returns">Read shipping & returns</Link>.</dd>
                <dt>Material</dt>
                <dd>{product.category === "PS5 console stands" ? "PETG for the functional support. Contact us before ordering if you need a particular finish." : product.category === "Headphone stands" ? "Made from a polymer suited to the finished stand. Contact us before ordering if you need a particular material." : "Decorative pieces are generally made in PLA. We use PETG where extra toughness or moisture resistance is useful. Contact us before ordering if the exact material matters for your use."}</dd>
                <dt>Care</dt>
                <dd>{product.category === "PS5 console stands" ? "Install on a level surface with the correct mounting hardware. Keep ventilation clear, away from heat, and clean with a soft damp cloth. Not compatible with PS5 Pro." : product.category === "Headphone stands" ? "Keep away from high heat and wipe clean with a soft, damp cloth. If your headset has an unusual size or shape, ask us about fit before ordering." : "Handle small moving or separate parts gently. Contact us for material-specific cleaning and care advice."}</dd>
              </dl></details>
              <p className="small">
                {["Headphone stands", "PS5 console stands"].includes(product.category) ? "Made by Custom Build Studio in Edmonton. Reference photos show the design; your finished colour may vary slightly." : "Printed by Custom Build Studio in Edmonton. Handle small moving or separate parts with care."}
              </p>
            </div>
          </div>
          <MobilePurchaseBar name={nameFor(product.id, product.name)} priceCents={priceFor(selectedVariant.id, selectedVariant.priceCents)} compareAtCents={compareAtFor(selectedVariant.id)} targetId="product-purchase-form" chooseOptions={variants.length > 0 || "personalization" in product} />
          {(() => {
            const pdpFaqs = productFaqsFor(product, {
              lithophaneFaqs: lithophaneFaqs as [string, string][],
              vialCaseFaqs: vialCaseFaqs as [string, string][],
              holyWallArtFaqs: holyWallArtFaqs as [string, string][],
            });
            if (!pdpFaqs.length) return null;
            return (
              <section className="shop-pdp-faq" aria-label="Product frequently asked questions">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">COMMON QUESTIONS</p>
                    <h2>Before you order {nameFor(product.id, product.name).split(" — ")[0]}</h2>
                  </div>
                </div>
                <div className="shop-pdp-faq-list">
                  {pdpFaqs.map(([question, answer]) => (
                    <details key={question} className="shop-pdp-faq-item">
                      <summary>{question}</summary>
                      <p>{answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            );
          })()}
          {productReviews.length > 0 && (
            <section className="shop-pdp-reviews" id="studio-reviews" aria-labelledby="pdp-product-reviews-heading">
              <div className="shop-pdp-reviews-head">
                <div>
                  <p className="eyebrow">
                    ★★★★★ {productAggregate.formatted} / 5.0 · {productAggregate.count}{" "}
                    {productAggregate.count === 1 ? "PRODUCT REVIEW" : "PRODUCT REVIEWS"}
                  </p>
                  <h2 id="pdp-product-reviews-heading">Customer reviews for {nameFor(product.id, product.name)}</h2>
                </div>
                <div className="shop-pdp-reviews-links">
                  <Link className="text-link" to={`/review?product=${encodeURIComponent(product.id)}`}>
                    Write a review →
                  </Link>
                  <Link className="text-link" to="/reviews">All studio reviews →</Link>
                </div>
              </div>
              <div className="shop-pdp-reviews-grid">
                {productReviews.map((r) => (
                  <blockquote className="verified-review-card" key={r.id}>
                    <div className="verified-review-top">
                      <span className="reviews-stars" aria-label={`${r.rating} out of 5 stars`}>
                        {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                      </span>
                      <span className="verified-review-badge">
                        {r.verifiedBuyer ? "Verified Buyer" : "Customer Review"}
                      </span>
                    </div>
                    <p>“{r.text}”</p>
                    {r.photos?.length > 0 && (
                      <div className="review-card-photos">
                        {r.photos.map((photoKey) => (
                          <a
                            key={photoKey}
                            href={reviewPhotoUrl(photoKey)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={reviewPhotoUrl(photoKey)}
                              alt={`Customer photo of ${nameFor(product.id, product.name)} by ${r.authorName}`}
                              loading="lazy"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                    <footer>
                      <div>
                        <strong>{r.authorName}</strong>
                        <small>
                          {[r.city, formatReviewDate(r.createdAt)].filter(Boolean).join(" · ") || "Verified shop review"}
                        </small>
                      </div>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </section>
          )}
          {verifiedReviews.length > 0 && (
            <section className="shop-pdp-reviews" id={productReviews.length > 0 ? "studio-proof" : "studio-reviews"} aria-labelledby="pdp-reviews-heading">
              <div className="shop-pdp-reviews-head">
                <div>
                  <p className="eyebrow">★★★★★ {liveSummary.rating} / 5.0 STUDIO RATING · {liveSummary.totalCount} PUBLIC REVIEWS</p>
                  <h2 id="pdp-reviews-heading">What verified buyers say about Custom Build Studio</h2>
                </div>
                <div className="shop-pdp-reviews-links">
                  <Link className="text-link" to={`/review?product=${encodeURIComponent(product.id)}`}>
                    Ordered this? Leave a review →
                  </Link>
                  <Link className="text-link" to="/reviews">All studio reviews →</Link>
                  <a className="text-link" href={liveSummary.googleReviewUrl || business.googleProfile} target="_blank" rel="noreferrer">Google ({liveSummary.googleCount}) ↗</a>
                  <a className="text-link" href={business.etsyReviews} target="_blank" rel="noreferrer">Etsy ({liveSummary.etsyCount}) ↗</a>
                </div>
              </div>
              <div className="shop-pdp-reviews-grid">
                {verifiedReviews.slice(0, 3).map((r) => (
                  <blockquote className="verified-review-card" key={r.id}>
                    <div className="verified-review-top">
                      <span className="reviews-stars" aria-label="5 out of 5 stars">★★★★★</span>
                      <span className="verified-review-badge">{r.platform}</span>
                    </div>
                    <p>“{r.text}”</p>
                    <footer>
                      <div>
                        <strong>{r.name}</strong>
                        <small>{r.context}</small>
                      </div>
                      <a href={r.source} target="_blank" rel="noreferrer">Original ↗</a>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </section>
          )}
          {(() => {
            const relatedList = [
              ...("listingGroup" in product && product.listingGroup
                ? activeCatalog.filter(p => p.id !== product.id && "listingGroup" in p && p.listingGroup === product.listingGroup && !isVariant(p) && !p.purchaseOnly && isProductVisibleInSeason(p.id, merchandising))
                : []),
              ...evergreenProducts.filter(p => p.id !== product.id && p.category === product.category && isProductVisibleInSeason(p.id, merchandising)),
            ].filter((p, idx, arr) => arr.findIndex(x => x.id === p.id) === idx).slice(0, 3);
            return (
              <aside className="shop-reference-note shop-related-section" aria-label="More to explore">
                <div className="shop-related-header">
                  <h2>More to explore</h2>
                  <Link className="text-link" to="/shop/">Browse all products →</Link>
                </div>
                {relatedList.length > 0 && (
                  <div className="shop-related-grid">
                    {relatedList.map(p => {
                      const img = p.images?.[0];
                      const shortTitle = nameFor(p.id, p.name).split(/\s+—\s+/)[0];
                      return (
                        <Link key={p.id} className="shop-related-card" to={`/shop/${p.id}/`}>
                          {img && <img src={img.thumb || img.src} alt={img.alt || shortTitle} width="160" height="160" loading="lazy" />}
                          <div>
                            <strong>{shortTitle}</strong>
                            <span>{money(lowestProductPrice(p, priceFor))}&nbsp;CAD</span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </aside>
            );
          })()}
        </div>
      </section>
    </>
  );
}
function CartQuantity({id,name,quantity}:{id:string;name:string;quantity:number}) {
  const {setQuantity,items}=useCart();
  const line=items.find(item=>(item.lineId || item.id)===id);
  const {stockLimitFor}=useShopifyCatalog();
  const limit=Math.max(1,Math.min(settings.maxQuantityPerProduct,line?Math.max(0,stockLimitFor(line.id)-items.filter(item=>(item.lineId || item.id)!==id&&item.id===line.id).reduce((n,item)=>n+item.quantity,0)):settings.maxQuantityPerProduct));
  return (
    <div className="cart-qty-control">
      <div className="mini-cart-stepper cart-page-stepper" role="group" aria-label={`Quantity for ${name}`}>
        <button
          type="button"
          aria-label={`Decrease quantity for ${name}`}
          onClick={() => setQuantity(id, Math.max(0, quantity - 1))}
        >
          −
        </button>
        <span aria-live="polite">{quantity}</span>
        <button
          type="button"
          aria-label={`Increase quantity for ${name}`}
          disabled={quantity >= limit}
          onClick={() => setQuantity(id, Math.min(limit, quantity + 1))}
        >
          +
        </button>
      </div>
      {quantity >= limit && <small className="cart-qty-limit" role="status">Max {limit} available</small>}
    </div>
  );
}
export function ShopCart() {
  const navigate = useNavigate();
  const { mode, lock, pickupRequested, policy } = useFulfillment();
  const { items, setQuantity, clear, lastRemoved, undoRemove } = useCart();
  const { products } = useLiveCatalog();
  const { priceFor, nameFor, compareAtFor, refresh, catalogLoaded, catalogError } = useShopifyCatalog();
  const viewedCart = useRef("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [poBoxAddress, setPoBoxAddress] = useState(false);
  const [isLocalPreviewHost, setIsLocalPreviewHost] = useState(false);
  useEffect(() => {
    if (typeof window !== "undefined") {
      const h = window.location.hostname;
      if (
        h === "127.0.0.1" ||
        h === "localhost" ||
        /^192\.168\./.test(h) ||
        /^10\./.test(h) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
        /^100\./.test(h) ||
        /\.local$/i.test(h)
      ) {
        setIsLocalPreviewHost(true);
      }
    }
  }, []);
  const isLocalPickup = (policy.active && pickupRequested) || mode === "pickup";
  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      (() => { const product = products.find((p) => p.id === item.id); return product ? priceFor(product.id, product.priceCents) : 0; })() * item.quantity,
    0,
  );
  const freeThreshold = ("freeShippingThresholdCents" in policy && typeof policy.freeShippingThresholdCents === "number") ? policy.freeShippingThresholdCents : 8000;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const freeShippingProgress = freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;
  const fulfillmentFee = isLocalPickup ? 0 : shippingFee(items, mode, subtotal);
  const cartSignature = items.map(item => `${item.id}:${item.quantity}`).join(",");
  useEffect(() => {
    if (!catalogLoaded || !items.length) return;
    const lines = items.map(item => ({ id: item.id, quantity: item.quantity, priceCents: priceFor(item.id, catalogProduct(item.id)!.priceCents) }));
    const signature = JSON.stringify([lines, mode]);
    if (viewedCart.current === signature) return;
    viewedCart.current = signature;
    trackShop("view_cart", lines, mode);
  }, [cartSignature, mode, catalogLoaded, priceFor]);
  async function beginCheckout() {
    if (busy || !items.length || !catalogLoaded) return;
    if (!isLocalPickup && poBoxAddress) {
      setError("Free shipping is not available for PO Box addresses. Please enter a Canadian street address or request a PO Box shipping quote below.");
      return;
    }
    setBusy(true);
    setError("");
    lock(true);
    try {
      const expectedPrices = Object.fromEntries(items.map(item => { const product = catalogProduct(item.id)!; return [item.id, priceFor(item.id, product.priceCents)]; }));
      const checkoutUrl = await createShopifyCheckout(items, policy.active && pickupRequested ? "pickup" : mode, expectedPrices);
      trackShop("begin_checkout", items.map(item => ({ ...item, priceCents: expectedPrices[item.id] })), policy.active && pickupRequested ? "pickup" : mode);
      window.location.assign(checkoutUrl);
    } catch (checkoutError) {
      trackShopInteraction("checkout_error", { reason: (checkoutError as Error).message.includes("price has changed") ? "price_changed" : "checkout_unavailable", fulfillment_method: mode });
      setError((checkoutError as Error).message);
      if ((checkoutError as Error).message.includes("price has changed")) void refresh().catch(() => undefined);
      setBusy(false);
      lock(false);
    }
  }
  async function placeOfflinePreviewOrder() {
    if (busy || !items.length) return;
    setBusy(true);
    setError("");
    try {
      const merged = new Map<string, number>();
      const notesList: string[] = [];
      for (const item of items) {
        merged.set(item.id, Math.min(settings.maxQuantityPerProduct, (merged.get(item.id) || 0) + item.quantity));
        if (item.attributes?.length) {
          notesList.push(`${item.id}: ${formatCartAttributeEntries(item.attributes).join(" | ")}`);
        }
      }
      const uniqueItems = [...merged.entries()].map(([id, quantity]) => ({ id, quantity }));
      const previewFulfillment = isLocalPickup ? "pickup" : "delivery";
      const rawSubtotal = uniqueItems.reduce((sum, line) => {
        const p = products.find(prod => prod.id === line.id);
        return sum + (p ? p.priceCents : 0) * line.quantity;
      }, 0);
      const rawFulfillFee = previewFulfillment === "pickup" ? settings.pickupFeeCents : settings.deliveryFeeCents;
      const rawTax = Math.round(((rawSubtotal + rawFulfillFee) * settings.taxBasisPoints) / 10000);
      const expectedTotalCents = rawSubtotal + rawFulfillFee + rawTax;

      const res = await fetch("/.netlify/functions/shop?action=create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          name: "Offline Studio Preview Buyer",
          email: "preview@custombuildstudio.ca",
          phone: "780-203-0081",
          accepted: true,
          fulfillment: previewFulfillment,
          ...(previewFulfillment === "delivery"
            ? {
                deliveryReview: true,
                street: "10025 Jasper Ave NW",
                city: "Edmonton",
                postal: "T5J1S6",
              }
            : {}),
          items: uniqueItems,
          expectedTotalCents,
          notes: notesList.join(" ; ").slice(0, 950),
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Unable to create simulated preview order.");
      try {
        sessionStorage.setItem("cbs-order-key", payload.lookupKey);
      } catch {}
      clear();
      navigate(`/shop/order#${payload.lookupKey}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <ShopNav showFulfillment={false} />
      <section className="page-intro shop-cart-intro">
        <div className="container">
          <p className="eyebrow">YOUR COLLECTION · FREE TRACKED CANADIAN SHIPPING</p>
          <h1>Your cart.</h1>
          <p className="lead">
            {isLocalPickup
              ? "Review your free South Edmonton pickup order, then pay securely through Shopify."
              : "Review your items, then pay securely through Shopify. FREE tracked Canadian shipping across provinces ($19.99 YT/NT/NU) or free South Edmonton pickup."}
          </p>
        </div>
      </section>
      <section className="section shop-cart-section">
        <div className="container shop-cart-layout">
          <div>
            {lastRemoved && (
              <div className="cart-undo-banner" role="status" aria-live="polite">
                <span>Removed <strong>{lastRemoved.name}</strong> from your cart.</span>
                <button type="button" className="cart-undo-btn" onClick={undoRemove}>Undo</button>
              </div>
            )}
            {!items.length ? (
              <div className="note-panel">
                <h2>Your next favourite is waiting.</h2>
                <p>Your cart is empty.</p>
                <Link className="button" to="/shop">
                  Browse the collection ↗
                </Link>
              </div>
            ) : (
              items.map((item) => {
                const product = products.find((p) => p.id === item.id)!;
                const designSkuAttr = item.attributes?.find((a) => a.key === "Design SKU")?.value;
                const baseVisualProduct = (designSkuAttr && products.find((p) => p.id === designSkuAttr)) || product;
                const colorAttr = item.attributes?.find((a) => a.key === "Colour")?.value;
                const matchedColorOpt = colorAttr
                  ? baseVisualProduct.colorOptions?.find(
                      (c) => c.spoolName === colorAttr || c.label === colorAttr,
                    )
                  : undefined;
                const colorImgIdx = matchedColorOpt?.variantImages?.[product.id] ?? matchedColorOpt?.imageIndex;
                const visualProduct =
                  typeof colorImgIdx === "number" && baseVisualProduct.images?.[colorImgIdx]
                    ? { ...baseVisualProduct, images: [baseVisualProduct.images[colorImgIdx], ...baseVisualProduct.images.filter((_, i) => i !== colorImgIdx)] }
                    : baseVisualProduct;
                const productRoute = product.listingGroup || catalogProduct(product.variantOf || "")?.listingGroup || product.variantOf || product.id;
                return (
                  <article className="shop-cart-line" key={item.lineId || item.id}>
                    <Link to={`/shop/${productRoute}`}>
                      <ProductImage product={visualProduct} />
                    </Link>
                    <div>
                      <h2>
                        <Link to={`/shop/${productRoute}`}>{nameFor(product.id, product.name)}</Link>
                      </h2>
                      <p>{money(priceFor(product.id, product.priceCents))} CAD each {compareAtFor(product.id) && <span className="shop-regular-price">Regular {money(compareAtFor(product.id)!)} CAD</span>}</p>
                      {item.attributes?.length ? (
                        <div className="shop-personalization-summary shop-cart-attr-list">
                          {formatCartAttributeEntries(item.attributes).map((entry, attrIdx) => (
                            <span className="shop-cart-attr-chip" key={`${item.lineId || item.id}-attr-${attrIdx}`}>
                              {entry}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      <label>
                        Quantity
                        <CartQuantity id={item.lineId || item.id} name={nameFor(product.id, product.name)} quantity={item.quantity}/>
                      </label>
                      <button
                        className="text-link"
                        aria-label={`Remove ${nameFor(product.id, product.name)}`}
                        onClick={() => setQuantity(item.lineId || item.id, 0)}
                      >
                        Remove
                      </button>
                    </div>
                    <strong>{money(priceFor(product.id, product.priceCents) * item.quantity)}</strong>
                  </article>
                );
              })
            )}
          </div>
          {!!items.length && (
            <aside className="note-panel shop-cart-summary">
              <h2>Order summary</h2>
              {!isLocalPickup && (
                <div className="free-shipping-meter is-unlocked" role="status" aria-live="polite">
                  <p>
                    {freeThreshold > 0 && remainingForFree > 0 ? (
                      <>Add <strong>{money(remainingForFree)} CAD</strong> more for <strong>FREE tracked Canadian shipping</strong></>
                    ) : (
                      <><strong>✓ FREE tracked Canadian shipping included!</strong></>
                    )}
                  </p>
                </div>
              )}
              <p className="shop-total">
                <span>Items</span>
                <strong>{money(subtotal)} CAD</strong>
              </p>
              <p className="shop-total">
                <span>{isLocalPickup ? `${policy.pickupRegion} pickup` : "Tracked shipping (Canada)"}</span>
                <strong>{isLocalPickup ? "Free" : fulfillmentFee ? `${money(fulfillmentFee)} CAD` : "FREE"}</strong>
              </p>
              <p className="shop-total shop-cart-total">
                <strong>Estimated total</strong>
                <strong>{money(subtotal + fulfillmentFee)} CAD</strong>
              </p>
              {error && <p className="shop-checkout-error" role="alert">{error}</p>}
              {!catalogLoaded && <p role="status">{catalogError ? "Live prices could not load. Please retry before checkout." : "Checking current prices…"}</p>}
              {!catalogLoaded && catalogError && <button type="button" className="text-link" onClick={() => void refresh().catch(() => setError("Prices are temporarily unavailable. Please try again shortly."))}>Retry prices</button>}
              {!shopifyConfigured && <p className="small" role="status">Secure checkout is being connected. Use local preview or contact us to order.</p>}
              <button
                className="button shopify-checkout-button"
                type="button"
                disabled={busy || !shopifyConfigured || !catalogLoaded || (!isLocalPickup && poBoxAddress)}
                onClick={beginCheckout}
              >
                {busy ? "Opening secure checkout…" : !isLocalPickup && poBoxAddress ? "PO Box requires shipping quote" : "Secure checkout ↗"}
              </button>
              <p className="shop-secure-note">Shop Pay · Credit card · PayPal · Google Pay</p>
              {isLocalPreviewHost && (!shopifyConfigured || Boolean(error)) && (
                <div className="offline-preview-checkout-box" role="region" aria-label="Local offline preview checkout">
                  <strong>🧪 Local Offline Preview Mode</strong>
                  <p>
                    Running offline on local preview. Place a simulated test order in local SQLite to verify the cart flow (no payment sent).
                  </p>
                  <button
                    type="button"
                    className="button"
                    disabled={busy}
                    onClick={() => void placeOfflinePreviewOrder()}
                  >
                    {busy ? "Creating preview order…" : "Place Simulated Offline Test Order →"}
                  </button>
                </div>
              )}
              <PickupPreference />
              {!isLocalPickup && (
                <details className="po-box-details" open={poBoxAddress}>
                  <summary>Shipping to a PO Box? (Street addresses ship free)</summary>
                  <div className="po-box-notice" role="region" aria-label="PO Box shipping policy">
                    <label className="po-box-toggle">
                      <input
                        type="checkbox"
                        checked={poBoxAddress}
                        disabled={busy}
                        onChange={(e) => {
                          setPoBoxAddress(e.target.checked);
                          setError("");
                        }}
                      />
                      <span>
                        <strong>I need delivery to a PO Box</strong>
                        <small>Free tracked shipping applies to Canadian street addresses. PO Box orders are quoted by Canada Post postal code.</small>
                      </span>
                    </label>
                    {poBoxAddress && (
                      <div className="po-box-quote-box">
                        <a
                          className="button"
                          href={`mailto:${business.email}?subject=${encodeURIComponent("PO Box Shipping Quote Request")}&body=${encodeURIComponent(
                            `Hi Custom Build Studio,\n\nI would like a Canada Post shipping quote for a PO Box address.\n\nItems in my cart:\n${items
                              .map((item) => {
                                const product = products.find((p) => p.id === item.id);
                                return `- ${item.quantity}x ${product ? nameFor(product.id, product.name) : item.id}`;
                              })
                              .join("\n")}\n\nMy PO Box Postal Code: \nCity / Province: \n\nThanks!`,
                          )}`}
                        >
                          Request PO Box Shipping Quote →
                        </a>
                      </div>
                    )}
                  </div>
                </details>
              )}
              <p className="small">{isLocalPickup ? "Free South Edmonton pickup requested. We’ll email your private pickup address and collection time after ordering." : "FREE tracked shipping to Canadian provincial street addresses ($19.99 YT/NT/NU)."}</p>
            </aside>
          )}
        </div>
      </section>
    </>
  );
}
export function Checkout() {
  const { mode, lock, pickupRequested, policy } = useFulfillment();
  const { items } = useCart();
  const { products } = useLiveCatalog();
  const { priceFor, nameFor, refresh, catalogLoaded, catalogError } = useShopifyCatalog();
  const content = useSiteContent();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const isLocalPickup = (policy.active && pickupRequested) || mode === "pickup";
  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      (() => { const product = products.find((p) => p.id === item.id); return product ? priceFor(product.id, product.priceCents) : 0; })() * item.quantity,
    0,
  );
  const fulfillmentFee = isLocalPickup ? 0 : shippingFee(items, mode, subtotal);

  async function beginCheckout() {
    if (busy || !items.length || !catalogLoaded) return;
    setBusy(true);
    setError("");
    lock(true);
    try {
      const expectedPrices = Object.fromEntries(items.map(item => { const product = catalogProduct(item.id)!; return [item.id, priceFor(item.id, product.priceCents)]; }));
      const checkoutUrl = await createShopifyCheckout(items, policy.active && pickupRequested ? "pickup" : mode, expectedPrices);
      trackShop("begin_checkout", items.map(item => ({ ...item, priceCents: expectedPrices[item.id] })), policy.active && pickupRequested ? "pickup" : mode);
      window.location.assign(checkoutUrl);
    } catch (checkoutError) {
      trackShopInteraction("checkout_error", { reason: (checkoutError as Error).message.includes("price has changed") ? "price_changed" : "checkout_unavailable", fulfillment_method: mode });
      if ((checkoutError as Error).message.includes("price has changed")) void refresh().catch(() => undefined);
      setError((checkoutError as Error).message);
      setBusy(false);
      lock(false);
    }
  }

  return (
    <>
      <ShopNav />
      <PageIntro
        eyebrow="SECURE CHECKOUT"
        title="Ready when you are."
        description="Review your order, then continue to Shopify for delivery and secure payment."
      />
      <section className="section">
        <div className="container shop-cart-layout">
          <div className="note-panel shopify-checkout-panel">
            <PickupPreference />
            <span className="eyebrow">POWERED BY SHOPIFY</span>
            <h2>{mode === "pickup" ? "Secure payment. Local pickup." : "Secure payment and tracked shipping."}</h2>
            <p>
              {mode === "pickup" ? "Pay securely through Shopify, then we’ll email to arrange your pickup time and private address. Choose Edmonton pickup at checkout. Shopify asks for your contact address; this order will not be delivered." : "Shopify collects your contact information, Canadian shipping address and payment securely. Your shipping rate is shown in the order summary."}
            </p>
            <ol className="shop-steps" aria-label="Checkout steps">
              {["Review", "Address", "Payment"].map((step, index) => (
                <li key={step}>
                  <span aria-hidden="true">{index + 1}</span>
                  <strong>{step}</strong>
                </li>
              ))}
            </ol>
            <p className="small">
              Ordering a different colour or requesting a change?{" "}
              <Link to="/contact?service=3d-printing">
                Contact us before paying
              </Link>{" "}
              so we can confirm availability and pricing.
            </p>
            {error && <p role="alert">{error}</p>}
            {!catalogLoaded && <p role="status">{catalogError ? "Live prices could not load. Please retry before checkout." : "Checking current prices…"}</p>}
            {!catalogLoaded && catalogError && <button type="button" className="text-link" onClick={() => void refresh().catch(() => setError("Prices are temporarily unavailable. Please try again shortly."))}>Retry prices</button>}
            {!shopifyConfigured && (
              <p role="status">Secure checkout is being connected.</p>
            )}
            <button
              type="button"
              className="button shopify-checkout-button"
              onClick={beginCheckout}
              disabled={busy || !items.length || !shopifyConfigured || !catalogLoaded}
            >
              {busy
                ? "Opening secure checkout…"
                : "Continue to secure checkout ↗"}
            </button>
            {!items.length && (
              <Link to="/shop">Add products before checking out.</Link>
            )}
          </div>
          <aside className="note-panel">
            <h2>Your order</h2>
            {items.map((item) => (
              <div className="shop-checkout-line" key={item.lineId || item.id}><p className="shop-total">
                <span>
                  {(() => { const product = products.find((p) => p.id === item.id); return product ? nameFor(product.id, product.name) : "Product"; })()} ×{" "}
                  {item.quantity}
                </span>
                <strong>
                  {money(
                    (() => { const product = products.find((p) => p.id === item.id); return product ? priceFor(product.id, product.priceCents) : 0; })() * item.quantity,
                  )}
                </strong>
              </p>{item.attributes?.length ? <small>{formatCartAttributeEntries(item.attributes).join(" · ")}</small> : null}</div>
            ))}
            <p className="shop-total">
              <span>Subtotal</span>
              <span>{money(subtotal)}</span>
            </p>
            <p className="shop-total">
              <span>{policy.active && pickupRequested ? `${policy.pickupRegion} pickup` : mode === "pickup" ? "Edmonton pickup" : "Tracked shipping"}</span>
              <span>{fulfillmentFee ? money(fulfillmentFee) : "Free"}</span>
            </p>
            <p className="shop-total">
              <strong>Estimated total CAD</strong>
              <strong>{money(subtotal + fulfillmentFee)}</strong>
            </p>
            <p className="small">
              Final delivery options and total are confirmed in Shopify
              checkout. Production: {content.productionTime}.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}function OrderSteps({review = false}: {review?: boolean}) {
  const steps = review ? ["Place order", "Get approval", "e-Transfer", "We print"] : ["Place order", "e-Transfer", "We print"];
  return <ol className="shop-steps" aria-label="How your order works">{steps.map((step, index) => <li key={step}><span aria-hidden="true">{index + 1}</span><strong>{step}</strong></li>)}</ol>;
}
function CopyDetail({label, value}: {label: string; value: string}) {
  const [message, setMessage] = useState("");
  return <div className="shop-payment-row"><div><small>{label}</small><strong>{value}</strong></div>
    <button type="button" className="text-link" onClick={async () => {
      try { await navigator.clipboard.writeText(value); setMessage("Copied"); }
      catch { setMessage("Select and copy the text above"); }
    }} aria-label={`Copy ${label}`}>Copy</button><span className="small" role="status">{message}</span></div>;
}
function OrderSummary({ order }: { order: Order }) {
  return (
    <>
      <div className="shop-order-status">
        <span>{order.paymentStatus === "Awaiting payment" && !order.paymentEligible && order.fulfillmentStatus !== "Cancelled" ? "Awaiting approval" : order.paymentStatus}</span>
        {order.fulfillmentStatus !== "Not started" && <span>{order.fulfillmentStatus}</span>}
      </div>
      {order.testMode && (
        <p className="shop-test-banner">
          TEST PREVIEW — do not send money.
        </p>
      )}
      {order.paymentEligible ? (
        <div className="note-panel">
          <h2>{order.testMode ? "Preview: payment instructions" : "Next: send your e-Transfer"}</h2>
          <CopyDetail label="Amount (CAD)" value={money(order.totalCents)} />
          <CopyDetail label="Send to" value={order.paymentEmail} />
          <CopyDetail label="Transfer message / order number" value={order.number} />
          <p>Use your banking app. Paste the order number into the transfer message.</p>
          <p className="small">We verify your payment, then print your order. No need to request approval again.</p>
          <details><summary>Bank asking for a security question?</summary><p>Call or text <a href="tel:+17802030081">{settings.phone}</a> before sending.</p></details>
        </div>
      ) : order.fulfillmentStatus === "Cancelled" ? (
        <p>This order has been cancelled. Do not send payment.</p>
      ) : order.paymentStatus === "Paid" ? (
        <p>
          Payment verified by the studio. Your fulfillment status is shown
          above.
        </p>
      ) : (
        <div className="note-panel">
          <h2>Order received. Hold off on payment.</h2>
          <p>{order.detailsStatus !== "Confirmed" ? "We’ll review your requested changes and contact you." : "We’ll check your delivery address and contact you."} Once approved, your payment details will appear here.</p>
          {order.customRequest && <p><strong>Your request:</strong> {order.customRequest}</p>}
          <OrderSteps review />
        </div>
      )}
      <dl className="shop-specs">
        <dt>Items</dt>
        <dd>
          {order.lines.map((line) => (
            <p className="shop-total" key={line.id}>
              <span>
                {line.name} × {line.quantity}
              </span>
              <strong>{money(line.lineTotalCents)}</strong>
            </p>
          ))}
        </dd>
        <dt>Fulfillment</dt>
        <dd>
          {order.fulfillment === "pickup"
            ? "Free Edmonton pickup"
            : `Local delivery: ${money(order.fulfillmentCents)} · ${order.deliveryStatus}`}
        </dd>
        <dt>Total</dt>
        <dd>
          {money(order.totalCents)} CAD · GST {money(order.taxCents)}
        </dd>
        <dt>Production</dt>
        <dd>{order.productionTime}</dd>
      </dl>
      {order.fulfillment === "pickup" && <p>{order.pickupInstructions}</p>}
    </>
  );
}
export function OrderConfirmation() {
  const [order, setOrder] = useState<Order | null>(null),
    [error, setError] = useState(""),
    [key, setKey] = useState("");
  async function load(value: string) {
    try {
      const data = await api("lookup", { key: value });
      setOrder(data.order);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    let value = window.location.hash.slice(1);
    if (!value)
      try {
        value = sessionStorage.getItem("cbs-order-key") || "";
      } catch {}
    setKey(value);
    if (value) void load(value);
  }, []);
  return (
    <>
      <ShopNav />
      <PageIntro
        eyebrow="ORDER CONFIRMATION"
        title={order ? order.number : "Your order."}
        description="Keep this private confirmation link to check your order. It is not a payment receipt."
      />
      <section className="section">
        <div className="container narrow">
          {error && <p role="alert">{error}</p>}
          {order ? (
            <>
              <OrderSummary order={order} />
              <div className="button-row">
                <button className="button" onClick={() => load(key)}>
                  Refresh order status
                </button>
                <button
                  className="button button-dark"
                  onClick={() => window.print()}
                >
                  Print / save confirmation
                </button>
              </div>
              <p className="small">
                Keep this link private. No automatic confirmation email is sent;
                contact the studio if you lose it.
              </p>
            </>
          ) : !key ? (
            <p>
              Open the private confirmation link shown after checkout, or
              contact the studio with your order number.
            </p>
          ) : (
            <p>Loading your order…</p>
          )}
        </div>
      </section>
    </>
  );
}
export function ShopAdmin() {
  const [searchParams] = useSearchParams();
  const [excludeTests, setExcludeTests] = useState(analyticsTestMode);
  const publicContent = useSiteContent();
  const publicProductContent = useProductContent();
  const { prices, deliveredPriceFor: priceFor, nameFor } = useShopifyCatalog();
  const [key, setKey] = useState(""),
    [orders, setOrders] = useState<Order[]>([]),
    [error, setError] = useState(""),
    [logged, setLogged] = useState(false),
    [busy, setBusy] = useState(false),
    [content, setContent] = useState<SiteContent>(publicContent),
    [productContent, setProductContent] = useState<ProductContent>(publicProductContent),
    [tab, setTab] = useState<"orders" | "website" | "products" | "lithophane" | "sales" | "display" | "delivery" | "models" | "inventory" | "product3d" | "reviews" | "nda">("products"),
    [saved, setSaved] = useState("");
  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (requestedTab === "nda" || requestedTab === "orders" || requestedTab === "reviews" || requestedTab === "products" || requestedTab === "website") {
      setTab(requestedTab);
    }
  }, [searchParams]);
  async function load() {
    try {
      if (key) {
        const response = await fetch("/.netlify/functions/shop-admin-session", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key})});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Sign-in failed.");
        setKey("");
      }
      const [orderData, contentData, productData] = await Promise.allSettled([
        api("list", {}, { Authorization: "Bearer " + key }),
        api("get-content", {}, { Authorization: "Bearer " + key }),
        api("get-product-content", {}, { Authorization: "Bearer " + key }),
      ]);
      if (orderData.status === "fulfilled") setOrders(orderData.value.orders);
      if (contentData.status === "fulfilled") setContent(contentData.value.siteContent);
      if (productData.status === "fulfilled") setProductContent(productData.value.productContent);
      setLogged(true);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    void fetch("/.netlify/functions/shop-admin-session", {cache:"no-store"}).then(r=>r.json()).then(session=>{if(session.authenticated) void load();}).catch(()=>{});
  }, []);
  async function saveWebsite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const dollars = (name: string) => Math.round(Number(form.get(name)) * 100);
    const next: SiteContent = {
      ...content,
      fdmStartingPriceCents: dollars("fdmStartingPrice"),
      resinStartingPriceCents: dollars("resinStartingPrice"),
      cadHourlyRateCents: dollars("cadHourlyRate"),
      scanningHourlyRateCents: dollars("scanningHourlyRate"),
      fdmBuildVolume: String(form.get("fdmBuildVolume") || ""),
      resinBuildVolume: String(form.get("resinBuildVolume") || ""),
      productionTime: String(form.get("productionTime") || ""),
      shippingMessage: String(form.get("shippingMessage") || ""),
    };
    setBusy(true);
    setSaved("");
    try {
      const data = await api(
        "save-content",
        { siteContent: next },
        { Authorization: "Bearer " + key },
      );
      setContent(data.siteContent);
      setSaved("Website settings saved. Refresh the public page to see the update.");
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function update(event: FormEvent<HTMLFormElement>, order: Order) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await api(
        "update",
        {
          id: order.id,
          revision: order.revision,
          action: form.get("action"),
          note: form.get("note"),
        },
        { Authorization: "Bearer " + key },
      );
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageIntro
        eyebrow="PRIVATE / STUDIO ADMINISTRATION"
        title="Studio control panel."
        description="Add and edit products, organize collections, manage sales and update website details."
      />
      <section className="section">
        <div className="container">
          {!logged ? (
            <form
              className="quote-form narrow"
              onSubmit={(e) => {
                e.preventDefault();
                void load();
              }}
            >
              <label>
                Administrator key
                <input
                  type="password"
                  required
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  autoComplete="off"
                />
              </label>
              <button className="button">Open control panel</button>
            </form>
          ) : (
            <>
              <div className="note-panel" style={{ marginBottom: 24 }}>
                <div className="button-row"><h2>Shopping analytics</h2><button className="text-link" onClick={async()=>{await fetch("/.netlify/functions/shop-admin-session?action=logout",{method:"POST"});setLogged(false);setKey("");}}>Sign out</button></div>
                <label><input type="checkbox" checked={excludeTests} onChange={event => { setExcludeTests(event.target.checked); setAnalyticsTestMode(event.target.checked); }} /> Exclude my test visits and checkouts on this browser</label>
                <p className="small">Enable before checking your own shop. Refresh the shop afterwards. This applies to this browser only and does not hide customer visits or prevent ordering.</p>
                <a className="text-link" href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer">Open Google Analytics ↗</a>
              </div>
              <div className="studio-admin-workspace"><div className="shop-admin-tabs studio-admin-sidebar" role="navigation" aria-label="Administration sections">
                <button className={tab === "inventory" ? "button" : "button button-dark"} aria-pressed={tab === "inventory"} onClick={()=>setTab("inventory")}>Inventory</button>
                <button aria-pressed={tab === "delivery"} className={tab === "delivery" ? "button" : "button button-dark"} onClick={() => setTab("delivery")}>Pricing & delivery</button>
                <button aria-pressed={tab === "orders"} className={tab === "orders" ? "button" : "button button-dark"} onClick={() => setTab("orders")}>Orders</button>
                <button aria-pressed={tab === "website"} className={tab === "website" ? "button" : "button button-dark"} onClick={() => setTab("website")}>Website settings</button>
                <button className="button" aria-pressed={tab === "product3d"} onClick={()=>setTab("product3d")}>Product 3D previews</button>
                <button aria-pressed={tab === "models"} className={tab === "models" ? "button" : "button button-dark"} onClick={() => setTab("models")}>Model discovery</button>
                <button aria-pressed={tab === "display"} className={tab === "display" ? "button" : "button button-dark"} onClick={() => setTab("display")}>Shop display</button>
                <button aria-pressed={tab === "products"} className={tab === "products" ? "button" : "button button-dark"} onClick={() => setTab("products")}>Products & collections</button>
                <button aria-pressed={tab === "sales"} className={tab === "sales" ? "button" : "button button-dark"} onClick={() => setTab("sales")}>Sales</button>
                <button aria-pressed={tab === "reviews"} className={tab === "reviews" ? "button" : "button button-dark"} onClick={() => setTab("reviews")}>Reviews</button>
                <button aria-pressed={tab === "nda"} className={tab === "nda" ? "button" : "button button-dark"} onClick={() => setTab("nda")}>NDAs (Send &amp; Vault)</button>
                <button aria-pressed={tab === "lithophane"} className={tab === "lithophane" ? "button" : "button button-dark"} onClick={() => setTab("lithophane")}>Lithophane product</button>
                <button
                  className="button button-dark"
                  onClick={async () => {
                    await fetch("/.netlify/functions/shop-admin-session?action=logout",{method:"POST"});
                    setKey("");
                    setOrders([]);
                    setLogged(false);
                  }}
                >
                  Sign out
                </button>
              </div>
              <div className="studio-admin-main">{tab === "orders" && <>
              <button className="text-link" onClick={load}>Refresh orders</button>
              {!orders.length && <p>No legacy orders yet. New Shopify orders appear in Shopify Admin.</p>}
              {orders.map((order) => (
                <article className="shop-admin-order" key={order.id}>
                  <h2>{order.number}</h2>
                  <p>
                    {new Date(order.createdAt).toLocaleString("en-CA")} ·{" "}
                    {order.testMode ? "TEST" : "LIVE"}
                  </p>
                  <OrderSummary order={order} />
                  <p>
                    {order.customer.name} · {order.customer.email} ·{" "}
                    {order.customer.phone}
                  </p>
                  {order.address && (
                    <p>
                      {order.address.street}, {order.address.city},{" "}
                      {order.address.postal}
                    </p>
                  )}
                  <p>Special request: {order.customRequest || order.notes || "None — standard print, similar colours to photo"}</p>
                  <p>Owner email: {order.ownerNotification?.status || "Not queued (older order)"}</p>
                  {order.ownerNotification && ["Needs retry", "Pending", "Sending"].includes(order.ownerNotification.status) && <button type="button" className="text-link" onClick={async () => {
                    try { await api("retry-email", {id: order.id}, {Authorization: "Bearer " + key}); await load(); }
                    catch (e) {setError((e as Error).message);}
                  }}>Retry owner notification</button>}
                  <details><summary>Order email preview</summary><pre style={{whiteSpace:"pre-wrap", overflowWrap:"anywhere"}}>{order.notificationPreview}</pre></details>
                  <p>
                    Details: {order.detailsStatus} · Delivery:{" "}
                    {order.deliveryStatus}
                  </p>
                  <form
                    className="shop-admin-actions"
                    onSubmit={(event) => update(event, order)}
                  >
                    <label>
                      Action
                      <select name="action">
                        <option value="confirm-details">
                          Approve request at the displayed total
                        </option>
                        {order.fulfillment === "delivery" && (
                          <option value="approve-delivery">
                            Confirm address within 50 km delivery area
                          </option>
                        )}
                        <option value="confirm-payment">
                          Confirm e-Transfer received in bank
                        </option>
                        <option value="start-production">
                          Start production
                        </option>
                        <option value="ready">
                          Mark ready for pickup / delivery
                        </option>
                        <option value="complete">
                          Mark collected / delivered
                        </option>
                        <option value="cancel">Cancel unpaid order</option>
                      </select>
                    </label>
                    <label>
                      Verification / fulfillment note
                      <input
                        name="note"
                        required
                        maxLength={300}
                        placeholder="Bank receipt reference or confirmed details"
                      />
                    </label>
                    <button className="button" disabled={busy}>
                      Save verified update
                    </button>
                  </form>
                  <details>
                    <summary>Order history</summary>
                    {order.history.map((entry, i) => (
                      <p key={i}>
                        {entry.at} · {entry.action} {entry.note}
                      </p>
                    ))}
                  </details>
                </article>
              ))}</>}
              {tab === "website" && (
                <form className="quote-form shop-admin-settings" onSubmit={saveWebsite} key={JSON.stringify(content)}>
                  <div className="section-heading"><div><p className="eyebrow">PUBLIC WEBSITE SETTINGS</p><h2>Services and shop details</h2></div><p>These values are stored securely in Netlify and appear after the next page refresh.</p></div>
                  <div className="shop-admin-field-grid">
                    <label>FDM minimum job price (CAD)<input name="fdmStartingPrice" type="number" min="0" step="0.01" required defaultValue={(content.fdmStartingPriceCents / 100).toFixed(2)} /></label>
                    <label>Resin minimum job price (CAD)<input name="resinStartingPrice" type="number" min="0" step="0.01" required defaultValue={(content.resinStartingPriceCents / 100).toFixed(2)} /></label>
                    <label>CAD hourly rate (CAD)<input name="cadHourlyRate" type="number" min="0" step="0.01" required defaultValue={(content.cadHourlyRateCents / 100).toFixed(2)} /></label>
                    <label>Scanning hourly rate (CAD)<input name="scanningHourlyRate" type="number" min="0" step="0.01" required defaultValue={(content.scanningHourlyRateCents / 100).toFixed(2)} /></label>
                    <label>FDM maximum build volume<input name="fdmBuildVolume" maxLength={160} required defaultValue={content.fdmBuildVolume} /></label>
                    <label>Resin maximum build volume<input name="resinBuildVolume" maxLength={160} required defaultValue={content.resinBuildVolume} /></label>
                    <label>Production timing<input name="productionTime" maxLength={160} required defaultValue={content.productionTime} /></label>
                  </div>
                  <label>Shipping message<input name="shippingMessage" maxLength={160} required defaultValue={content.shippingMessage} /></label>
                  <button className="button" disabled={busy}>{busy ? "Saving…" : "Save website settings"}</button>
                  {saved && <p role="status">{saved}</p>}
                </form>
              )}
              {tab === "product3d" && <Suspense fallback={<p>Loading 3D controls…</p>}><Product3DAdmin adminKey={key}/></Suspense>}
              {tab === "inventory" && <Suspense fallback={<p>Loading inventory…</p>}><InventoryAdmin/></Suspense>}
              {tab === "models" && <ModelDiscoveryAdmin />}
              {tab === "products" && <Suspense fallback={<p>Loading product editor...</p>}><ProductManager /></Suspense>}
              {tab === "lithophane" && (
                <LithophaneAdmin
                  adminKey={key}
                  initial={productContent["lithophane-table-lamp"]}
                  onSaved={(value) => setProductContent({ ...productContent, "lithophane-table-lamp": value })}
                />
              )}
              {tab === "delivery" && <Suspense fallback={<p>Loading pricing controls…</p>}><DeliveryAdmin /></Suspense>}
              {tab === "sales" && <SaleAdmin adminKey={key} />}
              {tab === "reviews" && <Suspense fallback={<p>Loading reviews…</p>}><ReviewsAdmin adminKey={key} /></Suspense>}
              {tab === "nda" && <Suspense fallback={<p>Loading NDA Studio &amp; Vault…</p>}><NdaAdminPanel /></Suspense>}
              {tab === "display" && <ShopDisplayAdmin adminKey={key} />}</div></div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </section>
    </>
  );
}

