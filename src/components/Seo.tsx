import { useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { attachProductReviewSchema, getSeo, getStructuredData } from "../data/seo";
import { useShopifyCatalog } from "./ShopifyCatalog";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { fetchPublicReviews } from "../lib/reviews";
import discovery from "../../commerce/search-discovery.json";
export default function Seo() {
  const { pathname, search } = useLocation();
  const { prices,stock,inventoryEnabled } = useShopifyCatalog();
  const { products, collections } = useLiveCatalog();
  const discoveryIds = useMemo(() => {
    const byId = new Map(products.map(p => [p.id, p]));
    return new Set(
      collections
        .filter(c => discovery.collectionIds.includes(c.id))
        .flatMap(c => c.products)
        .flatMap(id => {
          const item = byId.get(id);
          const children = item && "groupedDesigns" in item && Array.isArray(item.groupedDesigns)
            ? item.groupedDesigns.map((d: { id: string }) => d.id)
            : [];
          return [id, ...children];
        }),
    );
  }, [products, collections]);
  useEffect(() => {
    const baseSeo = getSeo(pathname, products, collections);
    const params = new URLSearchParams(search);
    const isPersonalContact =
      pathname.replace(/\/$/, "") === "/contact" &&
      (params.get("start") === "link" || params.get("mode") === "personal");
    const seo = isPersonalContact
      ? {
          ...baseSeo,
          title: "Custom 3D Print Quote from a Model Link — Custom Build Studio",
          description:
            "Paste a Printables, MakerWorld, or Thingiverse model link for a friendly 3D printing quote in Edmonton. No printer or CAD software required.",
        }
      : baseSeo;
    document.title = seo.title;
    let structured = document.getElementById("structured-data");
    if (!structured) {
      structured = document.createElement("script");
      structured.id = "structured-data";
      structured.setAttribute("type", "application/ld+json");
      document.head.appendChild(structured);
    }
    structured.textContent = JSON.stringify(getStructuredData(pathname, prices, stock, inventoryEnabled, products, collections));
    const meta = (attr: string, key: string, value: string) => {
      let tag = document.head.querySelector<HTMLMetaElement>(
        `meta[${attr}="${key}"]`,
      );
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.content = value;
    };
    const preview =
      document
        .querySelector('meta[name="build-context"]')
        ?.getAttribute("content") === "preview";
    meta("name", "description", seo.description);
    meta(
      "name",
      "robots",
      preview || seo.noindex ? "noindex,follow" : "index,follow",
    );
    for (const [key, value] of Object.entries({
      title: seo.title,
      description: seo.description,
      url: seo.url,
      image: seo.image,
      "image:alt": seo.imageAlt,
      type: seo.ogType || "website",
      site_name: "Custom Build Studio",
      locale: "en_CA",
    }))
      meta("property", `og:${key}`, value);
    if (seo.ogType === "product" && seo.productPriceAmount) {
      meta("property", "product:price:amount", seo.productPriceAmount);
      meta("property", "product:price:currency", "CAD");
      meta("property", "product:availability", "in stock");
    } else {
      for (const prop of ["product:price:amount", "product:price:currency", "product:availability"]) {
        document.head.querySelector(`meta[property="${prop}"]`)?.remove();
      }
    }
    for (const [key, value] of Object.entries({
      card: "summary_large_image",
      title: seo.title,
      description: seo.description,
      image: seo.image,
    }))
      meta("name", `twitter:${key}`, value);
    let link = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = seo.url;
  }, [pathname, search, prices, stock, inventoryEnabled, products, collections]);
  useEffect(() => {
    const cleanPath = pathname.replace(/\/$/, "");
    const isProductPage = cleanPath.startsWith("/shop/") && cleanPath.split("/").filter(Boolean).length === 2;
    const id = cleanPath.split("/").filter(Boolean).pop() || "";
    const matchedProduct = isProductPage ? products.find((p) => p.id === id) : undefined;
    if (!matchedProduct) return;
    const controller = new AbortController();
    const isGroupedParent = "groupedDesigns" in matchedProduct && Array.isArray(matchedProduct.groupedDesigns) && matchedProduct.groupedDesigns.length > 0;
    const fetchDiscovery = !isGroupedParent && discoveryIds.has(id)
      ? fetch(`/.netlify/functions/shop-discovery?id=${encodeURIComponent(id)}`, { signal: controller.signal })
          .then(response => response.ok ? response.json() : null)
          .catch(() => null)
      : Promise.resolve(null);
    const fetchReviews = fetchPublicReviews(id, controller.signal);
    void Promise.all([fetchDiscovery, fetchReviews]).then(([discoveryData, reviewData]) => {
      if (controller.signal.aborted) return;
      const structured = document.getElementById("structured-data");
      if (!structured) return;
      let baseSchema = (discoveryData?.schema ||
        getStructuredData(pathname, prices, stock, inventoryEnabled, products, collections)) as Record<string, unknown>;
      if (reviewData?.aggregate?.count && reviewData.reviews?.length) {
        baseSchema = attachProductReviewSchema(baseSchema, reviewData.reviews, reviewData.aggregate);
      }
      if (discoveryData?.schema || (reviewData?.aggregate?.count && reviewData.reviews?.length)) {
        structured.textContent = JSON.stringify(baseSchema);
      }
    });
    return () => controller.abort();
  }, [pathname, prices, stock, inventoryEnabled, products, collections, discoveryIds]);
  return null;
}
