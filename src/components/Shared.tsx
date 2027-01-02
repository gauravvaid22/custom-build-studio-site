import { useShopMerchandising } from "./SiteContent";
import { useModelDiscovery } from "./ModelDiscovery";
import { useEffect, useMemo, useRef, useState, FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import imageData from "../data/images.json";
import { business } from "../data/business";
import projects from "../data/projects.json";
import { money, useCart } from "./Cart";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { searchCatalogAutocomplete } from "../lib/shopDiscovery";
import { useLiveCatalog } from "../lib/catalogAvailability";

const images: Record<string, { base: string; width: number; height: number }> =
  imageData;
export function Photo({
  src,
  alt,
  className = "",
  priority = false,
  sizes = "(max-width: 700px) 100vw, 50vw",
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const image = images[src];
  const widths = image
    ? [480, 960, 1600].filter(
        (w, i, all) =>
          i === 0 ||
          Math.min(w, image.width) !== Math.min(all[i - 1], image.width),
      )
    : [];
  return (
    <img
      className={className}
      src={image ? `${image.base}-960.webp` : src}
      srcSet={
        image
          ? widths
              .map(
                (w) => `${image.base}-${w}.webp ${Math.min(w, image.width)}w`,
              )
              .join(", ")
          : undefined
      }
      sizes={image ? sizes : undefined}
      alt={alt}
      width={image?.width || 1200}
      height={image?.height || 900}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      {...(priority ? { fetchpriority: "high" } : {})}
    />
  );
}
export function Arrow() {
  return (
    <span aria-hidden="true" className="arrow">
      ↗
    </span>
  );
}
export function QuoteLink({
  service,
  children = "Request a quote",
  className = "",
}: {
  service?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      className={`button ${className}`}
      to={
        service ? `/contact?service=${encodeURIComponent(service)}` : "/contact"
      }
    >
      {children}
      <Arrow />
    </Link>
  );
}
export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="Custom Build Studio — home">
      <span className="brand-mark">
        <img src="/media/logo.webp" width="320" height="320" alt="" />
      </span>
      <span>
        CUSTOM BUILD{" "}
        <span className="brand-bottom">
          STUDIO
          <span className="brand-rule" />
        </span>
      </span>
    </Link>
  );
}

type SiteSearchHit = {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  badge: string;
  keywords: string;
};

const B2B_SEARCH_INDEX: SiteSearchHit[] = [
  {
    id: "svc-fdm",
    name: "FDM Engineering 3D Printing",
    subtitle: "PA6-CF, PA12-CF/GF, PC-FR, ASA-CF, PET-CF, PPS-CF · up to 305 × 305 × 400 mm",
    url: "/services/fdm-3d-printing",
    badge: "Service",
    keywords: "fdm engineering 3d printing pa6-cf pa6cf pa12 pa12-cf pa12-gf pc-fr polycarbonate flame retardant asa-cf asa pet-cf pps-cf petg abs tpu pla carbon nylon filament polymer batch production prototype mro",
  },
  {
    id: "svc-resin",
    name: "MSLA High-Detail Resin Printing",
    subtitle: "Smooth prototypes, micro-enclosures & master patterns · 223 × 126 × 230 mm",
    url: "/services/resin-3d-printing",
    badge: "Service",
    keywords: "msla resin sla photopolymer high detail smooth prototype enclosure master pattern anycubic photon p1",
  },
  {
    id: "svc-cad",
    name: "CAD Design & DFM Engineering",
    subtitle: "Parametric 3D modeling, tolerance review & STEP / IGES / STL prep",
    url: "/services/cad-design",
    badge: "Service",
    keywords: "cad design modeling dfm parametric step iges stl 3mf engineering drawing enclosure bracket assembly",
  },
  {
    id: "svc-scan",
    name: "3D Scanning & Reverse Engineering",
    subtitle: "Scan-to-CAD reconstruction for worn, broken or discontinued OEM parts",
    url: "/services/3d-scanning",
    badge: "Service",
    keywords: "3d scanning reverse engineering scan to cad mesh oem replacement worn broken obsolete part replication",
  },
  {
    id: "svc-pricing",
    name: "Commercial Rates & Batch Pricing",
    subtitle: "Starting rates for FDM, MSLA resin, CAD design & 3D scanning",
    url: "/pricing",
    badge: "Pricing",
    keywords: "pricing rates cost hourly quote batch volume discount gst invoice",
  },
  {
    id: "svc-find-model",
    name: "Find a 3D Model to Print",
    subtitle: "Pick a model online and send us the link for a printing quote",
    url: "/find-a-3d-model",
    badge: "Guide",
    keywords: "find 3d model printables makerworld thingiverse stl link hobby custom print",
  },
  {
    id: "svc-nda",
    name: "Mutual NDA (Fill & Sign Online)",
    subtitle: "3-page Alberta Mutual NDA for iPad, phone, or desktop · 100% private on-device",
    url: "/nda",
    badge: "NDA",
    keywords: "nda mutual non-disclosure agreement confidential confidentiality ip sign apple pencil pdf alberta countersign",
  },
  {
    id: "svc-contact",
    name: "Request a Custom Quote / RFQ",
    subtitle: "Upload STEP/STL files, request an NDA, or share a model link",
    url: "/contact",
    badge: "Quote",
    keywords: "quote rfq contact nda confidential upload file step stl estimate edmonton",
  },
  ...projects.map((p) => ({
    id: `proj-${p.id}`,
    name: p.title,
    subtitle: `${p.material} · Commercial case study`,
    url: `/work/${p.id}`,
    badge: "Portfolio",
    keywords: `${p.title} ${p.material} ${p.description} ${p.services.join(" ")} portfolio work case study`,
  })),
];

function searchServicesIndex(query: string, limit = 4): SiteSearchHit[] {
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return B2B_SEARCH_INDEX.filter((entry) => {
    const haystack = `${entry.name} ${entry.subtitle} ${entry.keywords}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  }).slice(0, limit);
}

function ChevronIcon() {
  return (
    <svg className="nav-chevron" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}

function HeaderSearch({
  mobileOpen = false,
  onCloseMobile,
  placeholder = "Search products, services, polymers…",
  preferB2B = false,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  placeholder?: string;
  preferB2B?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { priceFor, nameFor } = useShopifyCatalog();
  const { products, collections } = useLiveCatalog();
  const merchandising = useShopMerchandising();
  const navigate = useNavigate();
  const location = useLocation();
  const listboxId = "header-search-listbox";

  useEffect(() => {
    setIsOpen(false);
    setActiveIndex(-1);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (mobileOpen) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [mobileOpen]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const productResults = useMemo(
    () => searchCatalogAutocomplete(query, priceFor, nameFor, 6, products, collections, merchandising),
    [query, priceFor, nameFor, products, collections, merchandising],
  );
  const serviceResults = useMemo(
    () => searchServicesIndex(query, preferB2B ? 5 : 3),
    [query, preferB2B],
  );

  const flatOptions = useMemo(() => {
    const svcOpts = serviceResults.map((s) => ({ key: s.id, url: s.url, kind: "service" as const, data: s }));
    const prodOpts = productResults.map((p) => ({ key: p.id, url: p.url, kind: "product" as const, data: p }));
    return preferB2B ? [...svcOpts, ...prodOpts] : [...prodOpts, ...svcOpts];
  }, [serviceResults, productResults, preferB2B]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [query]);

  const showDropdown = isOpen && query.trim().length > 0;
  const activeOptionId = activeIndex >= 0 && activeIndex < flatOptions.length ? `header-search-opt-${activeIndex}` : undefined;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (activeIndex >= 0 && flatOptions[activeIndex]) {
      setIsOpen(false);
      setActiveIndex(-1);
      onCloseMobile?.();
      navigate(flatOptions[activeIndex].url);
      return;
    }
    const trimmed = query.trim();
    setIsOpen(false);
    setActiveIndex(-1);
    onCloseMobile?.();
    if (!trimmed) {
      navigate(preferB2B ? "/services" : "/shop/all#products");
      return;
    }
    if (productResults.length === 0 && serviceResults.length > 0) {
      navigate(serviceResults[0].url);
      return;
    }
    navigate(`/shop/all?q=${encodeURIComponent(trimmed)}#products`);
  }

  return (
    <div className={mobileOpen ? "header-search is-mobile-open" : "header-search"} ref={containerRef}>
      <form className="header-search-form" role="search" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          className="header-search-input"
          aria-label="Search shop products, services, and engineering polymers"
          placeholder={placeholder}
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={e => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={e => {
            if (e.key === "ArrowDown" && showDropdown && flatOptions.length > 0) {
              e.preventDefault();
              setActiveIndex((prev) => (prev + 1) % flatOptions.length);
            } else if (e.key === "ArrowUp" && showDropdown && flatOptions.length > 0) {
              e.preventDefault();
              setActiveIndex((prev) => (prev <= 0 ? flatOptions.length - 1 : prev - 1));
            } else if (e.key === "Escape") {
              e.stopPropagation();
              setIsOpen(false);
              setActiveIndex(-1);
              onCloseMobile?.();
            }
          }}
        />
        {query && (
          <button
            type="button"
            className="header-search-clear"
            aria-label="Clear search query"
            onClick={() => {
              setQuery("");
              setIsOpen(false);
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
          >
            ×
          </button>
        )}
        <button type="submit" className="header-search-submit" aria-label="Submit search">
          Go
        </button>
      </form>
      <span className="sr-only" aria-live="polite">
        {showDropdown
          ? flatOptions.length > 0
            ? `${flatOptions.length} ${flatOptions.length === 1 ? "result" : "results"} available. Use up and down arrow keys to choose.`
            : `No matches found for ${query.trim()}.`
          : ""}
      </span>
      {showDropdown && (
        <div className="header-search-dropdown" id={listboxId} role="listbox" aria-label="Search results">
          {flatOptions.length > 0 ? (
            <>
              <div className="header-search-list">
                {flatOptions.map((opt, idx) => {
                  const isActive = idx === activeIndex;
                  if (opt.kind === "service") {
                    const hit = opt.data;
                    return (
                      <Link
                        key={hit.id}
                        id={`header-search-opt-${idx}`}
                        role="option"
                        aria-selected={isActive}
                        to={hit.url}
                        className={`header-search-item header-search-service-item${isActive ? " is-active" : ""}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => { setIsOpen(false); setActiveIndex(-1); onCloseMobile?.(); }}
                      >
                        <span className="header-search-service-badge" aria-hidden="true">{hit.badge}</span>
                        <span className="header-search-meta">
                          <strong>{hit.name}</strong>
                          <small>{hit.subtitle}</small>
                        </span>
                        <span className="header-search-price" aria-hidden="true">↗</span>
                      </Link>
                    );
                  }
                  const item = opt.data;
                  return (
                    <Link
                      key={item.id}
                      id={`header-search-opt-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      to={item.url}
                      className={`header-search-item${isActive ? " is-active" : ""}`}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => { setIsOpen(false); setActiveIndex(-1); onCloseMobile?.(); }}
                    >
                      <img src={item.thumb} alt={item.alt} width={44} height={44} loading="lazy" />
                      <span className="header-search-meta">
                        <strong>{item.name}</strong>
                        <small>
                          {item.isDesignOption && item.parentName
                            ? `Design in ${item.parentName}`
                            : item.category}
                        </small>
                      </span>
                      <span className="header-search-price">
                        {item.hasPriceRange ? "From " : ""}
                        {money(item.priceCents)}
                      </span>
                    </Link>
                  );
                })}
              </div>
              {productResults.length > 0 && (
                <Link
                  to={`/shop/all?q=${encodeURIComponent(query.trim())}#products`}
                  className="header-search-view-all"
                  onClick={() => { setIsOpen(false); setActiveIndex(-1); onCloseMobile?.(); }}
                >
                  View all shop results for “{query.trim()}” →
                </Link>
              )}
            </>
          ) : (
            <div className="header-search-empty">
              <span>No matches for “{query.trim()}”.</span>
              <Link to={preferB2B ? "/contact" : "/shop/all#products"} onClick={() => { setIsOpen(false); onCloseMobile?.(); }}>
                {preferB2B ? "Request a custom quote →" : "Browse full catalog →"}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const B2B_SUBNAV_LINKS = [
  { to: "/services", label: "Overview", exact: true },
  { to: "/services/3d-printing", label: "3D Printing" },
  { to: "/services/cad-design", label: "CAD Design" },
  { to: "/services/3d-scanning", label: "3D Scanning" },
  { to: "/pricing", label: "Pricing" },
  { to: "/work", label: "Our work" },
  { to: "/nda", label: "Mutual NDA" },
];

export function B2BSubnav() {
  const location = useLocation();
  return (
    <div className="b2b-subnav" role="navigation" aria-label="B2B Custom Services navigation">
      <div className="container b2b-subnav-inner">
        <span className="b2b-subnav-label">Custom Services</span>
        {B2B_SUBNAV_LINKS.map((item) => {
          const cleanPath = location.pathname.replace(/\/$/, "") || "/";
          const active = item.exact
            ? cleanPath === item.to
            : cleanPath === item.to || cleanPath.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={active ? "b2b-subnav-link is-active" : "b2b-subnav-link"}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function Header({
  sectionType = "default",
}: {
  sectionType?: "b2b" | "shop" | "home" | "default";
}) {
  const { items } = useCart();
  const { collections } = useLiveCatalog();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<"shop" | "services" | null>(null);
  const location = useLocation();
  const toggle = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const merchandising = useShopMerchandising();
  const modelDiscovery = useModelDiscovery();
  const departments = merchandising.departments.map(id => collections.find(collection => collection.id === id)).filter((collection): collection is (typeof collections)[number] => Boolean(collection));
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const isB2B = sectionType === "b2b";
  useEffect(() => { setOpen(false); setSearchOpen(false); setActivePanel(null); }, [location.pathname, location.search]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (open || searchOpen || activePanel !== null)) {
        const wasMenuOpen = open;
        setOpen(false);
        setSearchOpen(false);
        setActivePanel(null);
        if (wasMenuOpen) toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, searchOpen, activePanel]);
  useEffect(() => {
    if (!activePanel) return;
    const handleOutside = (event: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setActivePanel(null);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [activePanel]);
  return (
    <header
      className={searchOpen ? "site-header has-mobile-search" : "site-header"}
      data-section={sectionType}
    >
      <div className="container header-inner">
        <Brand />
        <HeaderSearch
          mobileOpen={searchOpen}
          onCloseMobile={() => setSearchOpen(false)}
          preferB2B={isB2B}
          placeholder={isB2B ? "Search services, polymers…" : "Search shop & services…"}
        />
        <div className="mobile-quick-paths" aria-label="Choose how to work with us">
          <NavLink to="/services" className={({ isActive }) => isActive || location.pathname.startsWith("/services/") ? "is-current" : ""}>Custom services</NavLink>
          <NavLink to="/shop" className={({ isActive }) => isActive || location.pathname.startsWith("/shop/") ? "is-current" : ""}>Shop products</NavLink>
        </div>
        <div className="mobile-header-actions">
          <button
            type="button"
            className="mobile-search-toggle"
            aria-label={searchOpen ? "Close search" : "Search site"}
            aria-expanded={searchOpen}
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setOpen(false);
            }}
          >
            {searchOpen ? (
              <span aria-hidden="true">×</span>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            )}
          </button>
          <Link to="/shop/cart" className="mobile-header-cart" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>
            <svg className="mobile-cart-icon" viewBox="0 0 24 24" aria-hidden="true" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 7h12l-1 13H7L6 7Z" />
              <path d="M9 7V6a3 3 0 0 1 6 0v1" />
            </svg>
            <span className="mobile-cart-label">Cart</span>
            <span className="shop-cart-count">{cartCount}</span>
          </Link>
          <button
            ref={toggle}
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="main-navigation"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => {
              setOpen(!open);
              setSearchOpen(false);
            }}
          >
            <span className="menu-toggle-label">{open ? "Close" : "Menu"}</span>
            <span aria-hidden="true">{open ? "×" : "☰"}</span>
          </button>
        </div>
        <nav
          ref={navRef}
          id="main-navigation"
          className={open ? "main-nav is-open" : "main-nav"}
          aria-label="Main navigation"
        >
          <div
            className="nav-group"
            onBlur={(event) => {
              if (activePanel === "services" && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setActivePanel(null);
              }
            }}
          >
            <NavLink
              to="/services"
              className={location.pathname.startsWith("/services") ? "active" : ""}
              onClick={(event) => {
                if (open && window.matchMedia("(max-width: 1050px)").matches) {
                  event.preventDefault();
                  setActivePanel(activePanel === "services" ? null : "services");
                }
              }}
            >
              Custom services
            </NavLink>
            <button type="button" className="nav-group-toggle" aria-label="Show custom services" aria-expanded={activePanel === "services"} aria-controls="services-navigation-panel" onClick={() => setActivePanel(activePanel === "services" ? null : "services")}><ChevronIcon /></button>
            <div id="services-navigation-panel" className={`nav-panel ${activePanel === "services" ? "is-open" : ""}`}>
              <Link to="/services">All B2B Services</Link>
              <Link to="/services/3d-printing">3D Printing · FDM &amp; Resin</Link>
              <Link to="/services/cad-design">CAD Design &amp; Engineering</Link>
              <Link to="/services/3d-scanning">3D Scanning &amp; Reverse Engineering</Link>
              {modelDiscovery.enabled && modelDiscovery.placements.navigation && <Link to="/find-a-3d-model">Find a 3D model</Link>}
              <Link to="/pricing">Commercial Pricing</Link>
              <Link to="/nda">Mutual NDA (Fill &amp; Sign)</Link>
              <Link to="/contact">Request a Quote</Link>
            </div>
          </div>
          <div
            className="nav-group"
            onBlur={(event) => {
              if (activePanel === "shop" && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setActivePanel(null);
              }
            }}
          >
            <NavLink
              to="/shop"
              className={location.pathname.startsWith("/shop") ? "active" : ""}
              onClick={(event) => {
                if (open && window.matchMedia("(max-width: 1050px)").matches) {
                  event.preventDefault();
                  setActivePanel(activePanel === "shop" ? null : "shop");
                }
              }}
            >
              Shop
            </NavLink>
            <button type="button" className="nav-group-toggle" aria-label="Show shop categories" aria-expanded={activePanel === "shop"} aria-controls="shop-navigation-panel" onClick={() => setActivePanel(activePanel === "shop" ? null : "shop")}><ChevronIcon /></button>
            <div id="shop-navigation-panel" className={`nav-panel ${activePanel === "shop" ? "is-open" : ""}`}>
              {merchandising.activeSeason === "valentine" ? (
                <Link to="/shop/valentine-special" style={{ color: "#be123c", fontWeight: 700 }}>💕 Valentine Special</Link>
              ) : merchandising.activeSeason === "christmas" ? (
                <Link to="/shop/christmas-special" style={{ color: "#d4af37", fontWeight: 700 }}>🎄 Christmas Special</Link>
              ) : merchandising.activeSeason === "halloween" ? (
                <Link to="/shop/halloween-special" style={{ color: "#f97316", fontWeight: 700 }}>🎃 Halloween Special</Link>
              ) : null}
              <Link to="/shop/all">Shop all products</Link>
              {departments.filter(c => merchandising.hideOffSeasonProducts !== true || (merchandising.activeSeason === "christmas" ? !["halloween", "masks-costumes"].includes(c.id) : merchandising.activeSeason === "halloween" ? c.id !== "christmas" : !["halloween", "masks-costumes", "christmas", "seasonal"].includes(c.id))).map((collection) => <Link key={collection.id} to={`/shop/${collection.id}`}>{collection.name}</Link>)}
              <Link to="/shop/upcoming">Upcoming designs (Preview)</Link>
              <Link to="/shop/gifts-under-25">Gifts $25 &amp; under</Link>
            </div>
          </div>
          <NavLink to="/work">Our work</NavLink>
          <NavLink to="/about">About</NavLink>
          <QuoteLink />
          <Link to="/shop/cart" className="nav-cart" aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`}>Cart <span className="shop-cart-count">{cartCount}</span></Link>
        </nav>
      </div>
      {open && (
        <div
          className="mobile-nav-backdrop"
          aria-hidden="true"
          onClick={() => {
            setOpen(false);
            setActivePanel(null);
          }}
        />
      )}
    </header>
  );
}
export function Footer() {
  const merchandising = useShopMerchandising();
  return (
    <footer className="site-footer">
      <div className="container footer-grid footer-grid-b2b">
        <div>
          <Brand />
          <p>
            Commercial 3D printing, CAD design &amp; 3D scanning in Edmonton,
            Alberta.
          </p>
          <p className="small">
            Engineering prototypes, reverse-engineered MRO parts &amp;
            low-volume batch production for Canadian business.
          </p>
        </div>
        <div>
          <h2>Custom Services (B2B)</h2>
          <Link to="/services">Services overview</Link>
          <Link to="/services/fdm-3d-printing">FDM engineering printing</Link>
          <Link to="/services/resin-3d-printing">MSLA resin printing</Link>
          <Link to="/services/cad-design">CAD design &amp; modeling</Link>
          <Link to="/services/3d-scanning">3D scanning &amp; reverse engineering</Link>
          <Link to="/work">Commercial portfolio</Link>
          <Link to="/pricing">Rates &amp; batch quoting</Link>
          <Link to="/nda">Mutual NDA (Fill &amp; Sign)</Link>
          <Link to="/about">About the studio</Link>
        </div>
        <div>
          <h2>Studio Shop</h2>
          <Link to="/shop">Shop all products</Link>
          <Link to="/shop/personalized-gifts">Lamps &amp; personalized gifts</Link>
          <Link to="/shop/pet-accessories">Pets</Link>
          <Link to="/shop/home-decor">Home &amp; Décor</Link>
          <Link to="/shop/planters">Planters &amp; pots</Link>
          <Link to="/shop/upcoming">Upcoming designs (Preview)</Link>
          <Link to="/find-a-3d-model">Find a 3D model to print</Link>
          <Link to="/reviews">Client feedback</Link>
          <Link to="/shipping-returns">Shipping &amp; returns</Link>
        </div>
        <div>
          <h2>Start a Quote</h2>
          <a href={`mailto:${business.email}`}>{business.email}</a>
          <a href={`tel:${business.telephone}`}>{business.phone}</a>
          <Link to="/contact">Request a B2B quote ↗</Link>
          <a href={business.googleProfile} target="_blank" rel="noreferrer">
            Read our Google reviews ↗
          </a>
          <div className="socials">
            <a href={business.instagram} target="_blank" rel="noreferrer">
              Instagram ↗
            </a>
            <a href={business.facebook} target="_blank" rel="noreferrer">
              Facebook ↗
            </a>
          </div>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Custom Build Studio</span>
        <span>Edmonton, AB · Serving commercial clients across Canada</span>
        <Link to="/privacy">Privacy</Link>
        <Link to="/shipping-returns">Shipping &amp; returns</Link>
      </div>
    </footer>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <section className="page-intro">
      <div className="container">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="lead">{description}</p>
      </div>
    </section>
  );
}
export function CallToAction() {
  return (
    <section className="cta-section">
      <div className="container cta-inner">
        <div>
          <p className="eyebrow">COMMERCIAL QUOTING &amp; TECHNICAL REVIEW</p>
          <h2>
            Have CAD files, specs,{" "}
            <br />
            or a part to replicate?
          </h2>
          <p>
            Send your drawings, 3D files, or component photos for a direct DFM
            review, material recommendation, and itemized project quote.
          </p>
        </div>
        <QuoteLink>Request a B2B quote</QuoteLink>
        <span className="cta-index" aria-hidden="true">
          ↗
        </span>
      </div>
    </section>
  );
}
export type Project = (typeof projects)[number];
export function projectProcessLabel(project: Project): string {
  const hasScan = project.services.includes("3d-scanning");
  const hasCad = project.services.includes("cad-design");
  const hasPrint = project.services.includes("3d-printing");
  if (hasScan && hasPrint) return "3D SCANNING & FDM";
  if (hasScan) return "3D SCANNING";
  if (hasCad && hasPrint) return "CAD & FDM PRINTING";
  if (hasCad) return "CAD DESIGN";
  return "FDM PRODUCTION";
}
export function ProjectCard({
  project,
  priority = false,
}: {
  project: Project;
  priority?: boolean;
}) {
  return (
    <article className="project-card">
      <Link to={`/work/${project.id}`} className="project-card-link">
        <div className="project-image">
          <Photo
            src={project.images[0].src}
            alt={project.images[0].alt}
            priority={priority}
            sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
          />
          <span className="project-open" aria-hidden="true">
            ↗
          </span>
          {project.videoUrl && (
            <span className="video-label">Includes video</span>
          )}
        </div>
        <div className="project-copy">
          <p className="project-meta">
            {project.material} <span>{projectProcessLabel(project)}</span>
          </p>
          <h3>{project.title}</h3>
          <p>{project.description}</p>
          <span className="text-link">
            View case study <Arrow />
          </span>
        </div>
      </Link>
    </article>
  );
}
export const steps = [
  [
    "Submit specs",
    "Share CAD files (STEP, STL, IGES), drawings, dimensions, or an existing component with operating requirements.",
  ],
  [
    "DFM & review",
    "We evaluate geometry, tolerances, mechanical/thermal loads, and recommend the right process and polymer.",
  ],
  [
    "Formal quote",
    "Approve an itemized CAD quote covering materials, lead time, quantity breaks, and any engineering scope.",
  ],
  [
    "Production / CAD",
    "We manufacture your parts in-house or deliver verified production-ready CAD and reverse-engineered models.",
  ],
  [
    "QA & delivery",
    "Finished components are inspected against agreed specs for local Edmonton pickup or Canada-wide shipping.",
  ],
];
export function Process() {
  const icons = ["M-10 -13H6L11 -8V9H-10Z M-5 -6H4 M-5 0H6", "M-11 6L5 -10L11 -4L-5 12H-11Z M1 -6L7 0", "M-10 0L-3 7L11 -8", "M-11 -6L0 -12L11 -6V7L0 13L-11 7Z M-11 -6L0 0L11 -6 M0 0V13", "M-11 -6H11V11H-11Z M-13 -6L0 -13L13 -6 M-4 11V2H4V11"];
  return (
    <section className="section process-section" id="process">
      <div className="container">
        <SectionHeading
          eyebrow="ENGINEERING & PRODUCTION WORKFLOW"
          title="Structured delivery from technical review to finished part"
          description="Direct communication from initial feasibility check through material selection, quoting, and repeatable fulfillment."
        />
        <div className="process-illustration" aria-hidden="true">
          <svg className="process-desktop" viewBox="0 0 1000 100" focusable="false">
            <path className="process-route" pathLength="1" d="M100 45H900" />
            {steps.map(([title], i) => <g key={title} transform={`translate(${100 + i * 200},45)`}><circle className="process-stage" r="28" /><path className="process-icon" d={icons[i]} /><text textAnchor="middle" y="50">{title}</text></g>)}
          </svg>
          <svg className="process-mobile" viewBox="0 0 310 250" focusable="false">
            <path className="process-route" pathLength="1" d="M30 25V225" />
            {steps.map(([title], i) => <g key={title} transform={`translate(30,${25 + i * 50})`}><circle className="process-stage" r="19" /><path className="process-icon" d={icons[i]} /><text x="36" y="5">{title}</text></g>)}
          </svg>
        </div>
        <ol className="process-grid">
          {steps.map(([title, text], i) => (
            <li key={title}>
              <span className="step-number">0{i + 1}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
export function FAQ() {
  const entries = [
    [
      "Do you handle both single prototypes and low-volume production runs?",
      "Yes. We support single engineering validation parts and fit-check prototypes as well as repeatable small-batch production runs (tens to hundreds of parts), with volume pricing confirmed in your formal quote.",
    ],
    [
      "Which engineering materials do you print for industrial applications?",
      "Our FDM production covers PLA, PETG, ABS, ASA, and TPU alongside reinforced engineering polymers including PA6-CF, PA12, PA12-GF, PA12-CF, ASA-CF, PET-CF, Polycarbonate, PC-FR (flame-retardant), and PPS-CF. Tell us your load, temperature, UV, or chemical exposure so we can match the polymer.",
    ],
    [
      "Do you offer high-detail resin 3D printing for commercial prototypes?",
      "Yes. Our Anycubic Photon P1 MSLA resin system produces smooth-surface appearance prototypes, compact enclosures, fine-feature test assemblies, and master patterns within a 223 × 126 × 230 mm nominal envelope. Jobs start at $45 CAD.",
    ],
    [
      "Can you reverse-engineer a worn, broken, or discontinued OEM component?",
      "Yes. Using 3D scanning and parametric CAD reconstruction, we capture physical geometry, restore worn features or update mounting clearances, and deliver editable STEP/IGES CAD files or finished replacement parts.",
    ],
    [
      "How do you handle proprietary CAD files and NDAs?",
      "Client files are used exclusively for quoting and manufacturing your project. If your organization requires an NDA before sending proprietary CAD assemblies or drawings, you can fill and sign our 3-page Mutual NDA online at custombuildstudio.ca/nda or check the NDA option on our quote form.",
    ],
    [
      "Do you work with commercial clients outside Edmonton?",
      "Yes. While we serve Edmonton and Alberta businesses directly with local pickup and regional support, we regularly review digital files, manufacture components, and ship commercial orders across Canada.",
    ],
  ];
  return (
    <section className="section">
      <div className="container faq-layout">
        <div>
          <p className="eyebrow">TECHNICAL &amp; COMMERCIAL FAQ</p>
          <h2>
            Common project{" "}
            <br />
            specifications
          </h2>
          <p>
            Direct answers on materials, batch volume, reverse engineering, and
            commercial quoting.
          </p>
          <Link className="text-link" to="/contact">
            Request a technical quote <Arrow />
          </Link>
        </div>
        <div className="faq-list">
          {entries.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
