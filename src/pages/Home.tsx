import { useLiveCatalog } from "../lib/catalogAvailability";
import { ModelDiscoveryTeaser } from "../components/ModelDiscovery";
import { useShopFeature, useShopMerchandising } from "../components/SiteContent";
import { Link } from "react-router-dom";
import {
  Arrow,
  CallToAction,
  FAQ,
  Photo,
  Process,
  ProjectCard,
  QuoteLink,
  SectionHeading,
} from "../components/Shared";
import { services } from "../data/services";
import projects from "../data/projects.json";
import { business, reviewSummary, verifiedReviews } from "../data/business";
import { useShopifyCatalog } from "../components/ShopifyCatalog";
import { lowestProductPrice } from "../lib/shopDiscovery";
import { money } from "../components/Cart";

export default function Home() {
  const { products } = useLiveCatalog();
  const { sale, nameFor, priceFor } = useShopifyCatalog();
  const feature = useShopFeature();
  const merchandising = useShopMerchandising();
  const coverProduct =
    products.find((product) => product.id === feature.coverProduct) ||
    products.find((product) => !("variantOf" in product) && !("listingGroup" in product))!;
  const shopTiles = [
    coverProduct,
    ...feature.featuredIds
      .filter((id) => id !== coverProduct?.id)
      .map((id) => products.find((product) => product.id === id)!)
      .filter(Boolean),
  ]
    .filter((product): product is (typeof products)[number] => Boolean(product))
    .slice(0, 5);
  const tileDisplayName = (fullName: string, isMain: boolean) => {
    const trimmed = fullName.trim();
    if (isMain && trimmed.length <= 44) return trimmed;
    const beforeDash = trimmed.split(/\s+—\s+/)[0]?.trim();
    return beforeDash && beforeDash.length >= 10 ? beforeDash : trimmed;
  };
  const homeReviews = verifiedReviews.slice(0, 3);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="orange-line" />
              EDMONTON ENGINEERING &amp; 3D FABRICATION STUDIO · CANADA-WIDE
            </p>
            <h1 className="home-hero-title">
              Functional CAD Design,{" "}
              <span>Prototyping &amp; 3D Printing</span>
            </h1>
            <p className="hero-description">
              Technical mechanical CAD modeling, rapid functional prototypes,
              reverse-engineered replacement parts &amp; short-run production in{" "}
              <strong>PA6-CF, PC-FR, ASA &amp; PETG</strong>. Meet in-person in
              South Edmonton—or consult by phone &amp; ship coast-to-coast across Canada.
            </p>
            <div className="hero-paths" aria-label="Choose what you need">
              <Link className="hero-path hero-path-primary" to="/services">
                <span className="hero-path-icon" aria-hidden="true">✳</span>
                <span>
                  <strong>Custom CAD, Prototyping &amp; Printing</strong>
                  <small>Functional design ($75/hr), engineering polymers &amp; batch runs (from $35)</small>
                </span>
                <Arrow />
              </Link>
              <Link className="hero-path" to="/shop">
                <span className="hero-path-icon" aria-hidden="true">◇</span>
                <span>
                  <strong>Studio Gift Shop</strong>
                  <small>FREE Canadian shipping · Ready-made lamps, planters &amp; personalized gifts</small>
                </span>
                <Arrow />
              </Link>
            </div>
            <p className="hero-note">
              Have a sketch, broken part, or STEP/STL file?{" "}
              <Link to="/contact">Request a functional CAD or print quote ↗</Link>
              {" · "}
              <a href={`tel:${business.telephone}`}>Call {business.phone}</a>
            </p>
          </div>
          <div className="hero-visual">
            <div className="hero-frame">
              <Photo
                src="/images/work/pa6cf-gear-mount-1.jpg"
                alt="Functional 3D printed gear and motor mount assembly engineered in PA6-CF carbon-reinforced nylon"
                priority
                sizes="(max-width: 900px) 100vw, 48vw"
              />
              <span className="frame-label">EDMONTON STUDIO · FUNCTIONAL CAD &amp; PA6-CF / PC-FR FABRICATION</span>
              <span className="frame-cross" aria-hidden="true">
                +
              </span>
            </div>
            <div className="hero-dual-captions">
              <Link to="/services/cad-design" className="hero-caption">
                <div>
                  <span className="small">EDMONTON IN-PERSON &amp; CANADA-WIDE</span>
                  <strong>Functional Mechanical CAD &amp; Prototyping</strong>
                </div>
                <Arrow />
              </Link>
              {coverProduct && (
                <Link to={`/shop/${coverProduct.id}/`} className="hero-caption hero-caption-shop">
                  {coverProduct.images[0]?.thumb && (
                    <img
                      src={coverProduct.images[0].thumb}
                      alt=""
                      width="48"
                      height="48"
                      className="hero-caption-thumb"
                    />
                  )}
                  <div>
                    <span className="small">STUDIO GIFT SHOP · FREE CA SHIPPING</span>
                    <strong>{tileDisplayName(nameFor(coverProduct.id, coverProduct.name), true)}</strong>
                  </div>
                  <Arrow />
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="container hero-bottom">
          <span>MEET LOCALLY IN SOUTH EDMONTON OR SHIP TRACKED ACROSS CANADA · FUNCTIONAL PARTS ONLY (NO FIGURINES)</span>
          <a href="#capabilities">
            Explore engineering capabilities <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>
      <div className="trust-strip">
        <div className="container">
          <Link to="/reviews">
            ★★★★★ {reviewSummary.rating} Rated · {reviewSummary.totalCount} Verified Google &amp; Etsy Reviews
          </Link>
          <Link to="/services/cad-design">
            Functional CAD &amp; Reverse Engineering · South Edmonton &amp; Canada-Wide
          </Link>
          <a href={business.googleProfile} target="_blank" rel="noreferrer">
            Read our Google reviews ↗
          </a>
        </div>
      </div>

      {/* Commercial B2B Capabilities — Primary Track */}
      <section id="capabilities" className="section">
        <div className="container">
          <SectionHeading
            eyebrow="FUNCTIONAL DESIGN & DIGITAL MANUFACTURING (B2B)"
            title="From rough sketch or broken part to tested functional hardware"
            description="Meet face-to-face in South Edmonton or collaborate by phone/video anywhere in Canada. We design practical mechanical CAD models and manufacture functional prototypes, jigs, and MRO parts in-house."
          >
            <Link to="/services" className="text-link">
              Explore B2B services <Arrow />
            </Link>
          </SectionHeading>
          <div className="services-grid">
            {services.map((s) => (
              <Link
                to={`/services/${s.id}`}
                className="service-card"
                key={s.id}
              >
                <div className="service-card-top">
                  <span>{s.number} /</span>
                  <Arrow />
                </div>
                <h3>{s.name}</h3>
                <p>{s.description}</p>
                <span className="service-card-bottom">
                  {s.id === "3d-scanning"
                    ? "CAPTURE · RECONSTRUCT · REPRODUCE"
                    : s.id === "cad-design"
                      ? "PARAMETRIC CAD · DFM · STEP/IGES"
                      : "PROTOTYPES · JIGS · BATCH RUNS"}
                </span>
              </Link>
            ))}
          </div>
          <div className="home-b2b-capabilities-strip" aria-label="Available engineering materials and capabilities">
            <Link to="/services/cad-design">Functional CAD ($75/hr)</Link>
            <Link to="/services/fdm-3d-printing#fdm-printing">PA6-CF</Link>
            <Link to="/services/fdm-3d-printing#fdm-printing">PA12-CF / GF</Link>
            <Link to="/services/fdm-3d-printing#fdm-printing">PC-FR</Link>
            <Link to="/services/fdm-3d-printing#fdm-printing">ASA-CF</Link>
            <Link to="/services/fdm-3d-printing#fdm-printing">Flush 4-Color Jig Labels</Link>
            <Link to="/services/fdm-3d-printing">305 × 305 × 400 mm FDM</Link>
            <Link to="/services/resin-3d-printing">MSLA Micro-Enclosures</Link>
            <Link to="/services/3d-scanning">Scan-to-STEP</Link>
          </div>
        </div>
      </section>

      {/* Elevated Dual-Track Studio Retail Showcase with Live CAD Prices */}
      <section className="home-shop-feature" aria-labelledby="home-shop-title">
        <div className="container home-shop-feature-grid">
          <div className="home-shop-copy">
            <p className="eyebrow">STUDIO RETAIL SHOP · FREE CANADIAN SHIPPING</p>
            <h2 id="home-shop-title">{feature.title}</h2>
            <p>{feature.description}</p>
            <div className="home-shop-category-pills" aria-label="Shop categories">
              <Link to="/shop/roses-hearts-gifts/">Valentine’s &amp; Roses</Link>
              <Link to="/shop/personalized-gifts/">Lamps &amp; Photo</Link>
              <Link to="/shop/planters/">Planters</Link>
              <Link to="/shop/pet-accessories/">Pets</Link>
              <Link to="/shop/home-decor/">Home &amp; Décor</Link>
              <Link to="/shop/gaming-desk/">Desk &amp; Gaming</Link>
              <Link to="/shop/upcoming/">Upcoming Preview</Link>
            </div>
            <div className="button-row">
              <Link className="button" to="/shop/">
                Shop All Bestsellers <Arrow />
              </Link>
              <Link className="button button-outline" to="/shop/upcoming/">
                Preview Upcoming Designs <Arrow />
              </Link>
            </div>
            <ul className="home-shop-points" aria-label="Shopping benefits">
              <li>FREE tracked Canadian shipping across provinces</li>
              <li>Crafted to order in Edmonton · Secure Shopify checkout</li>
              <li>Free South Edmonton pickup (+10% off your next order)</li>
            </ul>
          </div>
          <div className="home-shop-gallery home-shop-gallery-priced" aria-label="Featured studio shop products">
            {shopTiles.map((product, index) => {
              const fullName = nameFor(product.id, product.name);
              const shortName = tileDisplayName(fullName, index === 0);
              const rawImg = product.images[index === 0 ? feature.imageIndex : 0] || product.images[0];
              const imgSrc = index === 0 ? (rawImg?.src || rawImg?.thumb || "") : (rawImg?.thumb || rawImg?.src || "");
              const imgSrcSet = rawImg?.thumb && rawImg?.src && rawImg.thumb !== rawImg.src
                ? `${rawImg.thumb} 480w, ${rawImg.src} 1200w`
                : undefined;
              const cardPrice = lowestProductPrice(product, priceFor);
              const hasVariants = "variants" in product && Array.isArray(product.variants) && product.variants.length > 1;
              return (
                <Link
                  className={`home-shop-tile${index === 0 ? " home-shop-tile-main" : ""}`}
                  key={product.id}
                  to={`/shop/${"listingGroup" in product && product.listingGroup ? product.listingGroup : product.id}/`}
                  aria-label={`${fullName} — ${money(cardPrice)} CAD`}
                >
                  {imgSrc && (
                    <img
                      src={imgSrc}
                      srcSet={imgSrcSet}
                      sizes={index === 0 ? "(max-width: 800px) 100vw, 40vw" : "(max-width: 800px) 50vw, 22vw"}
                      alt={rawImg?.alt || fullName}
                      loading={index < 2 ? "eager" : "lazy"}
                      width="900"
                      height="900"
                    />
                  )}
                  <span>
                    <strong>{shortName}</strong>
                    <small className="home-shop-price-line">
                      {hasVariants ? "From " : ""}{money(cardPrice)} CAD · Free CA Shipping ↗
                    </small>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {sale && (
        <section className="container shop-sale-feature home-sale-feature" aria-label="Current shop sale">
          <div>
            <p className="eyebrow">LIMITED-TIME OFFER · {sale.percentage}% OFF</p>
            <h2>{sale.title}</h2>
            <p>
              Explore {sale.productIds.length} selected{" "}
              {sale.productIds.length === 1 ? "product" : "products"} at sale
              prices, with FREE tracked Canadian shipping or free Edmonton pickup.
            </p>
            <Link className="button" to="/shop/sale">
              Shop {sale.percentage}% off <Arrow />
            </Link>
          </div>
        </section>
      )}

      {/* Verified Reviews Strip */}
      <section className="section home-reviews-section" aria-labelledby="home-reviews-title">
        <div className="container">
          <SectionHeading
            eyebrow={`★★★★★ ${reviewSummary.rating} RATED · ${reviewSummary.totalCount} VERIFIED REVIEWS`}
            title="Trusted by Edmonton businesses & gift buyers across Canada"
          >
            <Link to="/reviews" className="text-link">
              Read all reviews <Arrow />
            </Link>
          </SectionHeading>
          <div className="home-reviews-grid">
            {homeReviews.map((rev) => (
              <article key={rev.id} className="home-review-card">
                <p className="home-review-stars" aria-label="5 out of 5 stars">★★★★★</p>
                <blockquote>“{rev.text}”</blockquote>
                <footer>
                  <strong>{rev.name}</strong>
                  <span>{rev.context}</span>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section work-section">
        <div className="container">
          <SectionHeading
            eyebrow="COMMERCIAL PORTFOLIO"
            title="Proven industrial &amp; engineering components"
            description="Functional brackets, flame-retardant batch arrays, fit-check prototypes, and high-temperature adapters built to real operating requirements."
          >
            <Link to="/work" className="text-link">
              View full portfolio <Arrow />
            </Link>
          </SectionHeading>
          <div className="project-grid">
            {["wire-routing", "caliper-prototype", "heater-adapter"].map((id) => (
              <ProjectCard
                key={id}
                project={projects.find((p) => p.id === id)!}
              />
            ))}
          </div>
        </div>
      </section>
      <section className="section studio-section">
        <div className="container studio-grid">
          <div className="studio-photo">
            <Photo
              src="/images/work/6.jpg"
              alt="Close-up of a batch of printed PC-FR wire-routing modules"
            />
            <span className="image-caption">
              BATCH PRODUCTION · FLAME-RETARDANT PC-FR
            </span>
          </div>
          <div className="studio-copy">
            <p className="eyebrow">DIRECT ENGINEERING PARTNERSHIP</p>
            <h2>Engineered for the environment your part operates in</h2>
            <p>
              Industrial and commercial components cannot rely on guesswork. Every
              project begins with a technical review of mechanical load, thermal
              exposure, chemical or UV conditions, and mating tolerances.
            </p>
            <p>
              Custom Build Studio unites CAD design, 3D scanning, and
              engineering-grade additive manufacturing in Edmonton—giving your
              team direct technical communication from prototype validation
              through repeatable low-volume runs.
            </p>
            <ul className="check-list">
              <li>Direct DFM and material consultation before production</li>
              <li>Engineering polymers matched to load, heat, and outdoor service</li>
              <li>
                Confidential CAD handling with a{" "}
                <Link to="/nda" style={{ textDecoration: "underline", fontWeight: 600 }}>
                  Mutual NDA
                </Link>{" "}
                ready to sign online
              </li>
            </ul>
            <div className="button-row">
              <QuoteLink>Request a B2B quote</QuoteLink>
              <Link className="text-link" to="/about">
                About our facility <Arrow />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <Process />
      <ModelDiscoveryTeaser placement="home" />
      <FAQ />
      <CallToAction />
    </>
  );
}
