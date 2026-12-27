import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { business } from "../data/business";
import { useLiveCatalog } from "../lib/catalogAvailability";
import {
  compressReviewPhoto,
  FALLBACK_SUMMARY,
  fetchPublicReviews,
  matchCatalogProductId,
} from "../lib/reviews";

const STAR_LABELS = ["", "Poor", "Fair", "Good", "Great", "Loved it!"];
const PRODUCT_CHIPS = [
  "Great print quality",
  "Packed with care",
  "Fast delivery",
  "Looks amazing",
];
const CUSTOM_CHIPS = [
  "Exact fit",
  "Great print quality",
  "Fast turnaround",
  "Helpful communication",
];

export default function ReviewSubmit() {
  const [searchParams] = useSearchParams();
  const { products } = useLiveCatalog();

  const selectableProducts = useMemo(
    () =>
      products
        .filter((p) => !("variantOf" in p && p.variantOf) && !p.purchaseOnly)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [products],
  );

  const initialMatchedId = useMemo(() => {
    const raw = searchParams.get("product") || searchParams.get("sku") || "";
    return matchCatalogProductId(raw, products);
  }, [searchParams, products]);

  const initialMode = searchParams.get("type") === "custom" ? "custom-job" : "product";
  const initialOrderRef = (searchParams.get("order") || "").trim().slice(0, 40);

  // Start with static SSR defaults, then sync URL params in useEffect to prevent hydration mismatches.
  const [mode, setMode] = useState<"product" | "custom-job">("product");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [showExtras, setShowExtras] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [text, setText] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [city, setCity] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [website, setWebsite] = useState(""); // silent honeypot
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState<{
    text: string;
    rating: number;
    productName: string;
    productId: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(FALLBACK_SUMMARY.googleReviewUrl);

  const startedAtRef = useRef<number>(Date.now());
  const syncedParamsRef = useRef(false);

  useEffect(() => {
    if (syncedParamsRef.current) return;
    syncedParamsRef.current = true;
    if (initialMode === "custom-job") setMode("custom-job");
    if (initialMatchedId) setSelectedProductId(initialMatchedId);
    if (initialOrderRef) {
      setOrderRef(initialOrderRef);
      setShowExtras(true);
    }
  }, [initialMode, initialMatchedId, initialOrderRef]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchPublicReviews("", controller.signal).then((data) => {
      if (data?.summary?.googleReviewUrl) {
        setGoogleReviewUrl(data.summary.googleReviewUrl);
      }
    });
    return () => controller.abort();
  }, []);

  const selectedProduct = useMemo(
    () => selectableProducts.find((p) => p.id === selectedProductId) || null,
    [selectableProducts, selectedProductId],
  );

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return selectableProducts.slice(0, 12);
    return selectableProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [selectableProducts, productQuery]);

  const quickChips = mode === "custom-job" ? CUSTOM_CHIPS : PRODUCT_CHIPS;

  function appendChip(phrase: string) {
    setText((prev) => {
      const trimmed = prev.trim();
      if (trimmed.toLowerCase().includes(phrase.toLowerCase())) return prev;
      if (!trimmed) return `${phrase}! `;
      const sep = /[.!?]$/.test(trimmed) ? " " : ". ";
      return `${trimmed}${sep}${phrase}! `;
    });
  }

  async function handlePhotos(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    setPhotoBusy(true);
    try {
      const next = [...photos];
      for (const file of Array.from(files)) {
        if (next.length >= 2) break;
        const compressed = await compressReviewPhoto(file);
        next.push(compressed);
      }
      setPhotos(next);
    } catch (err) {
      setError((err as Error).message || "Could not process photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (rating < 1 || rating > 5) {
      setError("Please tap a star rating.");
      return;
    }
    if (text.trim().length < 5) {
      setError("Please share a quick sentence about your experience.");
      return;
    }
    if (!authorName.trim()) {
      setError("Please enter your first name or initials.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/.netlify/functions/shop-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewType: mode === "custom-job" ? "custom-job" : "product",
          productId: mode === "product" ? selectedProductId : "",
          productName: mode === "product" ? selectedProduct?.name || "" : "Custom 3D Print / CAD / Scan",
          rating,
          text: text.trim(),
          authorName: authorName.trim(),
          city: city.trim(),
          orderRef: orderRef.trim(),
          photos,
          website,
          startedAt: startedAtRef.current,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Could not submit your review right now. Please try again.");
      }
      setSubmitted({
        text: text.trim(),
        rating,
        productName: mode === "product" ? selectedProduct?.name || "your order" : "your custom project",
        productId: mode === "product" ? selectedProductId : "",
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function copyAndOpenGoogle() {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(submitted.text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
    window.open(googleReviewUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="review-page-shell">
      <div className="container narrow">
        <header className="review-compact-header">
          <p className="eyebrow">SHARE YOUR FEEDBACK · ~15 SECONDS</p>
          <h1>How did your order turn out?</h1>
          {!submitted && (
            <div className="review-segmented" role="tablist" aria-label="What are you reviewing?">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "product"}
                className={mode === "product" ? "review-seg-btn is-active" : "review-seg-btn"}
                onClick={() => setMode("product")}
              >
                Shop Product
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "custom-job"}
                className={mode === "custom-job" ? "review-seg-btn is-active" : "review-seg-btn"}
                onClick={() => setMode("custom-job")}
              >
                Custom 3D Print / CAD / Scan
              </button>
            </div>
          )}
        </header>

        {submitted ? (
          <div className="note-panel review-thankyou-panel" role="status">
            <p className="eyebrow">THANK YOU FROM CUSTOM BUILD STUDIO</p>
            <h2>We really appreciate your {submitted.rating}★ review!</h2>
            <p>
              Your review for <strong>{submitted.productName}</strong> has been received and will appear on the site once checked.
            </p>

            <div className="review-google-boost">
              <h3>Have 10 extra seconds to help us on Google?</h3>
              <p>
                Google reviews are the #1 way local Edmonton customers find our studio. Tap below to copy what you just wrote and open our Google review box — just paste and post!
              </p>
              <div className="button-row">
                <button
                  type="button"
                  className="button"
                  onClick={() => void copyAndOpenGoogle()}
                >
                  {copied ? "Copied! Opening Google Reviews ↗" : "Copy my review & share on Google ↗"}
                </button>
                {submitted.productId ? (
                  <Link className="button button-dark" to={`/shop/${submitted.productId}/`}>
                    Back to product
                  </Link>
                ) : (
                  <Link className="button button-dark" to="/shop/">
                    Browse the shop
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {mode === "custom-job" && (
              <div className="note-panel review-direct-google">
                <div className="review-direct-google-row">
                  <div>
                    <p className="eyebrow">FASTEST FOR CUSTOM JOBS</p>
                    <strong>Leave a 1-tap Google Review</strong>
                    <p className="small">
                      Helps local Edmonton customers find Custom Build Studio on Google Maps. No Google account? Use the quick form below.
                    </p>
                  </div>
                  <a
                    className="button"
                    href={googleReviewUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Review on Google ↗
                  </a>
                </div>
              </div>
            )}

            <form className="quote-form review-submit-form" onSubmit={handleSubmit} noValidate>
              {/* Honeypot field hidden from real users */}
              <div className="review-hp" aria-hidden="true">
                <label>
                  Website
                  <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>
              </div>

              {mode === "product" && selectedProduct && (
                <div className="review-selected-product">
                  {selectedProduct.images[0]?.src && (
                    <img
                      src={selectedProduct.images[0].src}
                      alt={selectedProduct.name}
                      width={52}
                      height={52}
                    />
                  )}
                  <div>
                    <strong>{selectedProduct.name}</strong>
                    <small>{selectedProduct.category}</small>
                  </div>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setSelectedProductId("");
                      setProductQuery("");
                      setShowProductPicker(true);
                    }}
                  >
                    Change
                  </button>
                </div>
              )}

              {/* 1. Stars FIRST — immediately above the fold on mobile & desktop */}
              <fieldset className="review-stars-fieldset">
                <legend>1. Tap your rating</legend>
                <div className="review-stars-row">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = value <= (hoverRating || rating);
                    return (
                      <button
                        key={value}
                        type="button"
                        className={active ? "review-star-btn is-filled" : "review-star-btn"}
                        aria-label={`${value} out of 5 stars — ${STAR_LABELS[value]}`}
                        aria-pressed={rating === value}
                        onMouseEnter={() => setHoverRating(value)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(value)}
                      >
                        ★
                      </button>
                    );
                  })}
                  <span className="review-star-caption">
                    {rating}/5 · {STAR_LABELS[rating]}
                  </span>
                </div>
              </fieldset>

              {/* 2. Short review + 1-tap quick-praise chips */}
              <div className="review-textarea-block">
                <label htmlFor="review-text-input">2. Your review</label>
                <textarea
                  id="review-text-input"
                  rows={3}
                  required
                  maxLength={1500}
                  placeholder={
                    mode === "product"
                      ? "How was the quality, finish, or delivery?"
                      : "How was the fit, quality, or turnaround time?"
                  }
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <div className="review-quick-chips" aria-label="Quick review starters">
                  {quickChips.map((chip) => {
                    const used = text.toLowerCase().includes(chip.toLowerCase());
                    return (
                      <button
                        key={chip}
                        type="button"
                        className={used ? "review-quick-chip is-used" : "review-quick-chip"}
                        onClick={() => appendChip(chip)}
                      >
                        {used ? "✓ " : "+ "}
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. First Name */}
              <label>
                3. Your first name
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="e.g. Sarah or M.K."
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                />
              </label>

              {/* Optional 1-tap toggles (zero clutter unless tapped) */}
              <div className="review-optional-bar">
                {mode === "product" && !selectedProduct && (
                  <button
                    type="button"
                    className={showProductPicker ? "review-opt-pill is-open" : "review-opt-pill"}
                    aria-expanded={showProductPicker}
                    onClick={() => setShowProductPicker((v) => !v)}
                  >
                    {showProductPicker ? "Hide product list" : "+ Tag product (optional)"}
                  </button>
                )}

                <label
                  className={
                    photoBusy || photos.length >= 2
                      ? "review-opt-pill is-disabled"
                      : "review-opt-pill"
                  }
                >
                  <input
                    className="review-file-hidden"
                    type="file"
                    accept="image/*,.heic,.heif"
                    multiple
                    disabled={photoBusy || photos.length >= 2}
                    onChange={(e) => {
                      void handlePhotos(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  {photoBusy
                    ? "Optimizing photo…"
                    : photos.length > 0
                      ? `+ Add photo (${photos.length}/2)`
                      : "+ Add photo (optional)"}
                </label>

                <button
                  type="button"
                  className={showExtras ? "review-opt-pill is-open" : "review-opt-pill"}
                  aria-expanded={showExtras}
                  onClick={() => setShowExtras((v) => !v)}
                >
                  {showExtras ? "Hide order # / city" : "+ Order # or city (optional)"}
                </button>
              </div>

              {mode === "product" && !selectedProduct && showProductPicker && (
                <div className="review-product-picker">
                  <label htmlFor="review-product-search">
                    Which product did you order? <span className="review-optional">(optional)</span>
                  </label>
                  <input
                    id="review-product-search"
                    type="search"
                    placeholder="Search products (e.g. lamp, tree, stand)…"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                  />
                  <div className="review-product-grid" role="listbox" aria-label="Matching products">
                    {filteredProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        role="option"
                        aria-selected={selectedProductId === p.id}
                        className="review-product-option"
                        onClick={() => {
                          setSelectedProductId(p.id);
                          setShowProductPicker(false);
                        }}
                      >
                        {p.images[0]?.src && (
                          <img src={p.images[0].src} alt="" width={44} height={44} loading="lazy" />
                        )}
                        <span>
                          <strong>{p.name}</strong>
                          <small>{p.category}</small>
                        </span>
                      </button>
                    ))}
                    {!filteredProducts.length && (
                      <p className="small">No matching product found — you can still submit a studio review.</p>
                    )}
                  </div>
                </div>
              )}

              {showExtras && (
                <div className="review-fields-row">
                  <label>
                    Order # <span className="review-optional">(private, for Verified Buyer badge)</span>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="e.g. #1042"
                      value={orderRef}
                      onChange={(e) => setOrderRef(e.target.value)}
                    />
                  </label>
                  <label>
                    City <span className="review-optional">(optional)</span>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Edmonton, AB"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </label>
                </div>
              )}

              {photos.length > 0 && (
                <div className="review-photo-previews">
                  {photos.map((src, idx) => (
                    <div className="review-photo-thumb" key={idx}>
                      <img src={src} alt={`Review attachment ${idx + 1}`} />
                      <button
                        type="button"
                        aria-label={`Remove photo ${idx + 1}`}
                        onClick={() => setPhotos(photos.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {error && <p role="alert" className="review-error">{error}</p>}

              <div className="review-submit-actions">
                <button className="button review-submit-btn" type="submit" disabled={submitting || photoBusy}>
                  {submitting ? "Submitting…" : "Submit Review"}
                </button>
                <a
                  className="review-google-alt"
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Or review directly on Google ↗
                </a>
              </div>
            </form>

            <p className="small review-support-note">
              Something arrived damaged or not quite right?{" "}
              <a className="inline-link" href={`mailto:${business.email}?subject=Order%20Support`}>
                Email Custom Build Studio
              </a>{" "}
              or text <a className="inline-link" href={`tel:${business.telephone}`}>{business.phone}</a> first so we can make it right immediately.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
