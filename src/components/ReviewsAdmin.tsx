import { FormEvent, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { business } from "../data/business";
import { useLiveCatalog } from "../lib/catalogAvailability";
import {
  type AdminReview,
  FALLBACK_SUMMARY,
  formatReviewDate,
  reviewPhotoUrl,
} from "../lib/reviews";

type AdminSummary = {
  rating: string;
  googleCount: number;
  etsyCount: number;
  googleReviewUrl: string;
};

type AdminCounts = {
  pending: number;
  approved: number;
  hidden: number;
  total: number;
};

export function ReviewsAdmin({ adminKey }: { adminKey: string }) {
  const { products } = useLiveCatalog();
  const selectableProducts = useMemo(
    () =>
      products
        .filter((p) => !("variantOf" in p && p.variantOf) && !p.purchaseOnly)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [products],
  );

  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [counts, setCounts] = useState<AdminCounts>({ pending: 0, approved: 0, hidden: 0, total: 0 });
  const [summary, setSummary] = useState<AdminSummary>({
    rating: FALLBACK_SUMMARY.rating,
    googleCount: FALLBACK_SUMMARY.googleCount,
    etsyCount: FALLBACK_SUMMARY.etsyCount,
    googleReviewUrl: FALLBACK_SUMMARY.googleReviewUrl,
  });
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "hidden">("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [savingSummary, setSavingSummary] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  // Quick Request Generator state
  const [reqType, setReqType] = useState<"custom" | "pickup" | "product">("custom");
  const [reqProductId, setReqProductId] = useState("");
  const [reqCustomerName, setReqCustomerName] = useState("");
  const [reqOrderRef, setReqOrderRef] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [qrTarget, setQrTarget] = useState<"review-hub" | "google-direct">("review-hub");

  const headers = useMemo(
    () => ({
      "Content-Type": "application/json",
      ...(adminKey ? { Authorization: `Bearer ${adminKey}` } : {}),
    }),
    [adminKey],
  );

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/.netlify/functions/shop-reviews?action=admin-list", {
        method: "POST",
        headers,
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load reviews.");
      setReviews(data.reviews || []);
      setCounts(data.counts || { pending: 0, approved: 0, hidden: 0, total: 0 });
      if (data.summary) setSummary(data.summary);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [adminKey]);

  const qrUrl =
    qrTarget === "google-direct"
      ? summary.googleReviewUrl || business.googleProfile
      : `${business.origin}/review`;

  useEffect(() => {
    let active = true;
    void QRCode.toDataURL(qrUrl, {
      width: 320,
      margin: 2,
      color: { dark: "#171717", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrUrl]);

  async function updateReview(id: string, patch: Partial<Pick<AdminReview, "status" | "verifiedBuyer">>) {
    setBusyId(id);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/.netlify/functions/shop-reviews?action=admin-update", {
        method: "POST",
        headers,
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not update review.");
      await load();
      setStatusMsg("Review updated.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId("");
    }
  }

  async function deleteReview(id: string) {
    if (!window.confirm("Permanently delete this review and any attached photos?")) return;
    setBusyId(id);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/.netlify/functions/shop-reviews?action=admin-delete", {
        method: "POST",
        headers,
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not delete review.");
      await load();
      setStatusMsg("Review deleted.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId("");
    }
  }

  async function saveSummary(event: FormEvent) {
    event.preventDefault();
    setSavingSummary(true);
    setError("");
    setStatusMsg("");
    try {
      const res = await fetch("/.netlify/functions/shop-reviews?action=admin-summary", {
        method: "POST",
        headers,
        body: JSON.stringify({
          googleCount: Number(summary.googleCount),
          etsyCount: Number(summary.etsyCount),
          rating: Number(summary.rating),
          googleReviewUrl: summary.googleReviewUrl.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save studio stats.");
      if (data.summary) setSummary(data.summary);
      setStatusMsg("Studio review counts and Google link saved.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingSummary(false);
    }
  }

  const filteredReviews = useMemo(
    () => (filter === "all" ? reviews : reviews.filter((r) => r.status === filter)),
    [reviews, filter],
  );

  const selectedReqProduct = useMemo(
    () => selectableProducts.find((p) => p.id === reqProductId) || null,
    [selectableProducts, reqProductId],
  );

  const generatedLink = useMemo(() => {
    if (reqType === "custom" || reqType === "pickup") {
      return summary.googleReviewUrl || business.googleProfile;
    }
    const params = new URLSearchParams();
    if (reqProductId) params.set("product", reqProductId);
    if (reqOrderRef.trim()) params.set("order", reqOrderRef.trim());
    const qs = params.toString();
    return `${business.origin}/review${qs ? `?${qs}` : ""}`;
  }, [reqType, reqProductId, reqOrderRef, summary.googleReviewUrl]);

  const greetingName = reqCustomerName.trim() ? ` ${reqCustomerName.trim()}` : "";
  const itemPhrase = selectedReqProduct ? `your ${selectedReqProduct.name}` : "your order";

  const smsScript = useMemo(() => {
    if (reqType === "custom") {
      return `Hi${greetingName}, it's Gary at Custom Build Studio! Thanks again for trusting me with your custom project. If you're happy with how everything turned out, a quick Google review really helps a small Edmonton studio: ${generatedLink}`;
    }
    if (reqType === "pickup") {
      return `Hi${greetingName}, it's Gary at Custom Build Studio! Thanks for stopping by to pick up ${itemPhrase}. If you love how it turned out, a quick Google review would mean a lot: ${generatedLink}`;
    }
    return `Hi${greetingName}, it's Gary at Custom Build Studio! Hope ${itemPhrase} arrived safely and looks great. If you have 20 seconds, I'd love your quick review here: ${generatedLink}`;
  }, [reqType, greetingName, itemPhrase, generatedLink]);

  const emailScript = useMemo(() => {
    const subject =
      reqType === "custom"
        ? "Quick favour? How did your custom project turn out?"
        : `How did ${itemPhrase} turn out?`;
    const body =
      reqType === "custom"
        ? `Hi${greetingName},\n\nThanks again for working with Custom Build Studio! I hope the finished parts are working great for you.\n\nIf you have 30 seconds, would you mind leaving a quick Google review? Reviews are the #1 way local Edmonton folks find my studio:\n${generatedLink}\n\nIf anything isn't quite right or you need an adjustment, just reply to this email and I'll take care of it right away.\n\nBest,\nGary\nCustom Build Studio (Edmonton)`
        : `Hi${greetingName},\n\nThanks again for ordering ${itemPhrase} from Custom Build Studio! I hope it arrived safely and looks great.\n\nIf you have 20 seconds, I'd really appreciate a quick review here:\n${generatedLink}\n\nIf anything arrived damaged or isn't quite right, reply to this email first and I'll make it right immediately.\n\nBest,\nGary\nCustom Build Studio (Edmonton)`;
    return `Subject: ${subject}\n\n${body}`;
  }, [reqType, greetingName, itemPhrase, generatedLink]);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? "" : curr)), 2200);
    } catch {
      setError("Could not copy automatically — please select and copy the text.");
    }
  }

  async function downloadQrPng() {
    const dataUrl = await QRCode.toDataURL(qrUrl, {
      width: 1024,
      margin: 2,
      color: { dark: "#171717", light: "#ffffff" },
    });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `custom-build-studio-review-qr-${qrTarget}.png`;
    link.click();
  }

  async function downloadQrSvg() {
    const svg = await QRCode.toString(qrUrl, {
      type: "svg",
      margin: 2,
      color: { dark: "#171717", light: "#ffffff" },
    });
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `custom-build-studio-review-qr-${qrTarget}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="reviews-admin">
      <div className="section-heading">
        <div>
          <p className="eyebrow">CUSTOMER REVIEWS &amp; REPUTATION</p>
          <h2>Moderation, Google stats &amp; review requests</h2>
        </div>
        <button type="button" className="text-link" onClick={() => void load()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh reviews"}
        </button>
      </div>

      {statusMsg && <p role="status" className="note-panel">{statusMsg}</p>}
      {error && <p role="alert" className="review-error">{error}</p>}

      {/* 1. Moderation Queue */}
      <section className="reviews-admin-block">
        <div className="reviews-admin-filter-row">
          {(["all", "pending", "approved", "hidden"] as const).map((key) => (
            <button
              key={key}
              type="button"
              className={filter === key ? "button" : "button button-dark"}
              onClick={() => setFilter(key)}
            >
              {key === "all" && `All (${counts.total})`}
              {key === "pending" && `Pending (${counts.pending})`}
              {key === "approved" && `Approved (${counts.approved})`}
              {key === "hidden" && `Hidden (${counts.hidden})`}
            </button>
          ))}
        </div>

        {loading ? (
          <p>Loading reviews…</p>
        ) : !filteredReviews.length ? (
          <p className="small">No reviews in this view yet. Share your `/review` link or QR card to start collecting customer reviews!</p>
        ) : (
          <div className="reviews-admin-list">
            {filteredReviews.map((review) => (
              <article className="shop-admin-order" key={review.id}>
                <div className="reviews-admin-item-head">
                  <div>
                    <span className="reviews-stars" aria-label={`${review.rating} out of 5 stars`}>
                      {"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}
                    </span>{" "}
                    <strong>{review.authorName}</strong>
                    {review.city && <span> · {review.city}</span>}
                    {review.orderRef && <span> · Order {review.orderRef}</span>}
                  </div>
                  <span className={`review-status-pill is-${review.status}`}>
                    {review.status}
                  </span>
                </div>
                <p className="small">
                  {review.productName ? `Product: ${review.productName}` : "Studio / Custom Job"} ·{" "}
                  {formatReviewDate(review.createdAt)}
                  {review.verifiedBuyer ? " · Verified Buyer" : ""}
                </p>
                <p style={{ margin: "0.5rem 0" }}>“{review.text}”</p>
                {review.photos?.length > 0 && (
                  <div className="review-card-photos">
                    {review.photos.map((photoKey) => (
                      <a
                        key={photoKey}
                        href={reviewPhotoUrl(photoKey)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <img src={reviewPhotoUrl(photoKey)} alt={`Attachment by ${review.authorName}`} />
                      </a>
                    ))}
                  </div>
                )}
                <div className="button-row" style={{ marginTop: "0.75rem" }}>
                  {review.status !== "approved" && (
                    <button
                      type="button"
                      className="button"
                      disabled={busyId === review.id}
                      onClick={() => void updateReview(review.id, { status: "approved" })}
                    >
                      Approve &amp; Publish
                    </button>
                  )}
                  {review.status !== "hidden" && (
                    <button
                      type="button"
                      className="button button-dark"
                      disabled={busyId === review.id}
                      onClick={() => void updateReview(review.id, { status: "hidden" })}
                    >
                      Hide
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button-dark"
                    disabled={busyId === review.id}
                    onClick={() =>
                      void updateReview(review.id, { verifiedBuyer: !review.verifiedBuyer })
                    }
                  >
                    {review.verifiedBuyer ? "Remove Verified Badge" : "Mark Verified Buyer"}
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    disabled={busyId === review.id}
                    onClick={() => void deleteReview(review.id)}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 2. Live Google & Etsy Counters */}
      <form className="quote-form reviews-admin-block" onSubmit={saveSummary}>
        <h3>Live Google &amp; Etsy review counts</h3>
        <p className="small">
          Update these whenever you receive new Google Business or Etsy reviews — they update your public pages automatically without a code deploy.
        </p>
        <div className="shop-admin-field-grid">
          <label>
            Google review count
            <input
              type="number"
              min={0}
              step={1}
              required
              value={summary.googleCount}
              onChange={(e) => setSummary({ ...summary, googleCount: Number(e.target.value) })}
            />
          </label>
          <label>
            Etsy review count
            <input
              type="number"
              min={0}
              step={1}
              required
              value={summary.etsyCount}
              onChange={(e) => setSummary({ ...summary, etsyCount: Number(e.target.value) })}
            />
          </label>
          <label>
            Studio rating (1.0 – 5.0)
            <input
              type="number"
              min={1}
              max={5}
              step={0.1}
              required
              value={summary.rating}
              onChange={(e) => setSummary({ ...summary, rating: e.target.value })}
            />
          </label>
        </div>
        <label>
          Direct Google &ldquo;Write a Review&rdquo; link (paste your g.page/r/.../review URL from Google Business Profile)
          <input
            type="url"
            required
            placeholder="https://g.page/r/YOUR_ID/review"
            value={summary.googleReviewUrl}
            onChange={(e) => setSummary({ ...summary, googleReviewUrl: e.target.value })}
          />
        </label>
        <button className="button" type="submit" disabled={savingSummary}>
          {savingSummary ? "Saving…" : "Save studio review stats"}
        </button>
      </form>

      {/* 3. Quick Review Request & Printable QR Code Generator */}
      <section className="note-panel reviews-admin-block">
        <h3>Quick review request &amp; printable QR code</h3>
        <p className="small">
          Send custom 3D printing / CAD / scanning &amp; Edmonton pickup clients straight to Google (best for Edmonton Maps ranking). Send shipped shop buyers to `/review` for product reviews + Google bonus.
        </p>

        <div className="shop-admin-field-grid" style={{ marginTop: "1rem" }}>
          <label>
            Customer type
            <select
              value={reqType}
              onChange={(e) => setReqType(e.target.value as "custom" | "pickup" | "product")}
            >
              <option value="custom">Custom 3D Print / CAD / Scan (Direct Google)</option>
              <option value="pickup">Edmonton Local Pickup (Direct Google)</option>
              <option value="product">Shipped Shop Product (Website Product Review)</option>
            </select>
          </label>
          <label>
            Customer first name (optional)
            <input
              type="text"
              placeholder="e.g. Alex"
              value={reqCustomerName}
              onChange={(e) => setReqCustomerName(e.target.value)}
            />
          </label>
          {reqType !== "custom" && (
            <label>
              Product (optional)
              <select
                value={reqProductId}
                onChange={(e) => setReqProductId(e.target.value)}
              >
                <option value="">Any / General order</option>
                {selectableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {reqType === "product" && (
            <label>
              Order # (optional)
              <input
                type="text"
                placeholder="e.g. #1042"
                value={reqOrderRef}
                onChange={(e) => setReqOrderRef(e.target.value)}
              />
            </label>
          )}
        </div>

        <div className="reviews-admin-scripts">
          <div>
            <strong>Direct link</strong>
            <div className="reviews-admin-copy-row">
              <code>{generatedLink}</code>
              <button
                type="button"
                className="button button-dark"
                onClick={() => void copyText("link", generatedLink)}
              >
                {copiedKey === "link" ? "Copied!" : "Copy link"}
              </button>
            </div>
          </div>
          <div>
            <strong>Ready-to-send SMS / Text (within 24h of pickup or completion)</strong>
            <pre className="reviews-admin-pre">{smsScript}</pre>
            <button
              type="button"
              className="button button-dark"
              onClick={() => void copyText("sms", smsScript)}
            >
              {copiedKey === "sms" ? "Copied SMS!" : "Copy SMS"}
            </button>
          </div>
          <div>
            <strong>Ready-to-send Email</strong>
            <pre className="reviews-admin-pre">{emailScript}</pre>
            <button
              type="button"
              className="button button-dark"
              onClick={() => void copyText("email", emailScript)}
            >
              {copiedKey === "email" ? "Copied Email!" : "Copy Email"}
            </button>
          </div>
        </div>

        <hr style={{ margin: "1.5rem 0", opacity: 0.2 }} />

        <div className="reviews-qr-panel">
          <div>
            <h4>Printable QR Code for Packing Cards &amp; Pickup Bags</h4>
            <p className="small">
              Tip: Point your packing card QR code to <code>custombuildstudio.ca/review</code> so you never have to reprint cards even if your Google link changes later.
            </p>
            <div className="button-row" style={{ marginTop: "0.75rem" }}>
              <button
                type="button"
                className={qrTarget === "review-hub" ? "button" : "button button-dark"}
                onClick={() => setQrTarget("review-hub")}
              >
                QR → /review (Recommended)
              </button>
              <button
                type="button"
                className={qrTarget === "google-direct" ? "button" : "button button-dark"}
                onClick={() => setQrTarget("google-direct")}
              >
                QR → Direct Google Review
              </button>
            </div>
            <div className="button-row" style={{ marginTop: "0.75rem" }}>
              <button type="button" className="button" onClick={() => void downloadQrPng()}>
                Download Print PNG (1024px)
              </button>
              <button type="button" className="button button-dark" onClick={() => void downloadQrSvg()}>
                Download Vector SVG
              </button>
            </div>
          </div>
          {qrDataUrl && (
            <div className="reviews-qr-preview">
              <img src={qrDataUrl} alt={`QR code linking to ${qrUrl}`} width={160} height={160} />
              <small>{qrUrl}</small>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
