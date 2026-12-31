import { StockStatus } from "./StockStatus";
import { trackShopInteraction } from "./Analytics";
import { DragEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type CatalogProduct } from "../data/catalog";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { useCart, money, type CartBatchEntry } from "./Cart";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { uploadPhoto } from "./LithophaneProduct";
import { consumeVisualizerHandoff } from "../lib/photoHandoff";
import {
  computePhotoHolderSavingsCents,
  computePhotoHolderTotalCents,
  PHOTO_HOLDER_ADDON_SKU,
  PHOTO_HOLDER_GROUP_ID,
  PHOTO_HOLDER_MAX_QTY,
  PHOTO_HOLDER_PACK3_SKU,
} from "../lib/photoHolderPricing";
import frames from "../../commerce/photo-frames-source.json";

export type PhotoPrintGuide = {
  heading?: string;
  label: string;
  sizeNote: string;
  cropNote: string;
  attributeSummary: string;
};

export type PhotoNameplateOption = {
  label: string;
  placeholder: string;
  maxLength: number;
  attributeKey?: string;
};

type PhotoVariantOption = {
  id: string;
  label: string;
  priceCents: number;
};

const VALID_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export function PhotoPrintOrder({
  productId,
  handoffProductId,
  variants,
  variantLabel,
  onVariantChange,
  colorOptions,
  onColorSelect,
  photoGuide,
  maxPhotos = 1,
  nameplateOption,
}: {
  productId: string;
  handoffProductId?: string;
  variants?: PhotoVariantOption[];
  variantLabel?: string;
  onVariantChange?: (id: string) => void;
  colorOptions?: CatalogProduct["colorOptions"];
  onColorSelect?: (imageIndex: number | undefined, hex: string) => void;
  photoGuide?: PhotoPrintGuide;
  maxPhotos?: number;
  nameplateOption?: PhotoNameplateOption;
}) {
  const { add, remainingFor } = useCart();
  const available = remainingFor(productId);
  const slotCount = Math.max(1, Math.min(5, maxPhotos));
  const colors = colorOptions || [];
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const activeColor = colors[selectedColorIdx] || colors[0];
  const [files, setFiles] = useState<(File | null)[]>([null, null, null, null, null]);
  const [previews, setPreviews] = useState<string[]>(["", "", "", "", ""]);
  const [previewUnavailable, setPreviewUnavailable] = useState<boolean[]>([false, false, false, false, false]);
  const [nameplateText, setNameplateText] = useState("");
  const [handoffBanner, setHandoffBanner] = useState("");
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const urls = files.map(f => (f ? URL.createObjectURL(f) : ""));
    setPreviews(urls);
    return () => {
      urls.forEach(u => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [files]);

  useEffect(() => {
    setSelectedColorIdx(0);
  }, [handoffProductId]);

  useEffect(() => {
    setAdded(false);
    setError("");
  }, [productId]);

  // Hydrate photo(s) & custom nameplate text when handed off from /shop/valentine-special/ Photo Visualizer!
  useEffect(() => {
    let active = true;
    const lookupId = handoffProductId || productId;
    void consumeVisualizerHandoff(lookupId).then(handoff => {
      if (!active || !handoff) return;
      if (handoff.files && handoff.files.length > 0) {
        setFiles(prev => {
          const next = [...prev];
          handoff.files.slice(0, 5).forEach((f, idx) => {
            next[idx] = f;
          });
          return next;
        });
      }
      if (handoff.captionText) {
        if (nameplateOption) setNameplateText(handoff.captionText.slice(0, nameplateOption.maxLength));
        else setNote(prev => prev || `Nameplate / caption: ${handoff.captionText}`);
      }
      const parts: string[] = [];
      if (handoff.files?.length) parts.push(`${handoff.files.length} previewed photo${handoff.files.length > 1 ? "s" : ""}`);
      if (handoff.captionText) parts.push(`custom text "${handoff.captionText}"`);
      if (parts.length) {
        setHandoffBanner(`✓ Carried over your ${parts.join(" & ")} from the Live Photo Visualizer!`);
      }
    });
    return () => {
      active = false;
    };
  }, [handoffProductId]);

  const chooseSlot = (slotIdx: number, candidate?: File) => {
    setAdded(false);
    setError("");
    setPreviewUnavailable(prev => prev.map((v, i) => (i === slotIdx ? false : v)));
    if (!candidate) {
      setFiles(prev => prev.map((f, i) => (i === slotIdx ? null : f)));
      return;
    }
    if (!VALID_PHOTO_TYPES.includes(candidate.type.toLowerCase())) {
      setError("Choose a JPG, PNG, WebP or HEIC photo.");
      return;
    }
    if (candidate.size === 0 || candidate.size > 25 * 1024 * 1024) {
      setError("Choose a photo between 1 byte and 25 MB.");
      return;
    }
    setFiles(prev => prev.map((f, i) => (i === slotIdx ? candidate : f)));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || available < 1) return;
    const activeFiles = files.slice(0, slotCount).filter((f): f is File => Boolean(f));
    if (!files[0] || activeFiles.length === 0) {
      setError("Please upload a photo above before adding this personalized item to your cart.");
      const firstInput = document.querySelector<HTMLInputElement>("#product-purchase-form .photo-print-file input[type='file']");
      firstInput?.closest(".photo-print-slot-group")?.scrollIntoView({ behavior: "smooth", block: "center" });
      firstInput?.focus();
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(20, available)) {
      setError(`Choose a quantity between 1 and ${Math.min(20, available)}.`);
      return;
    }
    setBusy(true);
    setProgress(0);
    setError("");
    setAdded(false);
    try {
      const uploadedList: { referenceUrl: string; name: string }[] = [];
      for (let i = 0; i < activeFiles.length; i++) {
        const uploaded = await uploadPhoto(activeFiles[i], pct => {
          setProgress(Math.round((i * 100 + pct) / activeFiles.length));
        });
        uploadedList.push(uploaded);
      }
      trackShopInteraction("personalization_upload", { item_id: productId });

      const extraPhotos = uploadedList.slice(1).map((u, idx) => ({
        key: `Personalization photo ${idx + 2}`,
        value: new URL(u.referenceUrl, window.location.origin).href,
      }));
      const trimmedNameplate = nameplateText.trim();
      const attributes = [
        ...(activeColor ? [{ key: "Colour", value: activeColor.spoolName }] : []),
        { key: "Personalization photo", value: new URL(uploadedList[0].referenceUrl, window.location.origin).href },
        ...extraPhotos,
        { key: "Original filename", value: uploadedList.map(u => u.name).join(", ") },
        {
          key: "Included photo print",
          value:
            photoGuide?.attributeSummary ||
            `One ${frames.photoPrint.widthInches} × ${frames.photoPrint.heightInches} inch photo printed, trimmed and fitted per holder`,
        },
        ...(slotCount > 1
          ? [
              {
                key: "Uploaded photo count",
                value:
                  uploadedList.length === 1
                    ? `1 photo uploaded (repeat across all ${slotCount} slots unless noted)`
                    : `${uploadedList.length} of ${slotCount} distinct photos uploaded`,
              },
            ]
          : []),
        ...(nameplateOption
          ? [
              {
                key: nameplateOption.attributeKey || "Custom nameplate text",
                value: trimmedNameplate || "Blank plaque (no custom text)",
              },
            ]
          : []),
        ...(note.trim() ? [{ key: "Photo instructions", value: note.trim().slice(0, 500) }] : []),
      ];
      if (!add(productId, quantity, attributes)) {
        throw new Error("Unable to add this quantity. Check your cart; the requested quantity is no longer available.");
      }
      setAdded(true);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="product-purchase-form" className="photo-print-order" onSubmit={submit} noValidate>
      <div className="photo-print-steps" aria-label="How to personalize">
        <span>① Choose your option</span>
        <span>② Upload {slotCount > 1 ? `1–${slotCount} photos` : "your photo"}</span>
        <span>③ We print &amp; fit</span>
      </div>

      {handoffBanner && (
        <div className="shop-added-confirmation" role="status" style={{ marginBottom: "0.75rem" }}>
          <strong>{handoffBanner}</strong>
        </div>
      )}

      {variants && variants.length > 0 && onVariantChange && (
        <label className="shop-variant-select">
          {variantLabel || "Style option"}
          <select
            value={productId}
            disabled={busy}
            onChange={event => {
              onVariantChange(event.target.value);
              if (activeColor) onColorSelect?.(activeColor.imageIndex, activeColor.hex);
            }}
          >
            {variants.map(option => (
              <option key={option.id} value={option.id}>
                {option.label} — ${(option.priceCents / 100).toFixed(2)} CAD
              </option>
            ))}
          </select>
        </label>
      )}

      {colors.length > 0 && activeColor && (
        <fieldset className="shop-color-picker">
          <legend>
            Colour: <strong>{activeColor.label}</strong>
          </legend>
          <div className="shop-color-swatches" role="group" aria-label="Choose matte colour">
            {colors.map((opt, idx) => {
              const isSelected = idx === selectedColorIdx;
              return (
                <button
                  type="button"
                  key={opt.label}
                  className={`shop-color-swatch${isSelected ? " is-selected" : ""}`}
                  aria-pressed={isSelected}
                  aria-label={opt.label}
                  title={`${opt.label} (${opt.spoolName})`}
                  disabled={busy}
                  onClick={() => {
                    setSelectedColorIdx(idx);
                    setAdded(false);
                    onColorSelect?.(opt.imageIndex, opt.hex);
                    trackShopInteraction("select_variant", { item_id: `${handoffProductId || productId}:${opt.label}` });
                  }}
                >
                  <span className="shop-color-dot" style={{ background: opt.hex }} aria-hidden="true">
                    {opt.accentHex && <span className="shop-color-dot-accent" style={{ background: opt.accentHex }} />}
                  </span>
                  <span className="shop-color-label">{opt.label}</span>
                </button>
              );
            })}
          </div>
          <p className="shop-color-spool-note">
            Selected finish: <strong>{activeColor.spoolName}</strong> · Tap any shade to preview that colourway.
          </p>
        </fieldset>
      )}

      <strong>{photoGuide?.heading || "One photo print included"}</strong>
      {photoGuide ? (
        <div className="photo-print-size-guide">
          <figcaption>
            <strong>{photoGuide.label}</strong>
            <span>{photoGuide.sizeNote}</span>
            <small>{photoGuide.cropNote}</small>
          </figcaption>
        </div>
      ) : (
        <figure className="photo-print-size-guide">
          <svg viewBox="0 0 240 190" role="img" aria-label={`Square photo: ${frames.photoPrint.widthInches} by ${frames.photoPrint.heightInches} inches. Diagram not to scale.`}>
            <rect x="60" y="48" width="120" height="120" rx="4" fill="currentColor" fillOpacity=".06" stroke="currentColor" strokeWidth="2" />
            <path d="M60 34H180 M60 29V39 M180 29V39 M44 48V168 M39 48H49 M39 168H49" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <text x="120" y="22" textAnchor="middle">{frames.photoPrint.widthInches} inches</text>
            <text x="27" y="108" textAnchor="middle" transform="rotate(-90 27 108)">{frames.photoPrint.heightInches} inches</text>
            <text x="120" y="106" textAnchor="middle">Your photo</text>
            <text x="120" y="126" textAnchor="middle" fontSize="12">Square print</text>
          </svg>
          <figcaption>
            <strong>{frames.photoPrint.widthInches} × {frames.photoPrint.heightInches} inch photo</strong>
            <span>{frames.photoPrint.widthMm} × {frames.photoPrint.heightMm} mm · printed &amp; fitted</span>
            <small>Photo size, not holder size. Diagram not to scale.</small>
          </figcaption>
        </figure>
      )}

      <p className="small">
        Upload the original photo{slotCount > 1 ? "s" : ""}. We crop, print, and fit {slotCount > 1 ? `all ${slotCount} prints` : "it"} in Edmonton before shipping.
      </p>

      {Array.from({ length: slotCount }).map((_, slotIdx) => {
        const currentFile = files[slotIdx];
        const preview = previews[slotIdx];
        const unavailable = previewUnavailable[slotIdx];
        const isFirst = slotIdx === 0;
        const labelText =
          slotCount === 1
            ? "Your photo"
            : isFirst
              ? `Photo 1 (required${currentFile ? ` · ${currentFile.name}` : ` — reused for remaining windows if Photos 2–${slotCount} are left blank`})`
              : `Photo ${slotIdx + 1} (optional${currentFile ? ` · ${currentFile.name}` : ` — distinct photo for slot #${slotIdx + 1}`})`;

        return (
          <div key={slotIdx} className="photo-print-slot-group">
            <label className="photo-print-file">
              {labelText}
              <input
                type="file"
                required={isFirst && !currentFile}
                disabled={busy}
                accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif"
                onChange={event => chooseSlot(slotIdx, event.target.files?.[0])}
              />
              <small>
                {currentFile
                  ? `✓ Selected: ${currentFile.name} (tap to replace)`
                  : isFirst
                    ? "JPG, PNG, WebP or HEIC · up to 25 MB"
                    : "Optional · leave blank to reuse Photo 1"}
              </small>
            </label>
            {preview && !unavailable && (
              <figure className="photo-print-preview">
                <img
                  src={preview}
                  onError={() => setPreviewUnavailable(prev => prev.map((v, i) => (i === slotIdx ? true : v)))}
                  alt={`Selected photo ${slotIdx + 1}; final crop may differ`}
                />
                <figcaption>
                  {slotCount > 1 ? `Photo ${slotIdx + 1}` : "Selected photo"} · final crop may differ
                </figcaption>
              </figure>
            )}
            {unavailable && (
              <p className="small">Photo selected. This browser cannot display its preview, but you can still upload it.</p>
            )}
          </div>
        );
      })}

      {nameplateOption && (
        <label className="shop-custom-text-field">
          <span>
            {nameplateOption.label}{" "}
            <small className="shop-char-count">
              {nameplateText.length} / {nameplateOption.maxLength}
            </small>
          </span>
          <input
            type="text"
            maxLength={nameplateOption.maxLength}
            disabled={busy}
            value={nameplateText}
            placeholder={nameplateOption.placeholder}
            onChange={e => {
              setNameplateText(e.target.value);
              setAdded(false);
            }}
          />
        </label>
      )}

      <label>
        Photo instructions (optional)
        <textarea
          rows={2}
          maxLength={500}
          disabled={busy}
          value={note}
          onChange={event => setNote(event.target.value)}
          placeholder={colors.length > 0 ? "Keep both faces in the crop, or add any special framing note." : "Keep both faces in the crop, or specify preferred frame shade."}
        />
      </label>

      <StockStatus ids={[productId]} />
      <label>
        Quantity
        <input
          type="number"
          min="1"
          max={Math.max(1, Math.min(20, available))}
          step="1"
          required
          disabled={busy}
          value={quantity}
          onChange={event => {
            setQuantity(Number(event.target.value));
            setAdded(false);
          }}
        />
      </label>
      <p className="small">Multiple copies use the same uploaded photo set. To order another photo set, add another personalized item separately.</p>
      {busy && (
        <div className="photo-upload-progress" role="progressbar" aria-label="Attaching your photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <span style={{ width: `${progress}%` }} />
          <strong>Attaching your photo{slotCount > 1 ? "(s)" : ""}… {progress}%</strong>
        </div>
      )}
      {error && <p className="shop-checkout-error" role="alert">{error}</p>}
      <button className="button" disabled={busy || available < 1} type="submit">
        {busy ? "Uploading photo…" : "Personalize & add to cart"}
      </button>
      {added && (
        <div className="shop-added-confirmation" role="status">
          <strong>Photo{files.slice(0, slotCount).filter(Boolean).length > 1 ? "s" : ""} attached · added to cart</strong>
          <Link to="/shop/cart">View cart →</Link>
        </div>
      )}
      <p className="small">Your photo is attached to your order through a private, unlisted production reference. Personalized orders are excluded from change-of-mind returns.</p>
    </form>
  );
}

export function PhotoMixPackOrder({
  product,
  onPreview,
  initialDesignId,
  activePreviewId,
}: {
  product: CatalogProduct;
  onPreview: (id: string) => void;
  initialDesignId?: string;
  activePreviewId?: string;
}) {
  const { products } = useLiveCatalog();
  const { items, addBatch, remainingFor } = useCart();
  const { priceFor } = useShopifyCatalog();

  const cfg = product.mixPackConfig || {};
  const unitSingular = cfg.unitSingular || "holder";
  const unitPlural = cfg.unitPlural || "holders";
  const attributeKey = cfg.attributeKey || "Holder designs";
  const offers = product.bundleOffers || [];
  const designs = product.groupedDesigns || [];
  const addonCfg = product.addonPricing;
  const maxQty = addonCfg?.maxQuantity || PHOTO_HOLDER_MAX_QTY;
  const addonSku = addonCfg?.sku || PHOTO_HOLDER_ADDON_SKU;
  const pack3Offer = offers.find((o) => o.quantity === 3) || offers[0];
  const pack3Sku = pack3Offer?.sku || PHOTO_HOLDER_PACK3_SKU;

  const [choices, setChoices] = useState<Record<string, number>>(() =>
    initialDesignId && designs.some((d) => d.id === initialDesignId)
      ? { [initialDesignId]: 1 }
      : {},
  );
  const [photoMode, setPhotoMode] = useState<"same" | "different">("same");
  const [slotFiles, setSlotFiles] = useState<Record<number, File | null>>({});
  const [slotPreviews, setSlotPreviews] = useState<Record<number, string>>({});
  const [draggingSlot, setDraggingSlot] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const [inlinePreviewDesignId, setInlinePreviewDesignId] = useState<string | null>(null);
  const [inlinePhotoIdx, setInlinePhotoIdx] = useState(0);
  const [inlineTouchStartX, setInlineTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    setChoices(
      initialDesignId && designs.some((d) => d.id === initialDesignId)
        ? { [initialDesignId]: 1 }
        : {},
    );
    setInlinePreviewDesignId(null);
    setInlinePhotoIdx(0);
    setAdded(false);
    setError("");
  }, [initialDesignId]);

  useEffect(() => {
    const urls: Record<number, string> = {};
    for (const [k, f] of Object.entries(slotFiles)) {
      if (f) urls[Number(k)] = URL.createObjectURL(f);
    }
    setSlotPreviews(urls);
    return () => {
      Object.values(urls).forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [slotFiles]);

  const selectedSlots = useMemo(() => {
    const list: { index: number; designId: string; optionId: string; label: string }[] = [];
    for (const design of designs) {
      const qty = choices[design.id] || 0;
      const optionId = design.optionIds[0] || design.id;
      for (let i = 0; i < qty; i++) {
        list.push({
          index: list.length,
          designId: design.id,
          optionId,
          label: design.label,
        });
      }
    }
    return list;
  }, [designs, choices]);

  const totalSelected = selectedSlots.length;

  useEffect(() => {
    if (totalSelected <= 1 && photoMode !== "same") {
      setPhotoMode("same");
    }
  }, [totalSelected, photoMode]);

  const basePhotoHolderIds = useMemo(
    () =>
      new Set(
        products
          .filter(
            (p) =>
              "listingGroup" in p &&
              p.listingGroup === PHOTO_HOLDER_GROUP_ID &&
              !p.purchaseOnly &&
              !("variantOf" in p),
          )
          .map((p) => p.id),
      ),
    [products],
  );

  const hasCartAnchor = useMemo(
    () =>
      items.some(
        (item) =>
          item.quantity > 0 &&
          (item.id === pack3Sku || basePhotoHolderIds.has(item.id)),
      ),
    [items, pack3Sku, basePhotoHolderIds],
  );

  const firstSingleProd =
    products.find((p) => p.id === selectedSlots[0]?.optionId) ||
    products.find((p) => p.id === designs[0]?.optionIds[0]);
  const pack3Prod = products.find((p) => p.id === pack3Sku);
  const addonProd = products.find((p) => p.id === addonSku);

  const singlePriceCents = firstSingleProd
    ? priceFor(firstSingleProd.id, firstSingleProd.priceCents)
    : priceFor(product.id, product.priceCents);
  const pack3PriceCents = pack3Prod
    ? priceFor(pack3Prod.id, pack3Prod.priceCents)
    : 3499;
  const addonPriceCents = addonProd
    ? priceFor(addonProd.id, addonProd.priceCents)
    : addonCfg?.extraPriceCents || 900;

  const standardTotalCents = computePhotoHolderTotalCents(
    totalSelected,
    singlePriceCents,
    pack3PriceCents,
    addonPriceCents,
  );
  const effectiveTotalCents =
    totalSelected === 0
      ? 0
      : hasCartAnchor
        ? totalSelected * addonPriceCents
        : standardTotalCents;
  const savingsCents = hasCartAnchor
    ? Math.max(0, totalSelected * singlePriceCents - effectiveTotalCents)
    : computePhotoHolderSavingsCents(
        totalSelected,
        singlePriceCents,
        pack3PriceCents,
        addonPriceCents,
      );
  const perHolderCents =
    totalSelected > 0 ? Math.round(effectiveTotalCents / totalSelected) : singlePriceCents;
  const step3DeltaCents = Math.max(0, pack3PriceCents - (singlePriceCents + addonPriceCents));

  const primaryFile = slotFiles[0] || null;
  const stockCheckIds =
    totalSelected === 0
      ? [designs[0]?.optionIds[0] || product.id]
      : hasCartAnchor
        ? [addonSku]
        : totalSelected === 1
          ? [selectedSlots[0].optionId]
          : totalSelected === 2
            ? [selectedSlots[0].optionId, addonSku]
            : totalSelected === 3
              ? [pack3Sku]
              : [pack3Sku, addonSku];
  const canFulfillStock = stockCheckIds.every((id) => remainingFor(id) >= 1);

  const updateChoice = (designId: string, nextVal: number, previewOptionId: string) => {
    setAdded(false);
    setError("");
    const current = choices[designId] || 0;
    const maxAllowed = maxQty - totalSelected + current;
    if (!Number.isInteger(nextVal) || nextVal < 0 || nextVal > maxAllowed) return;
    setChoices((prev) => {
      const next = { ...prev };
      if (nextVal === 0) delete next[designId];
      else next[designId] = nextVal;
      return next;
    });
    if (nextVal > current) {
      onPreview(previewOptionId);
      if (inlinePreviewDesignId && inlinePreviewDesignId !== designId) {
        setInlinePreviewDesignId(designId);
        setInlinePhotoIdx(0);
      }
    }
  };

  const pickFile = (slot: number, candidate?: File) => {
    setAdded(false);
    setError("");
    if (!candidate) {
      setSlotFiles((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      return;
    }
    if (!VALID_PHOTO_TYPES.includes(candidate.type.toLowerCase())) {
      setError("Choose a JPG, PNG, WebP or HEIC photo.");
      return;
    }
    if (candidate.size === 0 || candidate.size > 25 * 1024 * 1024) {
      setError("Choose a photo between 1 byte and 25 MB.");
      return;
    }
    setSlotFiles((prev) => ({ ...prev, [slot]: candidate }));
  };

  const handleDrop = (slot: number, event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDraggingSlot(null);
    if (busy) return;
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) pickFile(slot, dropped);
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (totalSelected < 1) {
      setError(`Choose at least 1 ${unitSingular} design before adding to cart.`);
      return;
    }
    if (!primaryFile) {
      setError("Upload your photo before adding to cart.");
      return;
    }
    if (!canFulfillStock) {
      setError("This quantity is currently out of stock.");
      return;
    }

    setBusy(true);
    setProgress(0);
    setError("");
    setAdded(false);
    try {
      const slotsToUpload: { slotIdx: number; file: File }[] = [];
      if (photoMode === "same" || totalSelected === 1) {
        slotsToUpload.push({ slotIdx: 0, file: primaryFile });
      } else {
        slotsToUpload.push({ slotIdx: 0, file: primaryFile });
        for (let i = 1; i < totalSelected; i++) {
          const f = slotFiles[i];
          if (f) slotsToUpload.push({ slotIdx: i, file: f });
        }
      }

      const uploadedBySlot = new Map<number, { referenceUrl: string; name: string }>();
      for (let i = 0; i < slotsToUpload.length; i++) {
        const entry = slotsToUpload[i];
        const uploaded = await uploadPhoto(entry.file, (pct) => {
          setProgress(Math.round((i * 100 + pct) / slotsToUpload.length));
        });
        uploadedBySlot.set(entry.slotIdx, uploaded);
      }

      const primaryUploaded = uploadedBySlot.get(0)!;
      const urlForSlot = (idx: number) => {
        const u = photoMode === "different" ? uploadedBySlot.get(idx) || primaryUploaded : primaryUploaded;
        return new URL(u.referenceUrl, window.location.origin).href;
      };
      const nameForSlot = (idx: number) => {
        const u = photoMode === "different" ? uploadedBySlot.get(idx) || primaryUploaded : primaryUploaded;
        return u.name;
      };

      const trimmedNote = note.trim().slice(0, 500);
      const printSizeLabel = `${frames.photoPrint.widthInches} × ${frames.photoPrint.heightInches} inch`;

      const buildAddonEntry = (
        slot: (typeof selectedSlots)[number],
        slotNumber: number,
      ): CartBatchEntry => ({
        id: addonSku,
        quantity: 1,
        attributes: [
          { key: "Design SKU", value: slot.optionId },
          { key: "Holder design", value: slot.label },
          { key: "Holder slot", value: `Holder #${slotNumber} of ${totalSelected}` },
          { key: "Personalization photo", value: urlForSlot(slotNumber - 1) },
          { key: "Original filename", value: nameForSlot(slotNumber - 1) },
          {
            key: "Included photo print",
            value: `One ${printSizeLabel} photo printed, trimmed and fitted`,
          },
          ...(trimmedNote ? [{ key: "Photo instructions", value: trimmedNote }] : []),
        ],
      });

      const summarizeSubset = (subset: typeof selectedSlots) => {
        const counts = new Map<string, number>();
        for (const s of subset) counts.set(s.label, (counts.get(s.label) || 0) + 1);
        return [...counts.entries()].map(([label, q]) => `${label} × ${q}`).join("; ");
      };

      const batchEntries: CartBatchEntry[] = [];

      if (hasCartAnchor) {
        selectedSlots.forEach((slot, idx) => {
          batchEntries.push(buildAddonEntry(slot, idx + 1));
        });
      } else if (totalSelected === 1) {
        batchEntries.push({
          id: selectedSlots[0].optionId,
          quantity: 1,
          attributes: [
            { key: "Personalization photo", value: urlForSlot(0) },
            { key: "Original filename", value: nameForSlot(0) },
            {
              key: "Included photo print",
              value: `One ${printSizeLabel} photo printed, trimmed and fitted per holder`,
            },
            ...(trimmedNote ? [{ key: "Photo instructions", value: trimmedNote }] : []),
          ],
        });
      } else if (totalSelected === 2) {
        batchEntries.push({
          id: selectedSlots[0].optionId,
          quantity: 1,
          attributes: [
            { key: "Holder slot", value: "Holder #1 of 2" },
            { key: "Personalization photo", value: urlForSlot(0) },
            { key: "Original filename", value: nameForSlot(0) },
            {
              key: "Included photo print",
              value: `One ${printSizeLabel} photo printed, trimmed and fitted`,
            },
            ...(trimmedNote ? [{ key: "Photo instructions", value: trimmedNote }] : []),
          ],
        });
        batchEntries.push(buildAddonEntry(selectedSlots[1], 2));
      } else {
        const baseThree = selectedSlots.slice(0, 3);
        const packPhotoUrls = [urlForSlot(0), urlForSlot(1), urlForSlot(2)];
        const uniquePackNames = [...new Set([nameForSlot(0), nameForSlot(1), nameForSlot(2)])];
        const distinctPhoto2 = packPhotoUrls[1] !== packPhotoUrls[0] ? packPhotoUrls[1] : null;
        const distinctPhoto3 =
          packPhotoUrls[2] !== packPhotoUrls[0] && packPhotoUrls[2] !== packPhotoUrls[1]
            ? packPhotoUrls[2]
            : null;
        const distinctCountInPack = 1 + (distinctPhoto2 ? 1 : 0) + (distinctPhoto3 ? 1 : 0);

        batchEntries.push({
          id: pack3Sku,
          quantity: 1,
          attributes: [
            {
              key: attributeKey,
              value:
                totalSelected > 3
                  ? `${summarizeSubset(baseThree)} (Holders #1–3 of ${totalSelected})`
                  : summarizeSubset(baseThree),
            },
            {
              key: "Pack size",
              value:
                totalSelected > 3
                  ? `3-pack base of ${totalSelected}-${unitSingular} set`
                  : `3 ${unitPlural}`,
            },
            { key: "Personalization photo", value: packPhotoUrls[0] },
            ...(distinctPhoto2 ? [{ key: "Personalization photo 2", value: distinctPhoto2 }] : []),
            ...(distinctPhoto3 ? [{ key: "Personalization photo 3", value: distinctPhoto3 }] : []),
            { key: "Original filename", value: uniquePackNames.join(", ") },
            {
              key: "Included photo print",
              value: `3 × (${printSizeLabel}) photos printed, trimmed and fitted (${distinctCountInPack === 1 ? "same photo in all 3" : `${distinctCountInPack} distinct photos`})`,
            },
            ...(trimmedNote ? [{ key: "Photo instructions", value: trimmedNote }] : []),
          ],
        });

        for (let i = 3; i < totalSelected; i++) {
          batchEntries.push(buildAddonEntry(selectedSlots[i], i + 1));
        }
      }

      trackShopInteraction("personalization_upload", { item_id: batchEntries[0].id });

      const noticeMsg = `${totalSelected} personalized photo ${totalSelected === 1 ? unitSingular : unitPlural} (${money(effectiveTotalCents)} CAD) added to cart.`;
      if (!addBatch(batchEntries, noticeMsg)) {
        throw new Error(
          "Unable to add this set. Check your cart; the requested quantity is no longer available.",
        );
      }
      setAdded(true);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const activeTier =
    totalSelected === 0 ? 0 : totalSelected === 1 ? 1 : totalSelected === 2 ? 2 : totalSelected === 3 ? 3 : 4;
  const visibleUploadSlots =
    photoMode === "different" && totalSelected > 1
      ? selectedSlots.map((slot, idx) => ({
          slotIdx: idx,
          title: `Holder #${idx + 1} — ${slot.label}`,
          required: idx === 0,
        }))
      : [
          {
            slotIdx: 0,
            title:
              totalSelected > 1
                ? `Your photo (printed for all ${totalSelected} holders)`
                : "Your photo (2.5 × 2.5 in print included)",
            required: true,
          },
        ];

  return (
    <form id="product-purchase-form" className="photo-print-order mix-pack-order" onSubmit={submit}>
      <div className="photo-print-steps" aria-label="How to personalize">
        <span>① Mix &amp; match 1–{maxQty} designs</span>
        <span>② Upload photo(s)</span>
        <span>③ We print, fit &amp; ship FREE</span>
      </div>

      {/* Interactive Deal Ladder */}
      <div className="photo-deal-ladder" role="region" aria-label="Mix and match bundle pricing">
        <div className={`photo-deal-tier ${activeTier === 1 ? "is-active" : ""}`}>
          <span className="photo-deal-qty">1 holder</span>
          <strong>{money(singlePriceCents)}</strong>
          <small>Free CA shipping</small>
        </div>
        <div className={`photo-deal-tier ${activeTier === 2 ? "is-active" : ""}`}>
          <span className="photo-deal-qty">2 holders</span>
          <strong>{money(singlePriceCents + addonPriceCents)}</strong>
          <small>Save {money(singlePriceCents - addonPriceCents)}</small>
        </div>
        <div className={`photo-deal-tier is-featured ${activeTier === 3 ? "is-active" : ""}`}>
          <span className="photo-deal-badge">★ Best Value</span>
          <span className="photo-deal-qty">3 holders</span>
          <strong>{money(pack3PriceCents)}</strong>
          <small>{money(Math.round(pack3PriceCents / 3))}/ea · Save {money(3 * singlePriceCents - pack3PriceCents)}</small>
        </div>
        <div className={`photo-deal-tier ${activeTier === 4 ? "is-active" : ""}`}>
          <span className="photo-deal-qty">4+ holders</span>
          <strong>+{money(addonPriceCents)}/ea</strong>
          <small>4 = {money(pack3PriceCents + addonPriceCents)} · 5 = {money(pack3PriceCents + 2 * addonPriceCents)}</small>
        </div>
      </div>

      {/* Live Contextual Savings / Upsell Nudge */}
      {hasCartAnchor ? (
        <div className="photo-deal-nudge is-unlocked" role="status" aria-live="polite">
          <strong>✓ Photo holder already in your cart!</strong> Every extra holder you add right now is just{" "}
          <strong>{money(addonPriceCents)} CAD</strong> each (free shipping stays unlocked).
        </div>
      ) : totalSelected === 0 ? (
        <div className="photo-deal-nudge" role="status" aria-live="polite">
          Tap <strong>+</strong> on any design below to build your set — pick 1, 2, 3, 4, 5 or up to {maxQty} holders.
        </div>
      ) : totalSelected === 1 ? (
        <div className="photo-deal-nudge" role="status" aria-live="polite">
          <strong>1 holder selected ({money(singlePriceCents)} CAD)</strong> · Add a 2nd for +{money(addonPriceCents)}, or grab any{" "}
          <strong>3 for {money(pack3PriceCents)}</strong> (save {money(3 * singlePriceCents - pack3PriceCents)}!).
        </div>
      ) : totalSelected === 2 ? (
        <div className="photo-deal-nudge is-gold" role="status" aria-live="polite">
          <strong>🔥 Only +{money(step3DeltaCents)} more to add a 3rd holder!</strong> Upgrade to 3 holders for{" "}
          <strong>{money(pack3PriceCents)} CAD</strong> ({money(Math.round(pack3PriceCents / 3))} each) instead of 2 for{" "}
          {money(singlePriceCents + addonPriceCents)}.
        </div>
      ) : totalSelected === 3 ? (
        <div className="photo-deal-nudge is-unlocked" role="status" aria-live="polite">
          <strong>✓ Best Value unlocked — 3 holders for {money(pack3PriceCents)} CAD</strong> (save {money(savingsCents)}!). Need 4, 5, or more? Every extra holder is just{" "}
          <strong>+{money(addonPriceCents)}</strong>.
        </div>
      ) : (
        <div className="photo-deal-nudge is-unlocked" role="status" aria-live="polite">
          <strong>
            ✓ {totalSelected} holders selected — {money(effectiveTotalCents)} CAD ({money(perHolderCents)} each)
          </strong>{" "}
          · You save <strong>{money(savingsCents)}</strong> + FREE tracked Canadian shipping!
        </div>
      )}

      {/* Step 1 — Mix & Match Any Quantity Design Picker */}
      <fieldset className="mix-pack-picker-fieldset">
        <div className="mix-pack-legend-row">
          <legend>
            Step 1 — Pick your designs ({totalSelected} selected{totalSelected > 0 ? ` · ${money(effectiveTotalCents)} CAD` : ""})
          </legend>
          {totalSelected > 0 && (
            <button
              type="button"
              className="text-link mix-pack-clear-btn"
              disabled={busy}
              onClick={() => {
                setChoices({});
                setAdded(false);
                setError("");
              }}
            >
              Clear all
            </button>
          )}
        </div>
        <div className="mix-pack-grid">
          {designs.map((design) => {
            const opt = products.find((p) => p.id === design.optionIds[0]) || products.find((p) => p.id === design.id);
            const previewOptionId = opt?.id || design.optionIds[0] || design.id;
            const qty = choices[design.id] || 0;
            const thumb = opt?.images?.[0]?.thumb || opt?.images?.[0]?.src;
            const shortLabel = design.label.replace(/\s+Personalized Photo Holder$/i, "").trim() || design.label;
            const isPreviewing = Boolean(
              activePreviewId &&
                (activePreviewId === design.id ||
                  activePreviewId === previewOptionId ||
                  design.optionIds.includes(activePreviewId)),
            );
            const previewImages = opt?.images || [];
            const isInlineOpen = inlinePreviewDesignId === design.id && previewImages.length > 0;
            const safePhotoIdx = previewImages.length ? Math.min(inlinePhotoIdx, previewImages.length - 1) : 0;
            const activeInlinePhoto = previewImages[safePhotoIdx];
            const sizeSummary = opt?.dimensions
              ?.replace(/^Holder body:\s*approximately\s*/i, "Approx. ")
              .replace(/^Holder body:\s*/i, "")
              .replace(/\.\s*The photo extends.*$/i, "")
              .trim();
            return (
              <div
                key={design.id}
                className={`mix-pack-card ${qty > 0 ? "is-selected" : ""} ${isPreviewing ? "is-previewing" : ""} ${isInlineOpen ? "is-inline-open" : ""}`}
              >
                <div className="mix-pack-card-main">
                  <button
                    type="button"
                    className="mix-pack-card-trigger"
                    aria-pressed={isPreviewing}
                    aria-expanded={isInlineOpen}
                    aria-label={`Preview ${shortLabel} photos${qty > 0 ? ` (${qty} selected)` : ""}`}
                    onClick={() => {
                      onPreview(previewOptionId);
                      setInlinePreviewDesignId((prev) => (prev === design.id ? null : design.id));
                      setInlinePhotoIdx(0);
                    }}
                  >
                    {thumb && (
                      <img
                        src={thumb}
                        alt=""
                        width={60}
                        height={60}
                        loading="lazy"
                      />
                    )}
                    <span className="mix-pack-card-info">
                      <strong>{shortLabel}</strong>
                      <span className="mix-pack-card-sub">
                        {qty > 0 ? (
                          isPreviewing ? (
                            <>
                              <span>{qty} selected</span>
                              <span className="mix-pack-preview-tag">Previewing</span>
                            </>
                          ) : (
                            <>
                              <span>{qty} selected</span>
                              <span className="mix-pack-card-hint">Tap to preview</span>
                            </>
                          )
                        ) : isPreviewing ? (
                          <span className="mix-pack-preview-tag">Previewing</span>
                        ) : (
                          "Tap to preview"
                        )}
                      </span>
                    </span>
                  </button>
                  <div className="mix-pack-stepper">
                    <button
                      type="button"
                      className="mix-pack-step-btn"
                      aria-label={`Remove one ${design.label}`}
                      disabled={busy || qty === 0}
                      onClick={() => updateChoice(design.id, qty - 1, previewOptionId)}
                    >
                      −
                    </button>
                    <span className="mix-pack-qty-val" aria-live="polite">
                      {qty}
                    </span>
                    <button
                      type="button"
                      className="mix-pack-step-btn"
                      aria-label={`Add one ${design.label}`}
                      disabled={busy || totalSelected >= maxQty}
                      onClick={() => updateChoice(design.id, qty + 1, previewOptionId)}
                    >
                      +
                    </button>
                  </div>
                </div>
                {isInlineOpen && activeInlinePhoto && (
                  <div
                    className="mix-pack-inline-preview"
                    role="region"
                    aria-label={`${shortLabel} photo preview`}
                  >
                    <div className="mix-pack-inline-preview-head">
                      <div>
                        <strong>{shortLabel}</strong>
                        {sizeSummary && <small>{sizeSummary}</small>}
                      </div>
                      <button
                        type="button"
                        className="mix-pack-inline-close"
                        onClick={() => setInlinePreviewDesignId(null)}
                        aria-label={`Close ${shortLabel} preview`}
                      >
                        Hide ×
                      </button>
                    </div>
                    <div
                      className="mix-pack-inline-stage"
                      onTouchStart={(e) => setInlineTouchStartX(e.touches[0].clientX)}
                      onTouchEnd={(e) => {
                        if (inlineTouchStartX !== null && previewImages.length > 1) {
                          const delta = e.changedTouches[0].clientX - inlineTouchStartX;
                          if (Math.abs(delta) > 40) {
                            setInlinePhotoIdx(
                              (safePhotoIdx + (delta < 0 ? 1 : -1) + previewImages.length) %
                                previewImages.length,
                            );
                          }
                        }
                        setInlineTouchStartX(null);
                      }}
                    >
                      <img
                        key={activeInlinePhoto.src}
                        src={activeInlinePhoto.src}
                        alt={activeInlinePhoto.alt || `${shortLabel} photo ${safePhotoIdx + 1}`}
                        loading="eager"
                      />
                      {previewImages.length > 1 && (
                        <>
                          <span className="mix-pack-inline-counter" aria-live="polite">
                            {safePhotoIdx + 1} / {previewImages.length}
                          </span>
                          <button
                            type="button"
                            className="mix-pack-inline-nav is-prev"
                            aria-label={`Previous ${shortLabel} photo`}
                            onClick={() =>
                              setInlinePhotoIdx(
                                (safePhotoIdx - 1 + previewImages.length) % previewImages.length,
                              )
                            }
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            className="mix-pack-inline-nav is-next"
                            aria-label={`Next ${shortLabel} photo`}
                            onClick={() =>
                              setInlinePhotoIdx((safePhotoIdx + 1) % previewImages.length)
                            }
                          >
                            ›
                          </button>
                        </>
                      )}
                    </div>
                    {previewImages.length > 1 && (
                      <div className="mix-pack-inline-thumbs" aria-label={`${shortLabel} angles`}>
                        {previewImages.map((img, idx) => (
                          <button
                            key={img.src}
                            type="button"
                            aria-label={`View ${shortLabel} photo ${idx + 1}`}
                            aria-pressed={safePhotoIdx === idx}
                            onClick={() => setInlinePhotoIdx(idx)}
                          >
                            <img src={img.thumb || img.src} alt="" width={48} height={48} loading="lazy" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      {/* Step 2 — Styled Drag-and-Drop Photo Upload */}
      <div className="photo-upload-section">
        <div className="photo-upload-header">
          <strong>
            Step 2 — Upload your photo{totalSelected > 1 && photoMode === "different" ? "s" : ""} (print included)
          </strong>
          <small>
            {frames.photoPrint.widthInches} × {frames.photoPrint.heightInches} in ({frames.photoPrint.widthMm} ×{" "}
            {frames.photoPrint.heightMm} mm) square print — cropped, printed &amp; fitted in Edmonton.
          </small>
        </div>

        {totalSelected > 1 && (
          <div className="photo-upload-mode" role="group" aria-label="Choose how to assign photos to holders">
            <button
              type="button"
              className={photoMode === "same" ? "is-active" : ""}
              aria-pressed={photoMode === "same"}
              disabled={busy}
              onClick={() => setPhotoMode("same")}
            >
              Same photo in all {totalSelected} holders
            </button>
            <button
              type="button"
              className={photoMode === "different" ? "is-active" : ""}
              aria-pressed={photoMode === "different"}
              disabled={busy}
              onClick={() => setPhotoMode("different")}
            >
              Different photo for each holder
            </button>
          </div>
        )}

        <div className="photo-dropzone-list">
          {visibleUploadSlots.map(({ slotIdx, title, required }) => {
            const currentFile = slotFiles[slotIdx] || null;
            const previewUrl = slotPreviews[slotIdx] || "";
            const isDragging = draggingSlot === slotIdx;
            return (
              <div key={slotIdx} className={`photo-dropzone-wrap ${currentFile ? "has-file" : ""}`}>
                <label
                  className={`photo-dropzone ${isDragging ? "is-dragging" : ""} ${currentFile ? "has-preview" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!busy) setDraggingSlot(slotIdx);
                  }}
                  onDragLeave={() => setDraggingSlot((prev) => (prev === slotIdx ? null : prev))}
                  onDrop={(e) => handleDrop(slotIdx, e)}
                >
                  <input
                    type="file"
                    required={required && !currentFile}
                    disabled={busy}
                    accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif"
                    onChange={(e) => pickFile(slotIdx, e.target.files?.[0])}
                  />
                  {previewUrl ? (
                    <div className="photo-dropzone-filled">
                      <img src={previewUrl} alt={`${title} preview`} width={84} height={84} />
                      <div className="photo-dropzone-meta">
                        <strong>{title}</strong>
                        <span>✓ {currentFile?.name}</span>
                        <small>Click or drop a new image to replace · Final crop fitted to 2.5 × 2.5 in</small>
                      </div>
                    </div>
                  ) : (
                    <div className="photo-dropzone-empty">
                      <span className="photo-dropzone-icon" aria-hidden="true">
                        ↑
                      </span>
                      <div>
                        <strong>{title}</strong>
                        <span>
                          {required
                            ? "Click to choose or drag & drop your photo"
                            : "Optional — leave blank to reuse Photo #1"}
                        </span>
                        <small>JPG, PNG, WebP or HEIC · up to 25 MB</small>
                      </div>
                    </div>
                  )}
                </label>
                {currentFile && !busy && (
                  <button
                    type="button"
                    className="text-link photo-dropzone-clear"
                    onClick={() => pickFile(slotIdx, undefined)}
                  >
                    Remove photo
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <label>
        Photo instructions (optional)
        <textarea
          rows={2}
          maxLength={500}
          disabled={busy}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            totalSelected > 1
              ? "Example: Keep both faces centered, or any special notes for specific holders."
              : "Keep both faces centered in the square crop, for example."
          }
        />
      </label>

      <StockStatus ids={stockCheckIds} />
      {busy && (
        <div
          className="photo-upload-progress"
          role="progressbar"
          aria-label="Attaching your photo"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <span style={{ width: `${progress}%` }} />
          <strong>Attaching your photo{photoMode === "different" && totalSelected > 1 ? "s" : ""}… {progress}%</strong>
        </div>
      )}
      {error && (
        <p className="shop-checkout-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button photo-mix-submit-btn"
        disabled={!primaryFile || totalSelected < 1 || busy || !canFulfillStock}
        type="submit"
      >
        {busy
          ? `Uploading photo… ${progress}%`
          : totalSelected < 1
            ? `Pick at least 1 ${unitSingular} design above`
            : !primaryFile
              ? `Upload photo to add ${totalSelected} ${totalSelected === 1 ? unitSingular : unitPlural} (${money(effectiveTotalCents)} CAD)`
              : `Personalize & add ${totalSelected} ${totalSelected === 1 ? unitSingular : unitPlural} — ${money(effectiveTotalCents)} CAD`}
      </button>
      {added && (
        <div className="shop-added-confirmation" role="status">
          <strong>
            Photo attached · {totalSelected} {totalSelected === 1 ? unitSingular : unitPlural} added to cart
          </strong>
          <Link to="/shop/cart">Review cart &amp; checkout →</Link>
        </div>
      )}
      <p className="small">
        Your photo is attached to your order through a private, unlisted production reference. Personalized orders are
        excluded from change-of-mind returns.
      </p>
    </form>
  );
}
