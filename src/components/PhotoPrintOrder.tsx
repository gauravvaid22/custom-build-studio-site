import { StockStatus } from "./StockStatus";
import { trackShopInteraction } from "./Analytics";
import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type CatalogProduct } from "../data/catalog";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { useCart, money } from "./Cart";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { uploadPhoto } from "./LithophaneProduct";
import { consumeVisualizerHandoff } from "../lib/photoHandoff";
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
    const activeFiles = files.slice(0, slotCount).filter((f): f is File => Boolean(f));
    if (!files[0] || activeFiles.length === 0 || busy || !Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(20, available)) {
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
    <form id="product-purchase-form" className="photo-print-order" onSubmit={submit}>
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
          <select value={productId} disabled={busy} onChange={event => onVariantChange(event.target.value)}>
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
            Overture Matte Colour: <strong>{activeColor.label}</strong>
          </legend>
          <div className="shop-color-swatches" role="group" aria-label="Choose Overture Matte filament shade">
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
            Selected filament: <strong>{activeColor.spoolName}</strong> · Tap any shade to preview that exact colourway.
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
          placeholder="Keep both faces in the crop, or specify preferred frame shade."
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
      <button className="button" disabled={!files[0] || busy || available < 1} type="submit">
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
}: {
  product: CatalogProduct;
  onPreview: (id: string) => void;
  initialDesignId?: string;
}) {
  const { products } = useLiveCatalog();
  const { add, remainingFor } = useCart();
  const { priceFor } = useShopifyCatalog();

  const cfg = product.mixPackConfig || {};
  const unitSingular = cfg.unitSingular || "holder";
  const unitPlural = cfg.unitPlural || "holders";
  const attributeKey = cfg.attributeKey || "Holder designs";
  const offers = product.bundleOffers || [];
  const designs = product.groupedDesigns || [];
  const packSizes = [1, ...offers.map(o => o.quantity)];

  const [size, setSize] = useState<number>(initialDesignId ? 1 : (offers[0]?.quantity || 3));
  const [choices, setChoices] = useState<Record<string, number>>(() =>
    initialDesignId && designs.some(d => d.id === initialDesignId)
      ? { [initialDesignId]: 1 }
      : {},
  );
  const [files, setFiles] = useState<(File | null)[]>([null, null, null]);
  const [previews, setPreviews] = useState<string[]>(["", "", ""]);
  const [note, setNote] = useState("");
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

  const count = Object.values(choices).reduce((a, b) => a + b, 0);
  const offer = offers.find(o => o.quantity === size);
  const pack = products.find(p => p.id === offer?.sku);
  const chosenSingleDesign = designs.find(d => choices[d.id] === 1);
  const singleProduct = products.find(p => p.id === chosenSingleDesign?.optionIds[0]);
  const targetSku = size === 1 ? (singleProduct?.id || designs[0]?.optionIds[0] || product.id) : (offer?.sku || product.id);
  const available = remainingFor(targetSku);
  const singlePriceCents = singleProduct
    ? priceFor(singleProduct.id, singleProduct.priceCents)
    : priceFor(designs[0]?.optionIds[0] || product.id, product.priceCents);
  const activePriceCents = size === 1
    ? singlePriceCents
    : (pack ? priceFor(pack.id, pack.priceCents) : priceFor(product.id, product.priceCents));

  const pickFile = (slot: number, candidate?: File) => {
    setAdded(false);
    setError("");
    if (candidate) {
      if (!VALID_PHOTO_TYPES.includes(candidate.type.toLowerCase())) {
        setError("Choose a JPG, PNG, WebP or HEIC photo.");
        return;
      }
      if (candidate.size === 0 || candidate.size > 25 * 1024 * 1024) {
        setError("Choose a photo between 1 byte and 25 MB.");
        return;
      }
    }
    setFiles(prev => prev.map((f, idx) => (idx === slot ? (candidate || null) : f)));
  };

  const updateChoice = (designId: string, nextVal: number, previewOptionId: string) => {
    setAdded(false);
    setError("");
    if (size === 1) {
      setChoices(nextVal > 0 ? { [designId]: 1 } : {});
      if (nextVal > 0) onPreview(previewOptionId);
      return;
    }
    const current = choices[designId] || 0;
    const maxAllowed = size - count + current;
    if (Number.isInteger(nextVal) && nextVal >= 0 && nextVal <= maxAllowed) {
      setChoices(prev => ({ ...prev, [designId]: nextVal }));
      if (nextVal > current) onPreview(previewOptionId);
    }
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (count !== size) {
      setError(`Choose exactly ${size} ${size === 1 ? unitSingular : unitPlural} before adding to cart.`);
      return;
    }
    if (!files[0]) {
      setError("Upload at least one photo before adding to cart.");
      return;
    }
    if (available < 1) {
      setError("This option is currently out of stock.");
      return;
    }
    setBusy(true);
    setProgress(0);
    setError("");
    setAdded(false);
    try {
      const selectedFiles = size === 1 ? [files[0]] : files.slice(0, size).filter((f): f is File => Boolean(f));
      const uploadedList: { referenceUrl: string; name: string }[] = [];
      for (let i = 0; i < selectedFiles.length; i++) {
        const uploaded = await uploadPhoto(selectedFiles[i], pct => {
          setProgress(Math.round(((i * 100) + pct) / selectedFiles.length));
        });
        uploadedList.push(uploaded);
      }
      trackShopInteraction("personalization_upload", { item_id: targetSku });

      const summary = designs
        .filter(d => choices[d.id])
        .map(d => `${d.label} × ${choices[d.id]}`)
        .join("; ");

      const attributes = [
        ...(size > 1
          ? [
              { key: attributeKey, value: summary },
              { key: "Pack size", value: `${size} ${unitPlural}` },
            ]
          : []),
        { key: "Personalization photo", value: new URL(uploadedList[0].referenceUrl, window.location.origin).href },
        ...(uploadedList[1] ? [{ key: "Personalization photo 2", value: new URL(uploadedList[1].referenceUrl, window.location.origin).href }] : []),
        ...(uploadedList[2] ? [{ key: "Personalization photo 3", value: new URL(uploadedList[2].referenceUrl, window.location.origin).href }] : []),
        { key: "Original filename", value: uploadedList.map(u => u.name).join(", ") },
        {
          key: "Included photo print",
          value: size === 1
            ? `One ${frames.photoPrint.widthInches} × ${frames.photoPrint.heightInches} inch photo printed, trimmed and fitted per holder`
            : `${size} × (${frames.photoPrint.widthInches} × ${frames.photoPrint.heightInches} inch) photos printed, trimmed and fitted (${uploadedList.length === 1 ? "same photo in all " + size : uploadedList.length + " photos uploaded"})`,
        },
        ...(note.trim() ? [{ key: "Photo instructions", value: note.trim().slice(0, 500) }] : []),
      ];

      if (!add(targetSku, 1, attributes)) {
        throw new Error("Unable to add this item. Check your cart; the requested quantity is no longer available.");
      }
      setAdded(true);
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="product-purchase-form" className="photo-print-order mix-pack-order" onSubmit={submit}>
      <div className="photo-print-steps" aria-label="How to personalize">
        <span>① Pick 1, 2 or 3 designs</span>
        <span>② Upload photo(s)</span>
        <span>③ We print &amp; fit</span>
      </div>

      <fieldset>
        <legend>Choose your pack</legend>
        <div className="button-row">
          {packSizes.map(q => {
            const o = offers.find(item => item.quantity === q);
            const p = products.find(item => item.id === o?.sku);
            const offerPrice = q === 1 ? singlePriceCents : (p ? priceFor(p.id, p.priceCents) : product.priceCents);
            return (
              <button
                type="button"
                key={q}
                aria-pressed={size === q}
                disabled={busy}
                className="button"
                onClick={() => {
                  setSize(q);
                  setChoices(q === 1 && initialDesignId ? { [initialDesignId]: 1 } : {});
                  setError("");
                  setAdded(false);
                }}
              >
                {q === 1 ? `1 ${unitSingular}` : o?.label || `Any ${q} ${unitPlural}`} · {money(offerPrice)}
              </button>
            );
          })}
        </div>
        {size > 1 && (
          <p className="small">
            <strong>Best value — pick &amp; choose any {size} designs for {money(activePriceCents)} CAD!</strong> Mix different themes or pick duplicates.
          </p>
        )}
      </fieldset>

      <fieldset>
        <legend>
          {size === 1 ? "Step 1 — Pick your design" : `Step 1 — Pick & choose any ${size} designs (${count} / ${size} selected)`}
        </legend>
        <div className="mix-pack-grid">
          {designs.map(design => {
            const opt = products.find(p => p.id === design.optionIds[0]);
            const qty = choices[design.id] || 0;
            const thumb = opt?.images?.[0]?.thumb;
            return (
              <div
                key={design.id}
                className={`mix-pack-card ${qty > 0 ? "is-selected" : ""}`}
                onClick={() => {
                  if (opt) onPreview(opt.id);
                  if (size === 1) updateChoice(design.id, 1, opt?.id || design.optionIds[0]);
                }}
              >
                {thumb && <img src={thumb} alt={design.label} width={96} height={96} loading="lazy" />}
                <div className="mix-pack-card-info">
                  <strong>{design.label}</strong>
                  {size === 1 ? (
                    <span className="small">{qty > 0 ? "✓ Selected" : "Tap to choose"}</span>
                  ) : (
                    <div className="mix-pack-stepper" onClick={e => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label={`Remove one ${design.label}`}
                        disabled={busy || qty === 0}
                        onClick={() => updateChoice(design.id, qty - 1, opt?.id || design.optionIds[0])}
                      >
                        −
                      </button>
                      <span aria-live="polite">{qty}</span>
                      <button
                        type="button"
                        aria-label={`Add one ${design.label}`}
                        disabled={busy || count >= size}
                        onClick={() => updateChoice(design.id, qty + 1, opt?.id || design.optionIds[0])}
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </fieldset>

      <strong>{size === 1 ? "Step 2 — Upload your photo (print included)" : `Step 2 — Upload 1 to ${size} photos (all ${size} prints included)`}</strong>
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
          <small>{size > 1 ? `Upload 1 photo for all ${size} holders, or up to ${size} separate photos.` : "Photo size, not holder size. Diagram not to scale."}</small>
        </figcaption>
      </figure>

      <label className="photo-print-file">
        {size === 1 ? "Your photo" : `Photo 1 (required — used for all ${size} if additional slots are left blank)`}
        <input type="file" required disabled={busy} accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={e => pickFile(0, e.target.files?.[0])} />
        <small>JPG, PNG, WebP or HEIC · up to 25 MB</small>
      </label>
      {previews[0] && (
        <figure className="photo-print-preview">
          <img src={previews[0]} alt="Photo 1 preview" />
          <figcaption>Photo 1 · final crop may differ</figcaption>
        </figure>
      )}

      {size > 1 && (
        <>
          <label className="photo-print-file">
            Photo 2 (optional — different photo for holder #2)
            <input type="file" disabled={busy} accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={e => pickFile(1, e.target.files?.[0])} />
            <small>Optional · leave blank to reuse Photo 1</small>
          </label>
          {previews[1] && (
            <figure className="photo-print-preview">
              <img src={previews[1]} alt="Photo 2 preview" />
              <figcaption>Photo 2 · final crop may differ</figcaption>
            </figure>
          )}
          {size >= 3 && (
            <>
              <label className="photo-print-file">
                Photo 3 (optional — different photo for holder #3)
                <input type="file" disabled={busy} accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={e => pickFile(2, e.target.files?.[0])} />
                <small>Optional · leave blank to reuse Photo 1</small>
              </label>
              {previews[2] && (
                <figure className="photo-print-preview">
                  <img src={previews[2]} alt="Photo 3 preview" />
                  <figcaption>Photo 3 · final crop may differ</figcaption>
                </figure>
              )}
            </>
          )}
        </>
      )}

      <label>
        Photo instructions (optional)
        <textarea
          rows={2}
          maxLength={500}
          disabled={busy}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder={size > 1 ? "Example: Photo 1 in Daisy Duo, Photo 2 in Paw Hold." : "Keep both faces in the crop, for example."}
        />
      </label>

      <StockStatus ids={[targetSku]} />
      {busy && (
        <div className="photo-upload-progress" role="progressbar" aria-label="Attaching your photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
          <span style={{ width: `${progress}%` }} />
          <strong>Attaching your photo… {progress}%</strong>
        </div>
      )}
      {error && <p className="shop-checkout-error" role="alert">{error}</p>}
      <button className="button" disabled={!files[0] || count !== size || busy || available < 1} type="submit">
        {busy
          ? "Uploading photo…"
          : count !== size
            ? `Choose ${size - count} more ${size - count === 1 ? unitSingular : unitPlural} (${count}/${size})`
            : !files[0]
              ? "Upload photo to continue"
              : `Personalize & add ${size === 1 ? "1 holder" : `${size}-pack`} — ${money(activePriceCents)} CAD`}
      </button>
      {added && (
        <div className="shop-added-confirmation" role="status">
          <strong>Photo attached · added to cart</strong>
          <Link to="/shop/cart">View cart →</Link>
        </div>
      )}
      <p className="small">Your photo is attached to your order through a private, unlisted production reference. Personalized orders are excluded from change-of-mind returns.</p>
    </form>
  );
}
