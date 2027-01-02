import { lazy, Suspense, useEffect, useRef } from "react";
import ChristmasPreview from "./pages/ChristmasPreview";
import ValentineSpecial from "./pages/ValentineSpecial";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { Header, B2BSubnav, Footer } from "./components/Shared";
import Analytics from "./components/Analytics";
import Seo from "./components/Seo";
import { CHRISTMAS_PUBLIC_ENABLED, VALENTINE_PUBLIC_ENABLED } from "./data/seo";
import Home from "./pages/Home";
import StorePolicy from "./pages/StorePolicy";
import { Services, ServiceDetail } from "./pages/Services";
import { Work, ProjectDetail } from "./pages/Work";
import Contact from "./pages/Contact";
import NdaSigner from "./pages/NdaSigner";
import FindModel from "./pages/FindModel";
import ReviewSubmit from "./pages/ReviewSubmit";
import { FulfillmentProvider } from "./components/Fulfillment";
import { LiveCatalogProvider, useLiveCatalog } from "./lib/catalogAvailability";
import { CartProvider } from "./components/Cart";
import { ShopifyCatalogProvider } from "./components/ShopifyCatalog";
import { SiteContentProvider } from "./components/SiteContent";
import { PremiumMotion } from "./components/PremiumMotion";
import { UploadedPhotoViewer } from "./components/LithophaneProduct";
import { UpcomingProductsPage } from "./components/UpcomingProducts";
import { Shop, ShopSale, HalloweenSpecial, ShopCollection, ShopProduct, ShopCart, Checkout, OrderConfirmation, ShopAdmin } from "./pages/Shop";
import {
  About,
  Pricing,
  Products,
  Reviews,
  Privacy,
  ThankYou,
  NotFound,
} from "./pages/Studio";
import projects from "./data/projects.json";
import { allServices as services } from "./data/landing";
function ValidService() {
  const { id } = useParams();
  return services.some((s) => s.id === id) ? <ServiceDetail /> : <NotFound />;
}
function ValidProject() {
  const { id } = useParams();
  return projects.some((p) => p.id === id) ? <ProjectDetail /> : <NotFound />;
}
function AppRoutes({ searchKey }: { searchKey: string }) {
  const { collections: shopCollections } = useLiveCatalog();
  return (
    <Routes>
      {(import.meta.env.DEV || import.meta.env.VITE_CHRISTMAS_PREVIEW === "true") && <Route path="/preview/christmas/:id?" element={<Suspense fallback={<p className="container section">Preparing a little Christmas magic…</p>}><ChristmasPreview /></Suspense>} />}
      {import.meta.env.DEV && <Route path="/preview/valentine" element={<ValentineSpecial />} />}
      <Route path="/" element={<Home />} />
      <Route path="/services" element={<Services />} />
      <Route path="/find-a-3d-model" element={<FindModel />} />
      <Route path="/services/:id" element={<ValidService />} />
      <Route path="/work" element={<Work />} />
      <Route path="/work/:id" element={<ValidProject />} />
      <Route path="/about" element={<About />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/products" element={<Products />} />
      <Route path="/shop" element={<Shop />} />
      {shopCollections.map(collection => <Route key={collection.id} path={`/shop/${collection.id}`} element={<ShopCollection id={collection.id} />} />)}
      <Route path="/shop/all" element={<ShopCollection id="all" />} />
      <Route path="/shop/upcoming" element={<UpcomingProductsPage />} />
      <Route path="/shop/sale" element={<ShopSale />} />
      <Route path="/shop/halloween-special" element={<HalloweenSpecial />} />
      {VALENTINE_PUBLIC_ENABLED ? (
        <Route path="/shop/valentine-special" element={<ValentineSpecial />} />
      ) : (
        <Route path="/shop/valentine-special" element={<Navigate to="/shop/valentines-gifts" replace />} />
      )}
      {CHRISTMAS_PUBLIC_ENABLED ? (
        <Route
          path="/shop/christmas-special/:id?"
          element={<ChristmasPreview publicMode />}
        />
      ) : (
        <Route
          path="/shop/christmas-special/:id?"
          element={<Navigate to="/shop" replace />}
        />
      )}
      <Route path="/shop/cart" element={<ShopCart />} />
      <Route path="/shop/checkout" element={<Checkout />} />
      <Route path="/shop/order" element={<OrderConfirmation />} />
      <Route path="/shop/admin" element={<ShopAdmin />} />
      <Route path="/shop/photo" element={<UploadedPhotoViewer />} />
      <Route path="/shop/:id" element={<ShopProduct />} />
      <Route path="/reviews" element={<Reviews />} />
      <Route path="/review" element={<ReviewSubmit />} />
      <Route path="/contact" element={<Contact key={searchKey} />} />
      <Route path="/nda" element={<NdaSigner />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/shipping-returns" element={<StorePolicy />} />
      <Route path="/thank-you" element={<ThankYou />} />
      <Route path="/thank-you.html" element={<ThankYou />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default function App() {
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  const searchParams = new URLSearchParams(location.search);
  const isPersonalContact =
    location.pathname.replace(/\/$/, "") === "/contact" &&
    (searchParams.get("start") === "link" || searchParams.get("mode") === "personal");
  const sectionType =
    location.pathname.startsWith("/shop") || location.pathname.startsWith("/preview/christmas")
      ? "shop"
      : location.pathname === "/"
        ? "home"
        : !isPersonalContact &&
            ["/services", "/pricing", "/work", "/about", "/contact", "/nda"].some(
              (prefix) =>
                location.pathname === prefix ||
                location.pathname.startsWith(`${prefix}/`),
            )
          ? "b2b"
          : "default";
  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.getElementById("main")?.focus({ preventScroll: true });
      previousPath.current = location.pathname;
    }
    if (location.hash) {
      requestAnimationFrame(() =>
        document.getElementById(location.hash.slice(1))?.scrollIntoView(),
      );
    }
  }, [location.pathname, location.hash]);
  return (
    <FulfillmentProvider>
    <LiveCatalogProvider>
    <ShopifyCatalogProvider>
    <CartProvider>
      <SiteContentProvider>
        <PremiumMotion />

      <Seo />
      <Analytics />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header sectionType={sectionType} />
      {sectionType === "b2b" && <B2BSubnav />}
      <main id="main" tabIndex={-1} data-section={sectionType}>
        <AppRoutes searchKey={location.search} />
      </main>
      <Footer />

      </SiteContentProvider>
    </CartProvider>
    </ShopifyCatalogProvider>
    </LiveCatalogProvider>
    </FulfillmentProvider>
  );
}
