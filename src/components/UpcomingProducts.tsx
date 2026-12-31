import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import upcomingProducts from "../../commerce/upcoming-products.json";
import { Arrow, PageIntro } from "./Shared";
import { ShopNav } from "../pages/Shop";
import { trackUpcomingInterest } from "./Analytics";

export type UpcomingProduct = (typeof upcomingProducts)[number];

const EMAIL_STORAGE_KEY = "cbs-upcoming-email-v1";
const SENT_STORAGE_KEY = "cbs-upcoming-sent-v1";

function encodeForm(data: Record<string, string>) {
  return Object.entries(data)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function UpcomingTeaserStrip({
  heading = "Preview upcoming 2027 designs",
  eyebrow = "COMING SOON · VOTE WITH ONE CLICK",
  maxItems = 4,
}: {
  heading?: string;
  eyebrow?: string;
  maxItems?: number;
}) {
  const preview = upcomingProducts.slice(0, maxItems);
  if (!preview.length) return null;
  return (
    <section className="section upcoming-teaser-section" aria-labelledby="upcoming-teaser-title">
      <div className="container">
        <div className="section-heading">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h2 id="upcoming-teaser-title">{heading}</h2>
            <p className="section-description">
              Not listed for sale yet — preview what we’re prototyping next and tap any piece to get the price emailed to you first.
            </p>
          </div>
          <Link to="/shop/upcoming/" className="text-link">
            See all {upcomingProducts.length} upcoming designs <Arrow />
          </Link>
        </div>
        <div className="upcoming-teaser-grid">
          {preview.map((item) => {
            const img = item.images[0];
            return (
              <Link
                key={item.id}
                to={`/shop/upcoming/#${item.id}`}
                className="upcoming-teaser-card"
              >
                <div className="upcoming-card-media">
                  {img?.src ? (
                    <img
                      src={img.thumb || img.src}
                      srcSet={`${img.thumb || img.src} 480w, ${img.src} 1200w`}
                      sizes="(max-width: 700px) 90vw, 24vw"
                      alt={img.alt || item.name}
                      loading="lazy"
                      decoding="async"
                      width="900"
                      height="900"
                    />
                  ) : (
                    <div className="shop-image-pending">Preview coming soon</div>
                  )}
                  <span className="upcoming-badge">Upcoming · Request Price</span>
                </div>
                <div className="upcoming-teaser-body">
                  <strong>{item.name}</strong>
                  <small>Preview &amp; request price →</small>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function UpcomingProductsPage() {
  const [email, setEmail] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const savedEmail = sessionStorage.getItem(EMAIL_STORAGE_KEY);
      if (savedEmail) setEmail(savedEmail);
      const savedSent = JSON.parse(sessionStorage.getItem(SENT_STORAGE_KEY) || "{}");
      if (savedSent && typeof savedSent === "object") setSentIds(savedSent);
    } catch {
      /* Storage optional */
    }
  }, []);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of upcomingProducts) {
      const cat = item.category || "Upcoming";
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return ["All", ...Array.from(counts.keys()).sort()];
  }, []);

  const filtered = useMemo(() => {
    if (activeCategory === "All") return upcomingProducts;
    return upcomingProducts.filter((item) => (item.category || "Upcoming") === activeCategory);
  }, [activeCategory]);

  function rememberEmail(next: string) {
    setEmail(next);
    try {
      sessionStorage.setItem(EMAIL_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  async function submitInterest(item: UpcomingProduct, overrideEmail?: string) {
    const chosenEmail = (overrideEmail ?? email).trim();
    if (!isValidEmail(chosenEmail)) {
      setOpenCardId(item.id);
      setErrorById((prev) => ({
        ...prev,
        [item.id]: "Enter your email once so we can send you the price.",
      }));
      return;
    }

    setSendingId(item.id);
    setErrorById((prev) => ({ ...prev, [item.id]: "" }));
    rememberEmail(chosenEmail);

    const payload = {
      "form-name": "upcoming-interest",
      "bot-field": "",
      email: chosenEmail,
      product_id: item.id,
      product_name: item.name,
      product_category: item.category || "Upcoming",
      page_url:
        typeof window !== "undefined"
          ? `${window.location.origin}/shop/upcoming/#${item.id}`
          : `https://custombuildstudio.ca/shop/upcoming/#${item.id}`,
      subject: `Upcoming Product Price Request: ${item.name}`,
    };

    try {
      const isLocalPreview =
        typeof window !== "undefined" &&
        ["127.0.0.1", "localhost"].includes(window.location.hostname);

      if (!isLocalPreview) {
        const response = await fetch("/", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: encodeForm(payload),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
          throw new Error("Could not send request right now. Please try again.");
        }
      }

      const nextSent = { ...sentIds, [item.id]: true };
      setSentIds(nextSent);
      setOpenCardId(null);
      try {
        sessionStorage.setItem(SENT_STORAGE_KEY, JSON.stringify(nextSent));
      } catch {
        /* ignore */
      }
      trackUpcomingInterest(item.id, item.name, item.category || "Upcoming");
    } catch (err) {
      setErrorById((prev) => ({
        ...prev,
        [item.id]:
          err instanceof Error
            ? err.message
            : "Could not send request right now. Please try again.",
      }));
    } finally {
      setSendingId(null);
    }
  }

  function handleCardButton(item: UpcomingProduct) {
    if (sentIds[item.id] || sendingId === item.id) return;
    if (isValidEmail(email)) {
      void submitInterest(item, email);
    } else {
      setOpenCardId(openCardId === item.id ? null : item.id);
    }
  }

  function handleInlineSubmit(event: FormEvent, item: UpcomingProduct) {
    event.preventDefault();
    void submitInterest(item);
  }

  return (
    <>
      <ShopNav />
      <PageIntro
        eyebrow="UPCOMING PRODUCTS · EDMONTON STUDIO PREVIEW"
        title="Upcoming designs — tell us what you want first."
        description="These designs are currently in preview and not yet open for direct checkout. Enter your email once and click any item below—we’ll email you the price and early access directly."
      />

      {/* Hidden static Netlify Form definition for prerendered form detection */}
      <form
        name="upcoming-interest"
        method="POST"
        data-netlify="true"
        data-netlify-honeypot="bot-field"
        hidden
      >
        <input type="hidden" name="form-name" value="upcoming-interest" />
        <input type="text" name="bot-field" defaultValue="" />
        <input type="email" name="email" defaultValue="" />
        <input type="text" name="product_id" defaultValue="" />
        <input type="text" name="product_name" defaultValue="" />
        <input type="text" name="product_category" defaultValue="" />
        <input type="text" name="page_url" defaultValue="" />
        <input type="text" name="subject" defaultValue="" />
      </form>

      <section className="section upcoming-page-section">
        <div className="container">
          <div className="upcoming-toolbar">
            <div className="upcoming-email-bar">
              <label htmlFor="upcoming-saved-email">
                <strong>One-click price requests:</strong> enter your email once, then tap any product below
              </label>
              <div className="upcoming-email-input-row">
                <input
                  id="upcoming-saved-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => rememberEmail(e.target.value)}
                />
                {isValidEmail(email) && (
                  <span className="upcoming-email-ready" role="status">
                    ✓ 1-click ready
                  </span>
                )}
              </div>
            </div>

            <div className="upcoming-filter-pills" role="tablist" aria-label="Filter upcoming designs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  className={activeCategory === cat ? "is-active" : undefined}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="upcoming-grid">
            {filtered.map((item) => {
              const img = item.images[0];
              const isSent = Boolean(sentIds[item.id]);
              const isSending = sendingId === item.id;
              const isOpen = openCardId === item.id;
              const errMsg = errorById[item.id];
              return (
                <article key={item.id} id={item.id} className="upcoming-card">
                  <div className="upcoming-card-media">
                    {img?.src ? (
                      <img
                        src={img.thumb || img.src}
                        srcSet={`${img.thumb || img.src} 480w, ${img.src} 1200w`}
                        sizes="(max-width: 700px) 92vw, (max-width: 1050px) 46vw, 31vw"
                        alt={img.alt || item.name}
                        loading="lazy"
                        decoding="async"
                        width="900"
                        height="900"
                      />
                    ) : (
                      <div className="shop-image-pending">Preview photography pending</div>
                    )}
                    <span className="upcoming-badge">Coming Soon · Preview Only</span>
                  </div>
                  <div className="upcoming-card-body">
                    <p className="upcoming-card-category">{item.category}</p>
                    <h2>{item.name}</h2>
                    {item.description && <p className="upcoming-card-desc">{item.description}</p>}
                    <ul className="upcoming-card-meta">
                      {item.material && <li><strong>Material:</strong> {item.material}</li>}
                      {item.dimensions && <li><strong>Size:</strong> {item.dimensions}</li>}
                    </ul>
                    {item.colorOptions && item.colorOptions.length > 0 && (
                      <div className="upcoming-swatches" aria-label="Planned colour options">
                        {item.colorOptions.slice(0, 6).map((swatch) => (
                          <span
                            key={swatch.label}
                            className="upcoming-swatch-dot"
                            title={swatch.label}
                            style={{ backgroundColor: swatch.hex }}
                          />
                        ))}
                        <small>{item.colorOptions.length} planned shades</small>
                      </div>
                    )}
                    <div className="upcoming-card-action">
                      {isSent ? (
                        <div className="upcoming-sent-pill" role="status">
                          ✓ Request sent! We’ll email your price to <strong>{email}</strong>.
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="button upcoming-request-btn"
                            disabled={isSending}
                            onClick={() => handleCardButton(item)}
                          >
                            {isSending
                              ? "Sending request…"
                              : isValidEmail(email)
                                ? "Email me the price (1 click) →"
                                : "Email me if you want it →"}
                          </button>
                          {isOpen && (
                            <form
                              className="upcoming-inline-form"
                              onSubmit={(e) => handleInlineSubmit(e, item)}
                            >
                              <label className="sr-only" htmlFor={`upcoming-email-${item.id}`}>
                                Your email address
                              </label>
                              <input
                                id={`upcoming-email-${item.id}`}
                                type="email"
                                required
                                autoFocus
                                autoComplete="email"
                                placeholder="Enter your email to get the price"
                                value={email}
                                onChange={(e) => rememberEmail(e.target.value)}
                              />
                              <button type="submit" className="button" disabled={isSending}>
                                {isSending ? "Sending…" : "Send"}
                              </button>
                            </form>
                          )}
                          {errMsg && (
                            <p className="shop-checkout-error" role="alert">
                              {errMsg}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="note-panel upcoming-footer-cta">
            <div>
              <strong>Looking for something ready to ship today?</strong>
              <p>
                Every live item in our shop ships with <strong>FREE tracked Canadian shipping</strong> across provinces (or free South Edmonton pickup).
              </p>
            </div>
            <Link to="/shop/all/" className="button">
              Browse ready-to-ship shop <Arrow />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
