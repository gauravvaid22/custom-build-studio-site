import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PageIntro } from "../components/Shared";
import { business } from "../data/business";
import { useLiveCatalog } from "../lib/catalogAvailability";
import {
  compressReviewPhoto,
  FALLBACK_SUMMARY,
  fetchPublicReviews,
  matchCatalogProductId,
} from "../lib/reviews";

const STAR_LABELS = ["", "Poor", "Fair", "Good", "Great", "Loved it!"];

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

  const [mode, setMode] = useState<"product" | "custom-job">("product");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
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
    if (initialOrderRef) setOrderRef(initialOrderRef);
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
    <>
      <PageIntro
        eyebrow="SHARE YOUR FEEDBACK"
        title="How did your order turn out?"
        description="Your honest feedback helps a small Edmonton studio grow and helps future buyers know what to expect. Takes about 20 seconds."
      />
      <section className="section">
        <div className="container narrow">
          {submitted ? (
            <div className="note-panel review-thankyou-panel" role="status">
              <p className="eyebrow">THANK YOU FROM GARY AT CUSTOM BUILD STUDIO</p>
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
              <div className="review-mode-switch" role="tablist" aria-label="What are you reviewing?">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "product"}
                  className={mode === "product" ? "review-mode-card is-active" : "review-mode-card"}
                  onClick={() => setMode("product")}
                >
                  <strong>A Shop Product</strong>
                  <span>Lamps, gifts, stands, or décor ordered online or picked up</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "custom-job"}
                  className={mode === "custom-job" ? "review-mode-card is-active" : "review-mode-card"}
                  onClick={() => setMode("custom-job")}
                >
                  <strong>Custom 3D Print / CAD / Scan</strong>
                  <span>One-off parts, prototyping, modeling, or 3D scanning</span>
                </button>
              </div>

              {mode === "custom-job" && (
                <div className="note-panel review-direct-google">
                  <div>
                    <p className="eyebrow">FASTEST OPTION FOR CUSTOM JOBS</p>
                    <h2>Leave a 1-tap Google Review</h2>
                    <p>
                      For custom 3D printing, CAD, and scanning jobs in Edmonton, a Google review helps local customers find Custom Build Studio directly on Google Maps.
                    </p>
                  </div>
                  <div className="button-row">
                    <a
                      className="button"
                      href={googleReviewUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Leave a Google Review ↗
                    </a>
                  </div>
                  <p className="small" style={{ marginTop: 10 }}>
                    No Google account? No problem — you can leave your feedback directly on our website below.
                  </p>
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

                {mode === "product" && (
                  <div className="review-product-picker">
                    <label htmlFor="review-product-search">
                      Which product did you order? <span className="review-optional">(optional)</span>
                    </label>
                    {selectedProduct ? (
                      <div className="review-selected-product">
                        {selectedProduct.images[0]?.src && (
                          <img
                            src={selectedProduct.images[0].src}
                            alt={selectedProduct.name}
                            width={56}
                            height={56}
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
                          }}
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <>
                        <input
                          id="review-product-search"
                          type="search"
                          placeholder="Search by product name (e.g. lamp, headphone stand, tree)…"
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
                              onClick={() => setSelectedProductId(p.id)}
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
                            <p className="small">No matching product found — you can still submit a general studio review below.</p>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                <fieldset className="review-stars-fieldset">
                  <legend>Your rating</legend>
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

                <label>
                  Your review
                  <textarea
                    rows={4}
                    required
                    maxLength={1500}
                    placeholder={
                      mode === "product"
                        ? "How was the print quality, finish, packaging, or delivery?"
                        : "How was the fit, quality, turnaround time, or communication?"
                    }
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                </label>

                <div className="review-fields-row">
                  <label>
                    Your first name
                    <input
                      type="text"
                      required
                      maxLength={80}
                      placeholder="e.g. Sarah or M.K."
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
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

                <div className="review-fields-row">
                  <label>
                    Order # <span className="review-optional">(optional, kept private for Verified Buyer badge)</span>
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="e.g. #1042"
                      value={orderRef}
                      onChange={(e) => setOrderRef(e.target.value)}
                    />
                  </label>
                  <label>
                    Add photos <span className="review-optional">(optional, up to 2)</span>
                    <input
                      type="file"
                      accept="image/*,.heic,.heif"
                      multiple
                      disabled={photoBusy || photos.length >= 2}
                      onChange={(e) => {
                        void handlePhotos(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>

                {photoBusy && <p className="small">Optimizing photo for fast upload…</p>}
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

                <div className="button-row">
                  <button className="button" type="submit" disabled={submitting || photoBusy}>
                    {submitting ? "Submitting…" : "Submit Review"}
                  </button>
                  <a
                    className="text-link"
                    href={googleReviewUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Or leave a Google review directly ↗
                  </a>
                </div>
              </form>

              <p className="small review-support-note">
                Something arrived damaged or not quite right?{" "}
                <a className="inline-link" href={`mailto:${business.email}?subject=Order%20Support`}>
                  Email Gary directly
                </a>{" "}
                or call <a className="inline-link" href={`tel:${business.telephone}`}>{business.phone}</a> so we can make it right right away.
              </p>
            </>
          )}
        </div>
      </section>
    </>
  );
}
