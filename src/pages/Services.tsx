import { Link, useParams } from "react-router-dom";
import {
  Arrow,
  CallToAction,
  Photo,
  Process,
  ProjectCard,
  QuoteLink,
} from "../components/Shared";
import { services } from "../data/services";
import projects from "../data/projects.json";
import { business } from "../data/business";
import {
  allServices,
  printingPages,
  quoteServiceId,
  serviceDetails,
} from "../data/landing";
import { useSiteContent, wholeDollars } from "../components/SiteContent";

function ServiceStartIcon({ type }: { type: "file" | "part" | "idea" | "wood" }) {
  const paths = {
    file: <><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h5"/></>,
    part: <><path d="m4 8 8-5 8 5v9l-8 5-8-5zM4 8l8 5 8-5M12 13v9"/><circle cx="12" cy="8" r="2"/></>,
    idea: <><path d="M8 14c-1.4-1.2-2-2.6-2-4.2a6 6 0 0 1 12 0c0 1.6-.6 3-2 4.2-.8.7-1 1.2-1 2H9c0-.8-.2-1.3-1-2ZM9 19h6M10 22h4"/></>,
    wood: <><path d="M4 5h16v14H4zM8 5v14M15 5v14M4 11h16M11 8c1 1 1 2 0 3M18 13c-1 1-1 2 0 3"/></>,
  };
  return <svg className="service-start-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type]}</svg>;
}

const B2B_INDUSTRIES = [
  {
    code: "01 / INDUSTRIAL & MRO",
    name: "Industrial Equipment & MRO",
    description: "Carbon-nylon gears, centering rings, mounting brackets, and discontinued OEM replacement components.",
  },
  {
    code: "02 / ENERGY & FIELD",
    name: "Energy, HVAC & Field Ops",
    description: "Flame-retardant PC-FR cable routing arrays, high-temp polycarbonate duct adapters, and field-ready housings.",
  },
  {
    code: "03 / AUTOMOTIVE & FLEET",
    name: "Automotive, Fleet & Overland",
    description: "ASA-CF pre-machining fit-check prototypes, UV-resistant ASA exterior emblems, and custom instrument mounts.",
  },
  {
    code: "04 / TRADES & TOOLING",
    name: "Trades, Construction & Jigs",
    description: "Repeatable tracing templates, alignment jigs, custom vacuum adapters, and durable shop floor fixtures.",
  },
  {
    code: "05 / PRODUCT R&D",
    name: "Product & Electronics R&D",
    description: "Rapid CAD iteration, smooth MSLA appearance prototypes, custom sensor enclosures, and bridge production runs.",
  },
];

function B2BSpecStrip() {
  const content = useSiteContent();
  return (
    <div className="b2b-spec-strip" aria-label="Commercial production specifications">
      <div className="container b2b-spec-strip-grid">
        <div className="b2b-spec-item">
          <strong>{content.fdmBuildVolume}</strong>
          <span>Max FDM build envelope · engineering polymers</span>
        </div>
        <div className="b2b-spec-item">
          <strong>PA6-CF · PA12-CF · PC-FR · ASA-CF</strong>
          <span>Reinforced, flame-retardant &amp; UV-stable filaments</span>
        </div>
        <div className="b2b-spec-item">
          <strong>Qty 1 to 100+ Units</strong>
          <span>Single functional prototypes &amp; repeatable short runs</span>
        </div>
        <div className="b2b-spec-item">
          <strong>Edmonton In-Person · Ship CA</strong>
          <span>Meet locally in South Edmonton or consult &amp; ship Canada-wide</span>
        </div>
      </div>
    </div>
  );
}

function CapabilitiesMatrix() {
  const content = useSiteContent();
  return (
    <section className="section b2b-matrix-section" aria-labelledby="capabilities-matrix-title">
      <div className="container">
        <p className="eyebrow">TECHNICAL SPECIFICATIONS</p>
        <h2 id="capabilities-matrix-title">Process &amp; capability comparison</h2>
        <p className="section-description">
          Match your component’s dimensional envelope, polymer requirements, and deliverable format to the right in-house workflow.
        </p>
        <div
          className="b2b-matrix-wrap"
          tabIndex={0}
          role="region"
          aria-label="Process and capability comparison table"
        >
          <table className="b2b-matrix-table">
            <thead>
              <tr>
                <th scope="col">Capability</th>
                <th scope="col">Envelope / Output</th>
                <th scope="col">Materials &amp; Formats</th>
                <th scope="col">Primary Commercial Use</th>
                <th scope="col">Starting Rate</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="Capability">FDM Engineering Printing</td>
                <td data-label="Envelope / Output" className="b2b-spec-mono">{content.fdmBuildVolume}</td>
                <td data-label="Materials & Formats">PA6-CF, PA12-CF/GF, PC-FR, ASA-CF, PET-CF, PPS-CF, ASA, PETG, ABS, TPU</td>
                <td data-label="Primary Commercial Use">Functional prototypes, MRO parts, brackets, fixtures &amp; small-batch production</td>
                <td data-label="Starting Rate" className="b2b-spec-mono">From {wholeDollars(content.fdmStartingPriceCents)}&nbsp;CAD</td>
              </tr>
              <tr>
                <td data-label="Capability">MSLA Resin Printing</td>
                <td data-label="Envelope / Output" className="b2b-spec-mono">{content.resinBuildVolume}</td>
                <td data-label="Materials & Formats">High-resolution photopolymer resins · 0.02–0.15 mm layer heights</td>
                <td data-label="Primary Commercial Use">Smooth appearance prototypes, micro-enclosures, master patterns &amp; scale models</td>
                <td data-label="Starting Rate" className="b2b-spec-mono">From {wholeDollars(content.resinStartingPriceCents)}&nbsp;CAD</td>
              </tr>
              <tr>
                <td data-label="Capability">CAD Design &amp; DFM</td>
                <td data-label="Envelope / Output" className="b2b-spec-mono">Parametric 3D CAD</td>
                <td data-label="Materials & Formats">STEP, IGES, STL, 3MF · DFM optimization for print or machining</td>
                <td data-label="Primary Commercial Use">New enclosures, mechanical components, assembly fit-checks &amp; file prep</td>
                <td data-label="Starting Rate" className="b2b-spec-mono">{wholeDollars(content.cadHourlyRateCents)}&nbsp;CAD&nbsp;/&nbsp;hr</td>
              </tr>
              <tr>
                <td data-label="Capability">3D Scanning &amp; Reverse Eng.</td>
                <td data-label="Envelope / Output" className="b2b-spec-mono">Scan-to-CAD Pipeline</td>
                <td data-label="Materials & Formats">Mesh capture reconstructed to clean editable STEP / IGES solids</td>
                <td data-label="Primary Commercial Use">Obsolete OEM part replication, wear restoration &amp; retrofit bracket design</td>
                <td data-label="Starting Rate" className="b2b-spec-mono">{wholeDollars(content.scanningHourlyRateCents)}&nbsp;CAD&nbsp;/&nbsp;hr</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function IndustriesServed() {
  return (
    <section className="section b2b-industries-section" aria-labelledby="industries-title">
      <div className="container">
        <p className="eyebrow">COMMERCIAL APPLICATIONS</p>
        <h2 id="industries-title">Built for demanding commercial sectors</h2>
        <p className="section-description">
          Real industrial, trade, fleet, and product-development teams across Edmonton and Canada rely on Custom Build Studio when off-the-shelf hardware falls short.
        </p>
        <div className="b2b-industries-grid">
          {B2B_INDUSTRIES.map((industry) => (
            <article className="b2b-industry-card" key={industry.code}>
              <span className="b2b-industry-code">{industry.code}</span>
              <h3>{industry.name}</h3>
              <p>{industry.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Services() {
  return (
    <>
      <section className="page-intro service-page-intro">
        <div className="container service-intro-layout">
          <div>
            <p className="eyebrow">COMMERCIAL FABRICATION · EDMONTON, ALBERTA</p>
            <h1>Custom 3D Printing, CAD &amp; Reverse Engineering for Business</h1>
            <p className="lead">
              From single functional prototypes and reverse-engineered MRO parts to repeatable small-batch production runs—engineered and manufactured in-house to your specifications.
            </p>
            <div className="service-hero-actions">
              <QuoteLink>Request a B2B quote</QuoteLink>
              <Link className="text-link" to="/work">
                View engineering portfolio <Arrow />
              </Link>
            </div>
          </div>
          <div className="service-intro-graphic" aria-hidden="true">
            <span className="service-graphic-index">CBS / SPEC → CAD → PRODUCTION</span>
            <svg viewBox="0 0 440 320" fill="none" role="presentation">
              <path className="service-graphic-ghost" d="M91 101h179l77 58v96H168l-77-58v-96Z" />
              <path className="service-graphic-shell" d="M107 85h179l61 74v80H168l-61-58V85Z" />
              <path className="service-graphic-face" d="M107 85h179l61 74H168l-61-74Z" />
              <path className="service-graphic-edge" d="M168 159v80M347 159v80M107 85v96l61 58" />
              <circle className="service-graphic-hole" cx="229" cy="121" r="28" />
              <circle className="service-graphic-hole-inner" cx="229" cy="121" r="14" />
              <path className="service-graphic-measure" d="M102 59h188M102 52v14M290 52v14M370 157v84M363 157h14M363 241h14M78 82v102M71 82h14M71 184h14" />
              <circle className="service-graphic-point" cx="107" cy="85" r="4" />
              <circle className="service-graphic-point" cx="347" cy="159" r="4" />
            </svg>
            <span className="service-graphic-caption">DFM REVIEW · ENGINEERING POLYMERS · REPEATABLE OUTPUT</span>
          </div>
        </div>
      </section>
      <B2BSpecStrip />
      <section className="section service-start-section" aria-labelledby="service-start-title">
        <div className="container">
          <p className="eyebrow">PROJECT ENTRY POINTS</p>
          <h2 id="service-start-title">Select your starting point</h2>
          <div className="service-start-grid">
            <Link to="/services/cad-design"><ServiceStartIcon type="idea"/><strong>Technical spec, sketch or idea</strong><small>Functional parametric CAD &amp; physical prototype test</small><Arrow /></Link>
            <Link to="/services/3d-scanning"><ServiceStartIcon type="part"/><strong>Broken or obsolete part</strong><small>Edmonton drop-off or Canada-wide mail-in reverse eng.</small><Arrow /></Link>
            <Link to="/services/3d-printing"><ServiceStartIcon type="file"/><strong>Ready STEP or STL files</strong><small>Engineering FDM (from $35) &amp; MSLA resin (from $45)</small><Arrow /></Link>
          </div>
          <p>Functional &amp; mechanical components only (no organic figurines or miniatures). <Link to="/contact">Submit an RFQ for direct technical review ↗</Link> · <a href={`tel:${business.telephone}`}>Call {business.phone}</a></p>
        </div>
      </section>
      <section className="section">
        <div className="container service-list">
          {services.map((s) => (
            <article className="service-row" key={s.id}>
              <span className="service-number">{s.number}</span>
              <div>
                <h2>{s.name}</h2>
                <p>{s.intro}</p>
                <Link className="text-link" to={`/services/${s.id}`}>
                  Explore{" "}
                  {s.id === "cad-design"
                    ? "CAD design"
                    : s.id === "3d-scanning"
                      ? "3D scanning"
                      : s.id === "cnc-woodworking"
                        ? "CNC woodworking"
                        : "3D printing"}{" "}
                  <Arrow />
                </Link>
              </div>
              <ul className="plain-list">
                {s.applications.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
      <CapabilitiesMatrix />
      <IndustriesServed />
      <Process />
      <CallToAction />
    </>
  );
}
const SERVICE_CASE_STUDY_IDS: Record<string, string[]> = {
  "cad-design": ["caliper-prototype", "heater-adapter", "gauge-pod", "hose-adapter"],
  "3d-printing": ["gear-mount", "wire-routing", "dovetail-jigs", "caliper-prototype"],
  "fdm-3d-printing": ["gear-mount", "wire-routing", "dovetail-jigs", "heater-adapter"],
  "3d-scanning": ["hose-adapter", "door-numbers", "heater-adapter", "toy-car"],
  "resin-3d-printing": ["mouse-shell", "custom-screw", "venturi-tube"],
};

export function ServiceDetail() {
  const content = useSiteContent();
  const { id } = useParams();
  const s = allServices.find((s) => s.id === id);
  if (!s) return null;
  const detail = serviceDetails[s.id];
  const featuredProjects = (SERVICE_CASE_STUDY_IDS[s.id] || [])
    .map((projId) => projects.find((p) => p.id === projId))
    .filter((p): p is (typeof projects)[number] => Boolean(p));
  const displayedPrice =
    s.id === "3d-printing"
      ? `FDM from ${wholeDollars(content.fdmStartingPriceCents)} · Resin from ${wholeDollars(content.resinStartingPriceCents)} CAD`
      : s.id === "fdm-3d-printing"
        ? `From ${wholeDollars(content.fdmStartingPriceCents)} CAD per job`
        : s.id === "resin-3d-printing"
          ? `From ${wholeDollars(content.resinStartingPriceCents)} CAD per job`
          : s.id === "cad-design"
            ? `${wholeDollars(content.cadHourlyRateCents)} CAD / hour`
            : s.id === "3d-scanning"
              ? `${wholeDollars(content.scanningHourlyRateCents)} CAD / hour`
              : `From ${wholeDollars(content.cncStartingPriceCents)} CAD per project`;
  return (
    <>
      <section className="page-intro service-intro">
        <div className="container">
          <Link className="breadcrumb" to="/services">
            ← All B2B services
          </Link>
          <div className="service-detail-grid">
            <div>
              <p className="eyebrow">{s.number} / FUNCTIONAL ENGINEERING &amp; FABRICATION · EDMONTON &amp; CANADA-WIDE</p>
              <h1>{detail.heading}</h1>
              <p className="lead">{s.intro}</p>
              <div className="button-row">
                <QuoteLink service={quoteServiceId(s.id)}>Request a B2B quote</QuoteLink>
                <a className="text-link" href={`tel:${business.telephone}`}>
                  Call {business.phone} <Arrow />
                </a>
              </div>
            </div>
            {s.image ? (
              <div className="service-detail-photo">
                <Photo src={s.image} alt={s.alt} priority />
                <p>Production sample · Edmonton facility</p>
              </div>
            ) : s.id === "resin-3d-printing" ? (
              <div className="cnc-panel">
                <p className="eyebrow">ANYCUBIC PHOTON P1 / MSLA RESIN</p>
                <h2>Precision surface detail for commercial prototypes</h2>
                <p>
                  {content.resinBuildVolume} nominal build volume. Part orientation,
                  supports, and critical clearances are reviewed before printing.
                </p>
                <div className="material-chips">
                  <span>Appearance Prototypes</span>
                  <span>Micro-Enclosures</span>
                  <span>Master Patterns</span>
                </div>
                <p>
                  0.02–0.15 mm supported layer heights. Exposure and orientation are
                  tuned per geometry; discuss tolerance-critical features during quoting.
                </p>
              </div>
            ) : (
              <div className="cnc-panel">
                <span className="eyebrow">CNC ROUTER SERVICES</span>
                <h2>Commercial routing to exact drawings</h2>
                <div className="material-chips">
                  <span>MDF</span>
                  <span>Plywood</span>
                  <span>Hardwood</span>
                </div>
                <p>
                  Commercial Signage · Engraving · Templates
                  <br />
                  Architectural Panels · Fixtures · Millwork Components
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
      <B2BSpecStrip />
      <section className="section">
        <div className="container">
          <div className="b2b-commercial-terms" aria-label="Local Edmonton and Canada-wide service options">
            <article className="b2b-term-card">
              <h3>Meet By Appointment or On-Site (Edmonton)</h3>
              <p>
                Local businesses, trades, and inventors across Edmonton, Nisku,
                Leduc, Acheson, and Sherwood Park can meet by appointment in
                South Edmonton (exact address shared privately after quoting) or
                schedule an on-site shop visit to inspect assemblies in person.
              </p>
            </article>
            <article className="b2b-term-card">
              <h3>Canada-Wide Call, CAD &amp; Ship</h3>
              <p>
                Outside Edmonton? Book a phone/video discovery call (or mail in
                your physical sample), review 3D CAD geometry remotely before we
                print, and receive tested prototypes &amp; STEP files via tracked
                courier anywhere in Canada.
              </p>
            </article>
            <article className="b2b-term-card">
              <h3>100% Functional Scope Only</h3>
              <p>
                Dedicated exclusively to technical mechanical parts, enclosures,
                flush-labeled shop jigs, and MRO replacements—never organic
                character sculpting, figurines, tabletop miniatures, or cosplay.
              </p>
            </article>
          </div>
        </div>
      </section>
      {s.id === "3d-printing" && <PrintingLinks />}
      {(s.id === "3d-printing" || s.id === "fdm-3d-printing") && <FdmCapabilities />}
      <section className="section">
        <div className="container note-panel">
          <p className="eyebrow">COMMERCIAL RATE STRUCTURE</p>
          <h2>{displayedPrice}</h2>
          <p>
            {detail.pricing} Itemized CAD quotes, GST invoicing, and batch volume
            pricing are confirmed before production begins.
          </p>
          <p>
            Manufactured in Edmonton, Alberta with local pickup and tracked
            commercial shipping across Canada. NDA available on request prior to
            sharing proprietary CAD assemblies.
          </p>
        </div>
        <div className="container detail-columns">
          <div>
            <p className="eyebrow">APPLICATIONS</p>
            <h2>{s.short}</h2>
            <ul className="check-list">
              {s.applications.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Recommended inputs</h3>
            <p>{s.bring}</p>
            <h3>
              {s.id === "cad-design" || s.id === "3d-scanning"
                ? "Engineering approach"
                : "Materials &amp; technical specs"}
            </h3>
            <p>{s.materials}</p>
            <h3>Deliverables &amp; outcome</h3>
            <p>{s.outcome}</p>
          </div>
        </div>
      </section>
      {s.id === "3d-printing" && (
        <section className="section" id="resin-printing">
          <div className="container detail-columns">
            <div>
              <p className="eyebrow">MSLA RESIN 3D PRINTING / EDMONTON</p>
              <h2>High-resolution resin printing for crisp detail and smooth surfaces</h2>
              <p>
                Our Anycubic Photon P1 MSLA system captures fine lettering, smooth
                industrial ergonomics, and tight cosmetic features—ideal for visual
                validation prototypes, compact electronics housings, master patterns,
                and architectural scale models.
              </p>
              <ul className="check-list">
                <li>Product appearance prototypes &amp; executive demo models</li>
                <li>Compact electronics enclosures &amp; fine-feature housings</li>
                <li>Master patterns &amp; jewelry appearance models</li>
                <li>Crisp engraved lettering, textures &amp; scale display assemblies</li>
              </ul>
              <p className="small">
                Casting patterns and mechanically loaded resin parts undergo a resin
                grade and process suitability check prior to quoting.
              </p>
              <QuoteLink service="resin-printing">Request a resin quote</QuoteLink>
            </div>
            <div className="note-panel">
              <p className="eyebrow">ANYCUBIC PHOTON P1 SPECIFICATIONS</p>
              <h3>Build envelope &amp; finishing</h3>
              <p>
                <strong>Nominal build volume: {content.resinBuildVolume}.</strong>{" "}
                Usable part envelope depends on orientation, supports, and drainage.
              </p>
              <p>
                Supports 0.02–0.15 mm layer heights. Print profiles are selected
                around your geometry; critical tolerances should be flagged in your
                RFQ.
              </p>
              <h3>MSLA Resin vs. Engineering FDM</h3>
              <p>
                Select MSLA resin for fine surface detail and compact visual models.
                Select FDM for larger envelopes, impact strength, thermal stability,
                and fibre-reinforced structural polymers.
              </p>
              <h3>From {wholeDollars(content.resinStartingPriceCents)} CAD per job</h3>
              <p>
                Quotes include resin volume, support engineering, washing, UV
                post-curing, and cleanup. Specialty resins, CAD prep, and custom
                finishing are itemized separately.
              </p>
            </div>
          </div>
        </section>
      )}
      {s.id === "3d-printing" && <CapabilitiesMatrix />}
      {featuredProjects.length > 0 && (
        <section className="section work-section" aria-labelledby="service-work-title">
          <div className="container">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PROVEN STUDIO BUILDS</p>
                <h2 id="service-work-title">
                  {s.id === "cad-design"
                    ? "Recent functional CAD & prototype projects"
                    : s.id === "3d-scanning"
                      ? "Recent reverse-engineering & replacement builds"
                      : "Recent commercial engineering components"}
                </h2>
                <p className="section-description">
                  Real functional parts engineered and manufactured in our Edmonton studio—delivering clean STEP/IGES CAD and field-ready polymer hardware.
                </p>
              </div>
              <Link to="/work" className="text-link">
                View all 15 case studies <Arrow />
              </Link>
            </div>
            <div className="project-grid">
              {featuredProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="section">
        <div className="container">
          <h2>Technical project FAQ</h2>
          <div className="faq-list">
            {detail.faqs.map(([q, a]) => (
              <details key={q}>
                <summary>
                  {q}
                  <span className="faq-toggle-icon" aria-hidden="true">+</span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
          <h2>Explore related B2B services</h2>
          <div className="button-row">
            {allServices
              .filter((item) => item.id !== s.id && item.id !== "3d-printing")
              .map((item) => (
                <Link
                  className="text-link"
                  key={item.id}
                  to={`/services/${item.id}`}
                >
                  {item.name} <Arrow />
                </Link>
              ))}
          </div>
        </div>
      </section>
      <div className="container note-panel">
        <strong>Need engineering or material guidance before quoting?</strong>
        <p>
          Share your drawings, CAD assemblies, or operating conditions and we will
          recommend the right process, polymer, and production approach.
        </p>
        <QuoteLink service={quoteServiceId(s.id)}>Request a technical review</QuoteLink>
      </div>
      <Process />
      <CallToAction />
    </>
  );
}

function PrintingLinks() {
  const content = useSiteContent();
  return (
    <section className="section">
      <div className="container">
        <p className="eyebrow">IN-HOUSE ADDITIVE PROCESSES</p>
        <h2>Select the printing process for your application</h2>
        <div className="detail-columns">
          {printingPages.map((s) => (
            <article className="note-panel" key={s.id}>
              <h3>{s.name}</h3>
              <p><strong>{s.id === "fdm-3d-printing" ? "Structural parts · Carbon-fibre & engineering filaments" : "High-resolution MSLA · Smooth prototypes & micro-enclosures"}</strong></p>
              <p className="print-volume">{s.id === "fdm-3d-printing" ? content.fdmBuildVolume : content.resinBuildVolume}</p>
              <p className="small">Maximum build envelope · usable part dimensions depend on orientation and supports.</p>
              <p>{s.description}</p>
              <Link className="text-link" to={`/services/${s.id}`}>
                Explore {s.name} <Arrow />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FdmCapabilities() {
  const content = useSiteContent();
  return <section className="section fdm-capabilities" id="fdm-printing">
    <div className="container detail-columns">
      <div>
        <p className="eyebrow">FDM 3D PRINTING / ENGINEERING POLYMERS</p>
        <h2>Industrial FDM printing up to {content.fdmBuildVolume} in engineering polymers</h2>
        <p>From structural brackets and MRO replacements to workshop fixtures, enclosures, and functional validation prototypes, we match filament chemistry and layer orientation to your mechanical and thermal load requirements.</p>
        <div className="fdm-size"><span className="eyebrow">MAXIMUM BUILD ENVELOPE</span><p className="print-volume">{content.fdmBuildVolume}</p><p>Width × depth × height</p><p className="small">Usable part size depends on polymer, orientation, supports, and thermal management. Submit your STEP or STL file for a fit check.</p></div>
        <QuoteLink service="3d-printing">Request an FDM quote</QuoteLink>
      </div>
      <div className="note-panel">
        <p className="eyebrow">INDUSTRIAL FILAMENT PORTFOLIO</p>
        <h3>Reinforced &amp; specialty engineering polymers</h3>
        <p>Carbon-fibre and glass-fibre reinforced nylons, flame-retardant polycarbonate, and high-temperature polymers engineered for demanding mechanical, thermal, and outdoor service.</p>
        <div className="fdm-materials">{["PA6-CF", "PA12", "PA12-GF", "PA12-CF", "PC-FR", "ASA-CF", "PET-CF", "PPS-CF"].map(material => <span key={material}>{material}</span>)}</div>
        <h3>Standard commercial polymers</h3>
        <p>ASA · ABS · PETG · TPU · Polycarbonate · PLA</p>
        <p className="small">CF = carbon-fibre reinforced; GF = glass-fibre reinforced; FR = flame-retardant. Material grade, batch availability, and environmental suitability are confirmed in your quote.</p>
        <Link className="text-link" to="/work/gear-mount">View PA6-CF gear &amp; motor mount case study <Arrow /></Link>
      </div>
    </div>
  </section>;
}
