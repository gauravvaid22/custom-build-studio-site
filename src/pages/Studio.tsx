import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  CallToAction,
  FAQ,
  PageIntro,
  Photo,
  Process,
  QuoteLink,
} from "../components/Shared";
import Gallery from "../components/Gallery";
import { business, reviewSummary, verifiedReviews } from "../data/business";
import { useSiteContent, wholeDollars } from "../components/SiteContent";
import {
  FALLBACK_SUMMARY,
  fetchPublicReviews,
  formatReviewDate,
  type LiveReviewSummary,
  type PublicReview,
  reviewPhotoUrl,
} from "../lib/reviews";

export function About() {
  return (
    <>
      <PageIntro
        eyebrow="ABOUT CUSTOM BUILD STUDIO · EDMONTON, AB"
        title="Your local engineering & digital manufacturing partner"
        description="Uniting CAD design, 3D scanning, and engineering-grade additive manufacturing in Edmonton to help commercial teams prototype faster and keep critical operations moving."
      />
      <section className="section">
        <div className="container studio-grid">
          <div className="studio-photo">
            <Photo
              src="/images/work/custom-mouse-1.jpg"
              alt="Custom ASA-CF carbon-reinforced enclosure produced at Custom Build Studio"
              priority
            />
          </div>
          <div className="studio-copy">
            <p className="eyebrow">HOW WE OPERATE</p>
            <h2>
              Technical review, CAD engineering, and production under one roof
            </h2>
            <p>
              Custom Build Studio is an owner-operated design and fabrication
              studio in Edmonton, Alberta. Instead of routing requests through
              an automated upload broker, your team communicates directly with
              the person reviewing tolerances, selecting polymers, and running
              production.
            </p>
            <p>
              By combining industrial FDM printing (up to 305 × 305 × 400 mm),
              high-detail
              MSLA resin, parametric CAD design, and 3D scanning in one facility,
              we eliminate handoff friction—whether you need a single fit-check
              prototype before CNC machining, an obsolete MRO replacement part,
              or a repeatable low-volume batch run.
            </p>
            <p>
              We work with Alberta trades, industrial maintenance teams, fleet
              builders, and product R&amp;D companies across Canada, with
              confidential CAD handling and NDA support available on request.
            </p>
            <QuoteLink>Request a B2B quote</QuoteLink>
          </div>
        </div>
      </section>
      <Process />
      <FAQ />
      <CallToAction />
    </>
  );
}
export function Pricing() {
  const content = useSiteContent();
  const rates = [
    {
      title: "FDM Engineering Printing",
      price: `From ${wholeDollars(content.fdmStartingPriceCents)}`,
      label: "Minimum job charge · CAD",
      description:
        "Quoted around polymer grade, part volume, build time, orientation, and batch quantity.",
      items: [
        "Single validation prototypes & batch runs",
        "PA6-CF, PA12-CF, PC-FR, ASA-CF & standard polymers",
        "DFM feasibility & volume breaks confirmed upfront",
      ],
      service: "3d-printing",
    },
    {
      title: "MSLA Resin Printing",
      price: `From ${wholeDollars(content.resinStartingPriceCents)}`,
      label: "Minimum job charge · CAD",
      description:
        "High-resolution visual prototypes and micro-enclosures. Quoted by resin volume, print height, washing, UV curing, and cleanup.",
      items: [
        "Appearance prototypes, enclosures & master patterns",
        "Resin grade & surface finish confirmed first",
        "Specialty resins & custom finishing itemized separately",
      ],
      service: "resin-printing",
    },
    {
      title: "CAD Design & 3D Scanning",
      price: `${wholeDollars(content.cadHourlyRateCents)} / hour`,
      label: "Engineering rate · CAD",
      description:
        "Well-defined parts and reverse-engineering jobs may be quoted at a fixed project fee once scope is reviewed.",
      items: [
        "Parametric modeling & DFM geometry cleanup",
        "3D scan capture to editable STEP / IGES solids",
        "Deliverable formats & revisions agreed upfront",
      ],
      service: "cad-design",
    },
    {
      title: "CNC Woodworking",
      price: `From ${wholeDollars(content.cncStartingPriceCents)}`,
      label: "Project-based quotes · CAD",
      description:
        "Sheet stock, setup, routing time, and finishing determine the final commercial quote.",
      items: [
        "Commercial signage, panels & routing templates",
        "MDF, plywood & hardwood projects",
        "One-off fixtures & batch millwork",
      ],
      service: "cnc-woodworking",
    },
  ];
  return (
    <>
      <PageIntro
        eyebrow="COMMERCIAL RATES & QUOTING"
        title="Transparent project & batch pricing"
        description="Use these baseline rates to budget your project. Every RFQ receives a formal, itemized CAD quote confirming polymer selection, quantity efficiency, and delivery schedule before work begins."
      />
      <section className="section">
        <div className="container">
          <p className="small pricing-note">
            All rates in CAD. Itemized quotes confirm material selection,
            applicable GST, shipping, and any CAD or post-processing work prior
            to production.
          </p>
          <div className="pricing-grid">
            {rates.filter(r => r.service !== "cnc-woodworking").map((r) => (
              <article className="price-card" key={r.title}>
                <h2>{r.title}</h2>
                <p className="price">{r.price}</p>
                <p className="price-label">{r.label}</p>
                <p>{r.description}</p>
                <ul className="check-list">
                  {r.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
                <QuoteLink service={r.service} className="button-dark">Request quote</QuoteLink>
              </article>
            ))}
          </div>
          <div className="b2b-commercial-terms" aria-label="Commercial production and billing terms">
              <article className="b2b-term-card">
                <h3>Simple Part CAD + Test Print ($95–$185)</h3>
                <p>
                  Ideal for custom brackets, adapters, sensor mounts, and caps.
                  Includes 1–2 hours of parametric CAD from your sketch or
                  measurements plus a physical functional test print.
                </p>
              </article>
              <article className="b2b-term-card">
                <h3>Broken / Obsolete Part Rescue ($135–$295)</h3>
                <p>
                  Drop off in South Edmonton or mail in from anywhere in Canada.
                  We 3D-scan/measure the damaged part, rebuild clean CAD
                  (reinforcing weak points), and print a durable replacement.
                </p>
              </article>
              <article className="b2b-term-card">
                <h3>Enclosure, Jig or Short-Run Batch ($245–$595+)</h3>
                <p>
                  Multi-part electronics enclosures, brass heat-set insert
                  assemblies, flush 4-color labeled shop-floor jigs, and
                  repeatable 10–100+ unit production batches with GST invoicing
                  &amp; NDA support.
                </p>
              </article>
          </div>
          <div className="note-panel" style={{ marginTop: "32px" }}>
            <h2>Functional scope, stocked polymers &amp; fast RFQ tips</h2>
            <p>
              Include STEP/STL files, sketches, or dimensions, target quantity,
              operating environment (load, heat, outdoor UV), and whether you
              prefer South Edmonton pickup or tracked Canada-wide shipping.
              Core industrial polymers (Matte Black/Grey PETG, ASA, PA6-CF,
              PC-FR, 95A TPU, and Engineering Grey Resin) are stocked in-house;
              specialty non-stocked colours carry a small sourcing fee on minor
              orders.
            </p>
            <h3>Dedicated strictly to functional &amp; mechanical parts</h3>
            <p>
              To maintain fast turnaround for commercial, trade, and inventor
              clients, we focus exclusively on functional mechanical CAD and
              technical fabrication—we do not quote organic sculpting,
              figurines, tabletop miniatures, or cosplay props.
            </p>
          </div>
        </div>
      </section>
      <FAQ />
      <CallToAction />
    </>
  );
}
export function Products() {
  const title = "MagSafe & Apple Watch charging stand";
  const images = Array.from({ length: 8 }, (_, i) => ({
    src: `/images/PRODUCTS/IPHONE_MAGSAFE_HOLDER/PHOTO${i + 1}.jpg`,
    alt: `MagSafe and Apple Watch charging stand — product photograph ${i + 1}`,
  }));
  return (
    <>
      <PageIntro
        eyebrow="FROM THE STUDIO / PRODUCTS"
        title="Made for everyday use."
        description="A small collection of studio-designed pieces. Contact us to confirm colour, availability and shipping before ordering."
      />
      <div className="container note-panel"><h2>Looking for a gift with personality?</h2><p>Explore locally printed creatures, tabletop gaming pieces, planters and seasonal designs.</p><Link className="button" to="/shop">Shop Edmonton printed gifts ↗</Link></div>
      <section className="section">
        <div className="container product-layout">
          <Gallery images={images} title={title} />
          <div className="product-info">
            <p className="eyebrow">PETG · MADE TO ORDER</p>
            <h2>{title}</h2>
            <p className="price">
              $36.00 <span>CAD</span>
            </p>
            <p>
              A compact holder that brings your iPhone and Apple Watch chargers
              together, keeping your desk or bedside table organized.
            </p>
            <ul className="check-list">
              <li>Holds MagSafe and Apple Watch chargers</li>
              <li>Integrated cable organization</li>
              <li>Printed in durable PETG</li>
              <li>Custom colour requests welcome</li>
            </ul>
            <p className="product-note">
              Chargers and devices are not included. Confirm charger fit,
              colour, delivery cost and applicable taxes when ordering.
            </p>
            <a
              className="button"
              href={`mailto:${business.email}?subject=${encodeURIComponent("Product enquiry: " + title)}&body=${encodeURIComponent("Hello Custom Build Studio,\n\nI am interested in the charging stand.\nQuantity:\nPreferred colour:\nShipping location:\nCharger model:\n\nPlease confirm availability and the total price. Thank you.")}`}
            >
              Enquire About This Product ↗
            </a>
            <p className="small">
              Shipping from Canada. Payment details are confirmed directly after
              your order is agreed.
            </p>
          </div>
        </div>
      </section>
      <CallToAction />
    </>
  );
}
export function Reviews() {
  const [liveReviews, setLiveReviews] = useState<PublicReview[]>([]);
  const [summary, setSummary] = useState<LiveReviewSummary>(FALLBACK_SUMMARY);

  useEffect(() => {
    const controller = new AbortController();
    void fetchPublicReviews("", controller.signal).then((data) => {
      if (!data || controller.signal.aborted) return;
      setLiveReviews(data.reviews || []);
      if (data.summary) setSummary(data.summary);
    });
    return () => controller.abort();
  }, []);

  const totalPublic = summary.totalCount || reviewSummary.totalCount;
  const googleLink = summary.googleReviewUrl || business.googleProfile;

  return (
    <>
      <PageIntro
        eyebrow="VERIFIED CLIENT & CUSTOMER FEEDBACK"
        title="Proven quality backed by verified reviews"
        description={`Rated ${summary.rating} out of 5 across ${totalPublic} public reviews from custom-fabrication clients and studio buyers on Google Business Profile, Etsy, and our website.`}
      />
      <section className="section">
        <div className="container">
          <div className="note-panel reviews-summary-panel">
            <div className="reviews-summary-score">
              <span className="reviews-stars" aria-hidden="true">★★★★★</span>
              <strong>{summary.rating} / 5.0 Studio Rating</strong>
              <span>
                {summary.googleCount} Google reviews · {summary.etsyCount} Etsy shop reviews
                {liveReviews.length > 0 ? ` · ${liveReviews.length} website ${liveReviews.length === 1 ? "review" : "reviews"}` : ""}
              </span>
            </div>
            <p>
              Read public feedback directly on Google Business Profile and our Etsy shop, or share your experience if we’ve made a gift or custom project for you.
            </p>
            <div className="button-row">
              <Link className="button" to="/review">
                Leave a Review →
              </Link>
              <a
                className="button button-dark"
                href={googleLink}
                target="_blank"
                rel="noreferrer"
              >
                Google Reviews ({summary.googleCount}) ↗
              </a>
              <a
                className="button button-dark"
                href={business.etsyReviews}
                target="_blank"
                rel="noreferrer"
              >
                Etsy Reviews ({summary.etsyCount}) ↗
              </a>
            </div>
          </div>
          {liveReviews.length > 0 && (
            <div style={{ marginTop: "2.5rem" }}>
              <p className="eyebrow">RECENT SHOP &amp; STUDIO REVIEWS</p>
              <div className="verified-reviews-grid" aria-label="Customer website reviews">
                {liveReviews.map((r) => (
                  <blockquote className="verified-review-card" key={r.id}>
                    <div className="verified-review-top">
                      <span className="reviews-stars" aria-label={`${r.rating} out of 5 stars`}>
                        {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                      </span>
                      <span className="verified-review-badge">
                        {r.verifiedBuyer ? "Verified Buyer" : "Website Review"}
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
                              alt={`Customer photo by ${r.authorName}`}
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
                          {[r.productName, r.city, formatReviewDate(r.createdAt)]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </div>
                      {r.productId && (
                        <Link to={`/shop/${r.productId}/`}>View item →</Link>
                      )}
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          )}
          {verifiedReviews.length > 0 && (
            <div className="verified-reviews-grid" aria-label="Verified customer testimonials">
              {verifiedReviews.map((r) => (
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
                    <a href={r.source} target="_blank" rel="noreferrer">
                      Original ↗
                    </a>
                  </footer>
                </blockquote>
              ))}
            </div>
          )}
          <div className="narrow" style={{ marginTop: "3rem" }}>
            <h2>Worked with us?</h2>
            <p>
              We’d welcome your feedback.{" "}
              <Link className="inline-link" to="/review">
                Leave a product or studio review
              </Link>
              ,{" "}
              <a className="inline-link" href={googleLink} target="_blank" rel="noreferrer">
                review us on Google ↗
              </a>{" "}
              or{" "}
              <a className="inline-link" href={`mailto:${business.email}`}>
                contact the studio
              </a>{" "}
              directly.
            </p>
          </div>
        </div>
      </section>
      <CallToAction />
    </>
  );
}
export function Privacy() {
  return (
    <>
      <PageIntro
        eyebrow="YOUR ENQUIRY"
        title="Privacy information"
        description="How information submitted through this website is used."
      />
      <section className="section">
        <div className="container narrow prose">
          <h2>Project enquiries</h2>
          <p>
            The quote form collects your name, email, project description and
            any optional contact details, files and project information you
            choose to provide. Custom Build Studio uses this information to
            review your request, prepare a quote and communicate about your
            project.
          </p>
          <h2>Form processing</h2>
          <p>
            The website is hosted on Netlify. Form submissions and uploads are
            processed through Netlify Forms. Please share only files needed to
            discuss your project and avoid uploading sensitive personal
            documents. For large project files, you can provide a download link
            and control access through your file-sharing service.
          </p>
          <h2>Shop orders</h2>
          <p>
            Your cart is saved on your device. When you continue to checkout,
            Shopify processes your contact information, shipping address,
            payment and order details so your purchase can be completed and
            fulfilled. Shopify handles payment information on its secure
            checkout; this website does not receive or store your full card
            details. Contact the studio to request correction or deletion of
            information we control, subject to transaction records we must
            retain.
          </p>
          <h2>Personalized product photos</h2>
          <p>
            If you order a personalized lithophane lamp, the photograph you
            provide is stored in private, unlisted Netlify Blob storage and a
            reference is attached to the Shopify order. Custom Build Studio
            uses the image only to prepare and produce your order. Do not
            upload sensitive documents or images you do not have permission to
            use. Contact the studio to request deletion after fulfillment.
          </p>
          <h2>Website analytics</h2>
          <p>
            We measure quote starts and clicks on the business phone link as
            well as successful requests. Campaign tags and advertising click
            identifiers may be retained in session storage for the current
            browser tab so a later quote can be attributed to its advertising
            visit.
          </p>
          <p>
            The production website uses Google Analytics and Google Ads tags to
            measure site visits and quote-request conversions. These services
            may use cookies and process technical information about your visit.
            Your form field values and uploaded files are not included in the
            analytics events sent by this website.
          </p>
          <h2>Questions about your information</h2>
          <p>
            To ask about information you have sent or request its deletion,
            contact <a href={`mailto:${business.email}`}>{business.email}</a>.
          </p>
        </div>
      </section>
    </>
  );
}
export function ThankYou() {
  const location = useLocation();
  const submitted = location.state?.submitted;
  return (
    <section className="section success-section">
      <div className="container narrow">
        <p className="eyebrow">
          {submitted ? "REQUEST RECEIVED" : "CUSTOM BUILD STUDIO"}
        </p>
        <h1>
          {submitted
            ? "Thank you. Let’s take the next step."
            : "Thanks for getting in touch."}
        </h1>
        <p className="lead">
          {submitted
            ? "Your project details have been sent. We’ll review your request and respond using the contact details you provided."
            : "If you submitted a quote request, we’ll review your details and get in touch. Have another question? Contact the studio directly."}
        </p>
        <div className="note-panel">
          <h2>What happens next?</h2>
          <p>
            We’ll discuss the design, materials and timing, then confirm a quote
            before starting work.
          </p>
          <p>
            Need to add something? Email{" "}
            <a className="inline-link" href={`mailto:${business.email}`}>
              {business.email}
            </a>
            .
          </p>
        </div>
        <Link className="button button-dark" to="/work">
          Explore Our Work ↗
        </Link>
      </div>
    </section>
  );
}
export function NotFound() {
  return (
    <section className="section success-section">
      <div className="container narrow">
        <p className="eyebrow">404 / PAGE NOT FOUND</p>
        <h1>Let’s get you back on track.</h1>
        <p className="lead">
          This page isn’t here. Explore our services or tell us about the
          project you have in mind.
        </p>
        <div className="button-row">
          <Link className="button button-dark" to="/">
            Back to Home
          </Link>
          <QuoteLink />
        </div>
      </div>
    </section>
  );
}
