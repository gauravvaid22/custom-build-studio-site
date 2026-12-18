import {StockStatus} from "./StockStatus";
import { trackShopInteraction } from "./Analytics";
import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type CatalogProduct } from "../data/catalog";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { useCart, money } from "./Cart";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { uploadPhoto } from "./LithophaneProduct";
import frames from "../../commerce/photo-frames-source.json";

export type PhotoPrintGuide = {
  label: string;
  sizeNote: string;
  cropNote: string;
  attributeSummary: string;
};

type PhotoVariantOption = {
  id: string;
  label: string;
  priceCents: number;
};

export function PhotoPrintOrder({
  productId,
  variants,
  variantLabel,
  onVariantChange,
  photoGuide,
}: {
  productId: string;
  variants?: PhotoVariantOption[];
  variantLabel?: string;
  onVariantChange?: (id: string) => void;
  photoGuide?: PhotoPrintGuide;
}) {
  const { add,remainingFor } = useCart();
  const available=remainingFor(productId);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [previewUnavailable, setPreviewUnavailable] = useState(false);
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => { setAdded(false); setError(""); }, [productId]);
  const choose = (candidate?: File) => {
    setAdded(false); setError(""); setFile(null); setPreviewUnavailable(false);
    if (!candidate) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"].includes(candidate.type.toLowerCase())) {
      setError("Choose a JPG, PNG, WebP or HEIC photo."); return;
    }
    if (candidate.size === 0 || candidate.size > 25 * 1024 * 1024) {
      setError("Choose a photo between 1 byte and 25 MB."); return;
    }
    setFile(candidate);
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file || busy || !Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(20,available)) return;
    setBusy(true); setProgress(0); setError(""); setAdded(false);
    try {
      const uploaded = await uploadPhoto(file, setProgress);
      trackShopInteraction("personalization_upload", { item_id: productId });
      const attributes = [
        { key: "Personalization photo", value: new URL(uploaded.referenceUrl, window.location.origin).href },
        { key: "Original filename", value: uploaded.name },
        { key: "Included photo print", value: photoGuide?.attributeSummary || `One ${frames.photoPrint.widthInches} × ${frames.photoPrint.heightInches} inch photo printed, trimmed and fitted per holder` },
        ...(note.trim() ? [{ key: "Photo instructions", value: note.trim().slice(0, 500) }] : []),
      ];
      if (!add(productId, quantity, attributes)) throw new Error("Unable to add this quantity. Check your cart; the requested quantity is no longer available.");
      setAdded(true);
    } catch (failure) { setError((failure as Error).message); }
    finally { setBusy(false); }
  }
  return <form id="product-purchase-form" className="photo-print-order" onSubmit={submit}>
    <div className="photo-print-steps" aria-label="How to personalize"><span>① Choose your option</span><span>② Upload your photo</span><span>③ We print & fit it</span></div>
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
    <strong>One photo print included</strong>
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
        <figcaption><strong>{frames.photoPrint.widthInches} × {frames.photoPrint.heightInches} inch photo</strong><span>{frames.photoPrint.widthMm} × {frames.photoPrint.heightMm} mm · printed & fitted</span><small>Photo size, not holder size. Diagram not to scale.</small></figcaption>
      </figure>
    )}
    <p className="small">Upload the original photo. We crop and trim it to suit this desk holder. Example photos shown in the gallery are replaced with yours.</p>
    <label className="photo-print-file">Your photo
      <input type="file" required disabled={busy} accept=".jpg,.jpeg,.png,.webp,.heic,.heif,image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={event => choose(event.target.files?.[0])} />
      <small>JPG, PNG, WebP or HEIC · up to 25 MB</small>
    </label>
    {preview && !previewUnavailable && <figure className="photo-print-preview"><img src={preview} onError={() => setPreviewUnavailable(true)} alt="Your selected photo; final crop may differ" /><figcaption>Selected photo · final crop may differ</figcaption></figure>}
    {previewUnavailable && <p className="small">Photo selected. This browser cannot display its preview, but you can still upload it.</p>}
    <label>Photo instructions (optional)<textarea rows={2} maxLength={500} disabled={busy} value={note} onChange={event => setNote(event.target.value)} placeholder="Keep both faces in the crop, for example." /></label>
    <StockStatus ids={[productId]}/><label>Quantity<input type="number" min="1" max={Math.max(1,Math.min(20,available))} step="1" required disabled={busy} value={quantity} onChange={event => { setQuantity(Number(event.target.value)); setAdded(false); }} /></label>
    <p className="small">Multiple copies use the same photo. To use a different photo, add another personalized item separately.</p>
    {busy && <div className="photo-upload-progress" role="progressbar" aria-label="Attaching your photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /><strong>Attaching your photo… {progress}%</strong></div>}
    {error && <p className="shop-checkout-error" role="alert">{error}</p>}
    <button className="button" disabled={!file || busy || available<1} type="submit">{busy ? "Uploading photo…" : "Personalize & add to cart"}</button>
    {added && <div className="shop-added-confirmation" role="status"><strong>Photo attached · added to cart</strong><Link to="/shop/cart">View cart →</Link></div>}
    <p className="small">Your photo is attached to your order through a private, unlisted production reference. Personalized orders are excluded from change-of-mind returns.</p>
  </form>;
}

const VALID_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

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
    return () => { urls.forEach(u => { if (u) URL.revokeObjectURL(u); }); };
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
      const selectedFiles = size === 1 ? [files[0]] : files.filter((f): f is File => Boolean(f));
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
        <span>① Pick 1 or 3 designs</span>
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
        {size === 1 ? "Your photo" : "Photo 1 (required — used for all 3 if Photo 2 & 3 are left blank)"}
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

      <label>
        Photo instructions (optional)
        <textarea
          rows={2}
          maxLength={500}
          disabled={busy}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder={size > 1 ? "Example: Photo 1 in Daisy Duo, Photo 2 in Paw Hold, Photo 3 in Retro Cam." : "Keep both faces in the crop, for example."}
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
