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
import { business, reviewSummary } from "../data/business";
import { useShopifyCatalog } from "../components/ShopifyCatalog";

export default function Home() {
  const { products } = useLiveCatalog();
  const { sale, nameFor } = useShopifyCatalog();
  const feature = useShopFeature();
  const merchandising = useShopMerchandising();
  const coverProduct = products.find(product => product.id === feature.coverProduct) || products.find(product=>!('variantOf' in product) && !('listingGroup' in product))!;
  const shopTiles = [coverProduct, ...feature.featuredIds.filter(id => id !== coverProduct?.id).map(id => products.find(product => product.id === id)!).filter(Boolean)].filter((product): product is (typeof products)[number]=>Boolean(product)).slice(0, 3);
  const tileDisplayName = (fullName: string, isMain: boolean) => {
    const trimmed = fullName.trim();
    if (isMain && trimmed.length <= 44) return trimmed;
    const beforeDash = trimmed.split(/\s+—\s+/)[0]?.trim();
    return beforeDash && beforeDash.length >= 10 ? beforeDash : trimmed;
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="orange-line" />
              COMMERCIAL DESIGN &amp; FABRICATION · EDMONTON, AB
            </p>
            <h1 className="home-hero-title">
              Custom 3D Fabrication &amp; Engineering{" "}
              <span>for Canadian Business</span>
            </h1>
            <p className="hero-description">
              Custom 3D printing in engineering polymers, CAD modeling, 3D
              scanning, and low-volume production for commercial and industrial
              teams across Canada.
            </p>
            <div className="hero-paths" aria-label="Choose what you need">
              <Link className="hero-path hero-path-primary" to="/services">
                <span className="hero-path-icon" aria-hidden="true">✳</span>
                <span><strong>Custom services (B2B)</strong><small>Prototyping, reverse engineering &amp; batch runs</small></span>
                <Arrow />
              </Link>
              <Link className="hero-path" to="/shop">
                <span className="hero-path-icon" aria-hidden="true">◇</span>
                <span><strong>Studio product shop</strong><small>Ready-to-ship locally crafted products &amp; gifts</small></span>
                <Arrow />
              </Link>
            </div>
            <p className="hero-note">Have STEP/STL files, drawings, or a discontinued OEM part? <Link to="/contact">Request a B2B quote ↗</Link></p>
          </div>
          <div className="hero-visual">
            <div className="hero-frame">
              <Photo
                src="/images/work/pa6cf-gear-mount-1.jpg"
                alt="Custom Build Studio’s PA6-CF printed gear and motor mount assembly"
                priority
                sizes="(max-width: 800px) 100vw, 52vw"
              />
              <span className="frame-label">PRODUCTION SAMPLE / PA6-CF</span>
              <span className="frame-cross" aria-hidden="true">
                +
              </span>
            </div>
            <Link to="/work/gear-mount" className="hero-caption">
              <div>
                <span className="small">COMMERCIAL PROJECT · PA6-CF CARBON NYLON</span>
                <strong>Gear &amp; motor mount assembly</strong>
              </div>
              <Arrow />
            </Link>
          </div>
        </div>
        <div className="container hero-bottom">
          <span>SPECS → CAD &amp; DFM → PROTOTYPE → PRODUCTION</span>
          <a href="#capabilities">
            Explore B2B capabilities <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>
      <div className="trust-strip">
        <div className="container">
          <Link to="/reviews">
            ★★★★★ {reviewSummary.rating} Rated · {reviewSummary.totalCount} Verified Client Reviews
          </Link>
          <a href={business.googleProfile} target="_blank" rel="noreferrer">
            Read our Google reviews ↗
          </a>
          <span>Edmonton, AB · Engineering Polymers &amp; Reverse Engineering</span>
        </div>
      </div>
      <section id="capabilities" className="section">
        <div className="container">
          <SectionHeading
            eyebrow="COMMERCIAL CAPABILITIES"
            title="Integrated digital manufacturing and engineering"
            description="Functional prototypes, reverse-engineered MRO replacement parts, and repeatable small-batch production under one roof in Edmonton."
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
                  {s.id === "cnc-woodworking"
                    ? "SIGNS · PANELS · COMPONENTS"
                    : s.id === "3d-scanning"
                      ? "CAPTURE · RECONSTRUCT · REPRODUCE"
                      : s.id === "cad-design"
                        ? "PARAMETRIC CAD · DFM · STEP/IGES"
                        : "PROTOTYPES · END-USE PARTS · BATCH RUNS"}
                </span>
              </Link>
            ))}
          </div>
          <div className="home-b2b-capabilities-strip" aria-label="Available engineering materials and capabilities">
            <span>PA6-CF</span>
            <span>PA12-CF / GF</span>
            <span>PC-FR</span>
            <span>ASA-CF</span>
            <span>PET-CF</span>
            <span>PPS-CF</span>
            <span>305 × 305 × 400 mm FDM</span>
            <span>MSLA High-Detail Resin</span>
            <span>STEP / IGES / STL</span>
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
              <li>Confidential CAD handling with NDA available on request</li>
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
      <section className="home-shop-feature" aria-labelledby="home-shop-title">
        <div className="container home-shop-feature-grid">
          <div className="home-shop-copy">
            <p className="eyebrow">STUDIO RETAIL DIVISION · {feature.eyebrow}</p>
            <h2 id="home-shop-title">{feature.title}</h2>
            <p>{feature.description}</p>
            <div className="button-row">
              <Link className="button" to={`/shop/${feature.destination}/`}>
                {feature.buttonLabel} <Arrow />
              </Link>
              <Link className="button button-outline" to="/shop/">
                Browse Studio Shop <Arrow />
              </Link>
            </div>
            <ul className="home-shop-points" aria-label="Shopping benefits">
              <li>Crafted in Edmonton</li>
              <li>Secure Shopify checkout</li>
              <li>$8.99 flat-rate Canadian shipping · Free on orders $80+ CAD</li>
            </ul>
          </div>
          <div className="home-shop-gallery" aria-label="Featured studio shop products">
            {shopTiles.map((product, index) => {
              const fullName = nameFor(product.id, product.name);
              const shortName = tileDisplayName(fullName, index === 0);
              return (
                <Link
                  className={`home-shop-tile${index === 0 ? " home-shop-tile-main" : ""}`}
                  key={product.id}
                  to={`/shop/${"listingGroup" in product ? product.listingGroup : product.id}/`}
                  aria-label={fullName}
                >
                  <img src={product.images[index === 0 ? feature.imageIndex : 0].src} alt={product.images[index === 0 ? feature.imageIndex : 0].alt} loading="lazy" width="900" height="900" />
                  <span><strong>{shortName}</strong><small>Explore this product ↗</small></span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      {sale && <section className="container shop-sale-feature home-sale-feature" aria-label="Current shop sale">
        <div>
          <p className="eyebrow">LIMITED-TIME OFFER · {sale.percentage}% OFF</p>
          <h2>{sale.title}</h2>
          <p>Explore {sale.productIds.length} selected {sale.productIds.length === 1 ? "product" : "products"} at sale prices, with free Edmonton pickup or $8.99 flat-rate Canadian shipping (free $80+ CAD).</p>
          <Link className="button" to={merchandising.activeSeason === "christmas" && sale.collectionId === "christmas" ? "/shop/christmas-special/" : "/shop/sale"}>Shop {sale.percentage}% off <Arrow /></Link>
        </div>
      </section>}
      <ModelDiscoveryTeaser placement="home" />
      <FAQ />
      <CallToAction />
    </>
  );
}
