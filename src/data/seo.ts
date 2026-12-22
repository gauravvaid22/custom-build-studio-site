import type {StockRecord} from "../../commerce/stock-limits.mjs";
import { allServices as services, serviceDetails } from "./landing";
import projects from "./projects.json";
import { business, reviewSummary } from "./business";
import products from "./catalog";
import collections from "../../commerce/collections.json";
import headphoneSearch from "../../commerce/headphone-search.json";
import maskSearch from "../../commerce/mask-search.json";
import christmasFaqs from "../../commerce/christmas-faqs.json";
import lithophaneFaqs from "../../commerce/lithophane-faqs.json";
import vialCaseFaqs from "../../commerce/vial-case-faqs.json";
import holyWallArtFaqs from "../../commerce/holy-wall-art-faqs.json";
import { ASA_STASH_IDS, plantersCollectionFaqs, productFaqsFor } from "../../commerce/product-faqs.mjs";
import {searchTitle,searchDescription} from "../../commerce/product-search.mjs";
import merchandising from "../../commerce/shop-merchandising.json";
import { PURE_HALLOWEEN_PRODUCT_IDS, PURE_CHRISTMAS_PRODUCT_IDS } from "../../commerce/merchandising.mjs";

export const CHRISTMAS_PUBLIC_ENABLED = merchandising.activeSeason === "christmas" || merchandising.hideOffSeasonProducts !== true;
export const HALLOWEEN_PUBLIC_ENABLED = merchandising.activeSeason === "halloween" || merchandising.hideOffSeasonProducts !== true;

function isSeasonallyPublicProduct(product: (typeof products)[number]) {
  if (!merchandising.hideOffSeasonProducts) return true;
  const groupId = "listingGroup" in product ? product.listingGroup : undefined;
  const checkIds = [product.id, groupId].filter(Boolean) as string[];
  if (merchandising.activeSeason === "christmas") {
    return !checkIds.some((id) => PURE_HALLOWEEN_PRODUCT_IDS.includes(id));
  }
  if (merchandising.activeSeason === "halloween") {
    return !checkIds.some((id) => PURE_CHRISTMAS_PRODUCT_IDS.includes(id));
  }
  return !checkIds.some((id) => PURE_HALLOWEEN_PRODUCT_IDS.includes(id) || PURE_CHRISTMAS_PRODUCT_IDS.includes(id));
}

const publicProducts = products.filter((product) => !("variantOf" in product) && !product.purchaseOnly && product.launchReady !== false && isSeasonallyPublicProduct(product));
const browsingProducts = publicProducts.filter(product => !("listingGroup" in product) && isSeasonallyPublicProduct(product));
const halloweenSpecialIds = collections.find((collection) => collection.id === "halloween")?.products || [];
const canonical = (path: string) => business.origin + (path === "/" ? "/" : path.replace(/\/$/, "") + "/");
export const publicRoutes = [
  "/",
  "/services",
  "/find-a-3d-model",
  ...services.map((s) => `/services/${s.id}`),
  "/work",
  ...projects.map((p) => `/work/${p.id}`),
  "/about",
  "/pricing",
  "/products",
  "/shop",
  "/shop/all",
  ...(HALLOWEEN_PUBLIC_ENABLED ? ["/shop/halloween-special"] : []),
  ...(CHRISTMAS_PUBLIC_ENABLED ? ["/shop/christmas-special"] : []),
  ...collections
    .filter(c => merchandising.hideOffSeasonProducts !== true || (CHRISTMAS_PUBLIC_ENABLED ? !["halloween", "masks-costumes"].includes(c.id) : HALLOWEEN_PUBLIC_ENABLED ? c.id !== "christmas" : !["halloween", "masks-costumes", "christmas", "seasonal"].includes(c.id)))
    .map((collection) => `/shop/${collection.id}`),
  ...publicProducts.map((product) => `/shop/${product.id}`),
  "/reviews",
  "/contact",
  "/privacy",
  "/shipping-returns",
];
export function getSeo(
  path: string,
  customProducts: typeof products = products,
  customCollections: typeof collections = collections,
) {
  const page = path.replace(/\/$/, "") || "/";
  const activePublicProducts = customProducts.filter(
    (product) => !("variantOf" in product) && !product.purchaseOnly && isSeasonallyPublicProduct(product),
  );
  const service = services.find((s) => page === `/services/${s.id}`);
  const project = projects.find((p) => page === `/work/${p.id}`);
  const product = customProducts.find((p) => page === `/shop/${p.id}`);
  const collection = customCollections.find((item) => page === `/shop/${item.id}`);
  const pages: Record<string, [string, string]> = {
    "/find-a-3d-model": ["Find a 3D Model to Print | Edmonton Printing Quotes", "Explore MakerWorld, Printables, Thingiverse and Cults3D, then send a model link to Custom Build Studio for a custom 3D printing quote in Edmonton."],
    "/shipping-returns": ["Shipping & Returns", "Canadian shipping rates shown before checkout, Edmonton pickup by appointment and 30-day unused standard-product returns. Read Custom Build Studio shop policies."],
    "/shop": [
      "Clever Home, Planters, Cat & Pet Gifts, Photo Lamps & Console Docks — Edmonton",
      "Shop personalized photo lamps, cute self-watering planters, cat & pet gifts, outdoor ASA hidden key holders, wine holders, and PS5 stands crafted in Edmonton. $8.99 flat-rate Canadian shipping · Free $80+.",
    ],
    "/shop/all": [
      "Shop All Lamps, Planters, Cat & Pet Gifts, Home Décor & Gaming Docks — Edmonton",
      CHRISTMAS_PUBLIC_ENABLED
        ? "Browse every finished product from Custom Build Studio, including personalized photo gifts, holiday table lamps, Christmas décor, planters, figurines and gaming accessories. Made in Edmonton."
        : HALLOWEEN_PUBLIC_ENABLED
          ? "Browse every finished product from Custom Build Studio, including personalized gifts, planters, figurines, gaming accessories, home décor and wearable masks. Made in Edmonton."
          : "Browse every finished product from Custom Build Studio: personalized photo lamps, cute self-watering planters, cat & pet lover gifts, outdoor ASA key hiders, wine holders, and PS5 console stands made in Edmonton.",
    ],
    "/shop/sale": [
      "Current Shop Sale",
      "Explore current Custom Build Studio sale prices on finished gifts and décor made in Edmonton.",
    ],
    "/shop/halloween-special": [
      "Halloween Masks, Candy Bowls & Décor Made in Edmonton",
      "Shop locally made Halloween décor and wearable masks in Edmonton, including ghosts, pumpkin lighting and seasonal gifts, with free tracked Canadian shipping.",
    ],
    "/shop/christmas-special": [
      "Christmas Gifts Made in Edmonton — Holiday Table Lamps, Nativity Scenes & Ornaments",
      "Shop small-batch Christmas gifts made in Edmonton: glowing nativity table lamps, Christmas villages, spiral holiday trees, white-and-gold trinket trays and cute ornaments with free tracked Canadian shipping.",
    ],
    "/shop/cart": ["Your Cart", "Review your physical 3D-printed products."],
    "/shop/checkout": [
      "Checkout",
      "Continue your Gift & Decor order from Custom Build Studio.",
    ],
    "/shop/order": [
      "Private Order Confirmation",
      "Your private order status and payment instructions.",
    ],
    "/shop/admin": [
      "Order Administration",
      "Private studio order administration.",
    ],
    "/shop/photo": [
      "Private Personalization Photo",
      "Private customer-supplied production reference.",
    ],
    "/": [
      "Commercial 3D Printing, CAD Design & 3D Scanning Edmonton",
      "B2B FDM & MSLA resin 3D printing in engineering polymers, CAD design, 3D scanning, reverse engineering, and low-volume production in Edmonton, Alberta.",
    ],
    "/services": [
      "Commercial 3D Printing, CAD & Reverse Engineering Services in Edmonton",
      "B2B FDM and MSLA resin 3D printing, parametric CAD design, and 3D scanning in Edmonton. Prototypes, MRO replacements, and low-volume production runs.",
    ],
    "/work": [
      "Commercial Fabrication & Engineering Portfolio",
      "Explore PA6-CF, PC-FR, ASA-CF, and Polycarbonate production parts, fit-check prototypes, and reverse-engineered components from Custom Build Studio in Edmonton.",
    ],
    "/about": [
      "Edmonton Commercial Engineering & Fabrication Partner",
      "Custom Build Studio connects parametric CAD design, 3D scanning, and engineering-grade additive manufacturing in Edmonton for Canadian businesses.",
    ],
    "/pricing": [
      "Commercial 3D Printing, CAD & Scanning Pricing",
      "Transparent baseline rates for industrial FDM printing (from $20 CAD), MSLA resin (from $30 CAD), CAD modeling & 3D scanning ($75/hr), and batch quoting.",
    ],
    "/products": [
      "Studio-Designed Products",
      "Explore studio-designed 3D printed accessories, including a MagSafe and Apple Watch charging stand. Contact us for availability and colours.",
    ],
    "/reviews": [
      "Verified Client & Customer Feedback",
      "Read verified reviews from commercial fabrication clients and studio buyers working with Custom Build Studio in Edmonton.",
    ],
    "/review": [
      "Leave a Review",
      "Share a quick review for your Custom Build Studio order or custom 3D printing project in Edmonton.",
    ],
    "/contact": [
      "Request a B2B Fabrication Quote (RFQ)",
      "Submit STEP/STL files, technical drawings, or component photos for commercial 3D printing, CAD design, or 3D scanning in Edmonton. NDA available.",
    ],
    "/privacy": [
      "Privacy Information",
      "How Custom Build Studio uses project enquiries, contact details, file uploads and website analytics.",
    ],
    "/thank-you": [
      "Thank You",
      "Thank you for contacting Custom Build Studio about your custom project.",
    ],
  };
  const isLithophaneLamp = product?.id === "lithophane-table-lamp";
  const headphoneSeo = product && headphoneSearch.products[product.id as keyof typeof headphoneSearch.products];
  const maskSeo = product && maskSearch[product.id as keyof typeof maskSearch];
  const entry = isLithophaneLamp
    ? [
        "Personalized Photo Lamp with Wooden Base (Custom 3D Lithophane) — Canada",
        "Turn your favourite photo into a glowing personalized photo lamp with a warm LED wooden base. Crafted in Edmonton — $8.99 flat-rate Canadian shipping (free $80+) or free South Edmonton pickup.",
      ]
    : product
    ? [product.seoTitle || product.titleSource ? searchTitle(product) : maskSeo?.title || headphoneSeo?.title || product.name, product.seoDescription || product.titleSource ? searchDescription(product) : maskSeo?.description || headphoneSeo?.description || searchDescription(product)]
    : collection
      ? [String(('seoTitle' in collection && collection.seoTitle) || (collection.id === "gifts-under-25" ? "Gifts $25 & Under Made in Edmonton" : `${collection.name} Made in Edmonton`)), collection.seoDescription]
    : service
      ? [serviceDetails[service.id].heading, service.description]
      : project
        ? [`${project.title} | Project Portfolio`, project.description]
        : (page.startsWith("/preview/christmas") ? ["The Christmas Edit · Owner Preview", "Review the unpublished Christmas collection from Custom Build Studio. Proposed prices; ordering is closed."] : pages[page]) || [
            "Page Not Found",
            "Find design and fabrication services at Custom Build Studio.",
          ];
  const collectionCoverProduct = collection
    ? activePublicProducts.find((item) => item.id === collection.coverProduct) ||
      collection.products.map((id) => activePublicProducts.find((item) => item.id === id)).find(Boolean) ||
      customProducts.find((item) => item.id === collection.coverProduct)
    : undefined;
  const isDynamicallyPublic = Boolean(
    (product && product.launchReady !== false && !product.purchaseOnly && !("variantOf" in product) && isSeasonallyPublicProduct(product)) ||
    (collection && (merchandising.hideOffSeasonProducts !== true || (CHRISTMAS_PUBLIC_ENABLED ? !["halloween", "masks-costumes"].includes(collection.id) : HALLOWEEN_PUBLIC_ENABLED ? collection.id !== "christmas" : !["halloween", "masks-costumes", "christmas", "seasonal"].includes(collection.id)))),
  );
  const customCollectionOg: Record<string, string> = {
    "hidden-stash-decor": "/media/shop/_collections/hidden-stash-decor-4x3-1440.webp",
    "wine-holders": "/media/shop/_collections/wine-holders-4x3-1440.webp",
    "roses-hearts-gifts": "/media/shop/_collections/roses-hearts-gifts-4x3-1440.webp",
    "planters": "/media/shop/_collections/planters-studio-4x3-1440.webp",
  };
  const rawTitle = String(entry[0] || "").replace(/\s*—\s*Custom Gift & Home Decor\s*$/i, "").trim();
  const rawDesc = String(entry[1] || "").replace(/\s+/g, " ").trim();
  const trimDesc = (value: string, max = 160) => {
    if (value.length <= max) return value;
    const cut = value.slice(0, max - 1);
    const lastSpace = cut.lastIndexOf(" ");
    return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:\-—\s]+$/, "") + "…";
  };
  const productParentPack = product && "listingGroup" in product && product.listingGroup
    ? customProducts.find((item) => item.id === product.listingGroup)
    : undefined;
  const fixedPackOffer = product?.bundleOffers?.length && product.mixPackConfig?.allowSingle === false
    ? product.bundleOffers[0]
    : productParentPack?.bundleOffers?.length && productParentPack.mixPackConfig?.allowSingle === false
      ? productParentPack.bundleOffers[0]
      : undefined;
  const fixedPackSku = fixedPackOffer ? customProducts.find((item) => item.id === fixedPackOffer.sku) : undefined;
  const ogPriceCents = fixedPackSku?.priceCents ?? product?.priceCents;
  return {
    title: `${rawTitle} | Custom Build Studio`,
    description: trimDesc(rawDesc, 160),
    url: canonical(page),
    ogType: product ? ("product" as const) : ("website" as const),
    productPriceAmount: product && Number.isInteger(ogPriceCents) ? ((ogPriceCents as number) / 100).toFixed(2) : undefined,
    image: new URL((product?.images[0]?.src || (collection && customCollectionOg[collection.id]) || collectionCoverProduct?.images[0]?.src || (page === "/shop/christmas-special" ? "/media/shop/endless-swirling-tree/owner-green-v3-0-1200.webp" : page === "/shop/halloween-special" ? "/media/shop/candlelight-pumpkins-table-lamp/1-1200.webp" : "/og-image.jpg")), business.origin).href,
    imageAlt: product?.images[0]?.alt || (collection ? `${collection.name} from Custom Build Studio` : page === "/shop/christmas-special" ? "Spiral Tabletop Christmas Tree from the Christmas Collection" : page === "/shop/halloween-special" ? "Candlelight Pumpkins Table Lamp from the Halloween Special" : "Custom Build Studio design and fabrication project"),
    noindex: (!publicRoutes.includes(page) && !isDynamicallyPublic) || page === "/privacy",
  };
}
export const localBusiness = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": business.origin + "/#business",
  name: business.name,
  url: business.origin,
  logo: business.origin + "/favicon.ico",
  priceRange: "$–$$",
  description:
    "Commercial FDM and MSLA resin 3D printing in engineering polymers (PA6-CF, PA12-CF, PC-FR, ASA-CF), parametric CAD design, 3D scanning, reverse engineering, low-volume production, plus studio-crafted finished products in Edmonton, Alberta.",
  telephone: business.telephone,
  email: business.email,
  image: business.origin + "/og-image.jpg",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Edmonton",
    addressRegion: "AB",
    addressCountry: "CA",
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: business.telephone,
    email: business.email,
    contactType: "customer service",
    areaServed: "CA",
    availableLanguage: "English",
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: reviewSummary.rating,
    reviewCount: String(reviewSummary.totalCount),
    bestRating: "5",
    worstRating: "1",
  },
  areaServed: [
    { "@type": "City", name: "Edmonton" },
    { "@type": "Country", name: "Canada" },
  ],
  sameAs: [business.instagram, business.facebook, business.etsy, business.googleProfile],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Commercial design & additive manufacturing services, plus studio-crafted products",
    itemListElement: [
      ...services.map((s) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: s.name,
          url: business.origin + `/services/${s.id}/`,
        },
      })),
      ...(CHRISTMAS_PUBLIC_ENABLED
        ? [
            {
              "@type": "Offer",
              itemOffered: {
                "@type": "ProductCollection",
                name: "Christmas Gifts, Holiday Table Lamps & Ornaments Made in Edmonton",
                url: business.origin + "/shop/christmas-special/",
              },
            },
          ]
        : []),
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "ProductCollection",
          name: "Personalized Photo Lamps & Custom Gifts Made in Edmonton",
          url: business.origin + "/shop/personalized-gifts/",
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "ProductCollection",
          name: "Modern Self-Watering Planters, Bookend Pots & Custom Herb Planters Made in Edmonton",
          url: business.origin + "/shop/planters/",
        },
      },
    ],
  },
};

export function getStructuredData(
  path: string,
  livePrices: Record<string, number> = {},
  stock: StockRecord = {},
  inventoryEnabled = false,
  customProducts: typeof products = products,
  customCollections: typeof collections = collections,
) {
  const page = path.replace(/\/$/, "") || "/";
  const activePublicProducts = customProducts.filter(
    (product) => !("variantOf" in product) && !product.purchaseOnly && isSeasonallyPublicProduct(product),
  );
  const activeBrowsingProducts = activePublicProducts.filter(product => !("listingGroup" in product));
  const activeHalloweenIds = customCollections.find((collection) => collection.id === "halloween")?.products || [];
  const product = customProducts.find((item) => page === `/shop/${item.id}`);
  const collection = customCollections.find((item) => page === `/shop/${item.id}`);
  const halloweenSpecial = page === "/shop/halloween-special";
  if (product) {
    const variants = "variants" in product ? product.variants || [] : [];
    const parentGroup = "listingGroup" in product && product.listingGroup
      ? customProducts.find((item) => item.id === product.listingGroup)
      : undefined;
    const fixedPackOffer = parentGroup?.bundleOffers?.length && parentGroup.mixPackConfig?.allowSingle === false
      ? parentGroup.bundleOffers[0]
      : undefined;
    const fixedPackSku = fixedPackOffer ? customProducts.find((item) => item.id === fixedPackOffer.sku) : undefined;
    const item = (p: typeof product, url: string) => {
      const effectivePriceId = fixedPackSku && p.id === product.id ? fixedPackSku.id : p.id;
      const fallbackPrice = fixedPackSku && p.id === product.id ? fixedPackSku.priceCents : p.priceCents;
      const priceCents = Number.isInteger(livePrices[effectivePriceId])
        ? livePrices[effectivePriceId]
        : p.launchReady !== false && Number.isInteger(fallbackPrice)
          ? fallbackPrice
          : undefined;
      const availability = inventoryEnabled
        ? (stock[effectivePriceId] && !stock[effectivePriceId].unknown ? (stock[effectivePriceId].sellable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock") : "https://schema.org/InStock")
        : "https://schema.org/InStock";
      const isPersonalized = ("personalization" in p && Boolean(p.personalization)) || ("customTextOption" in p && Boolean(p.customTextOption)) || p.id === "lithophane-table-lamp";
      const material = ("material" in p && p.material)
        ? p.material
        : ASA_STASH_IDS.has(p.id)
          ? "UV-Resistant Outdoor ASA"
          : p.id === "lithophane-table-lamp"
            ? "PLA Bioplastic & Solid Wood LED Base"
            : "PLA Bioplastic";
      const returnPolicy = isPersonalized
        ? {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "CA",
            returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
          }
        : {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "CA",
            returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
            merchantReturnDays: 30,
            returnMethod: "https://schema.org/ReturnByMail",
            returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
          };
      const offers = Number.isInteger(priceCents)
        ? {
            "@type": "Offer",
            url,
            priceCurrency: "CAD",
            price: (((priceCents as number)) / 100).toFixed(2),
            availability,
            itemCondition: "https://schema.org/NewCondition",
            seller: { "@type": "Organization", name: business.name },
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingDestination: {
                "@type": "DefinedRegion",
                addressCountry: "CA",
              },
              shippingRate: {
                "@type": "MonetaryAmount",
                value: (priceCents as number) >= 8000 ? "0.00" : "8.99",
                currency: "CAD",
              },
              deliveryTime: {
                "@type": "ShippingDeliveryTime",
                handlingTime: {
                  "@type": "QuantitativeValue",
                  minValue: 1,
                  maxValue: 3,
                  unitCode: "DAY",
                },
                transitTime: {
                  "@type": "QuantitativeValue",
                  minValue: 2,
                  maxValue: 7,
                  unitCode: "DAY",
                },
              },
            },
            hasMerchantReturnPolicy: returnPolicy,
          }
        : undefined;
      const colorLabels = "colorOptions" in p && Array.isArray(p.colorOptions) && p.colorOptions.length
        ? p.colorOptions.map((c) => c.label)
        : undefined;
      return {
        "@type": "Product",
        name: p.name,
        sku: p.id,
        description: `${p.description} ${p.included} Made to order in Edmonton.`,
        brand: {
          "@type": "Brand",
          name: business.name,
        },
        image: p.images.map(image => new URL(image.src, business.origin).href),
        url,
        material,
        ...(colorLabels ? { color: colorLabels.length === 1 ? colorLabels[0] : colorLabels } : {}),
        ...(p.searchKeywords?.length ? { keywords: p.searchKeywords.join(", ") } : {}),
        ...(offers ? { offers } : {}),
      };
    };
    const productFaqs = productFaqsFor(product, {
      lithophaneFaqs: lithophaneFaqs as [string, string][],
      vialCaseFaqs: vialCaseFaqs as [string, string][],
      holyWallArtFaqs: holyWallArtFaqs as [string, string][],
    });
    const productCollection =
      (product.category === "Planters & pots" ? customCollections.find((c) => c.id === "planters") : undefined) ||
      customCollections.find(
        (c) => c.kind === "department" && c.name.toLowerCase() === String(product.category || "").toLowerCase(),
      ) ||
      customCollections.find(
        (c) => c.kind === "department" && c.products.includes(product.listingGroup || product.id),
      ) ||
      customCollections.find(
        (c) => c.id !== "gifts-under-25" && c.products.includes(product.listingGroup || product.id),
      );
    const groupColors = "colorOptions" in product && Array.isArray(product.colorOptions) && product.colorOptions.length
      ? product.colorOptions.map((c) => c.label)
      : undefined;
    return { "@context": "https://schema.org", "@graph": [
      variants.length ? {
        "@type": "ProductGroup", name: product.name, description: product.description,
        productGroupID: product.id, url: canonical(page),
        ...(groupColors ? { color: groupColors.length === 1 ? groupColors[0] : groupColors } : {}),
        variesBy: [product.variantLabel === "Design" ? "https://schema.org/pattern" : "https://schema.org/size"],
        hasVariant: variants
          .map(variant => {
            const matched = customProducts.find(p => p.id === variant.id);
            if (matched && !isSeasonallyPublicProduct(matched)) return null;
            const variantProduct = matched || {
              ...product,
              id: variant.id,
              name: `${product.name} — ${variant.label}`,
              priceCents: variant.priceCents,
              dimensions: variant.dimensions || product.dimensions,
            };
            const variantUrl = matched && "variantOf" in matched && matched.variantOf
              ? canonical(`/shop/${matched.variantOf}`) + "?variant=" + variant.id
              : matched
                ? canonical(`/shop/${matched.id}`)
                : canonical(page) + "?variant=" + variant.id;
            return {
              ...item(variantProduct, variantUrl),
              [product.variantLabel === "Design" ? "pattern" : "size"]: variant.label,
            };
          })
          .filter(Boolean),
      } : item(product, canonical(page)),
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: canonical("/") },
        { "@type": "ListItem", position: 2, name: "Shop", item: canonical("/shop") },
        ...(productCollection
          ? [
              { "@type": "ListItem", position: 3, name: productCollection.name, item: canonical(`/shop/${productCollection.id}`) },
              { "@type": "ListItem", position: 4, name: product.name, item: canonical(page) },
            ]
          : [{ "@type": "ListItem", position: 3, name: product.name, item: canonical(page) }]),
      ] },
      ...(productFaqs.length
        ? [{
            "@type": "FAQPage",
            mainEntity: productFaqs.map(([q, a]) => ({
              "@type": "Question",
              name: q,
              acceptedAnswer: { "@type": "Answer", text: a },
            })),
          }]
        : []),
    ] };
  }
  const christmasSpecial = page === "/shop/christmas-special";
  if (page === "/shop" || page === "/shop/all" || collection || halloweenSpecial || christmasSpecial) {
    const baseListed = christmasSpecial
      ? (customCollections.find(c => c.id === "christmas")?.products.map((id) => activePublicProducts.find((product) => product.id === id)).filter(Boolean) || [])
      : halloweenSpecial
      ? activeHalloweenIds.map((id) => activePublicProducts.find((product) => product.id === id)).filter(Boolean)
      : collection
      ? collection.products.map((id) => activePublicProducts.find((product) => product.id === id)).filter(Boolean)
      : activeBrowsingProducts;
    const isChristmasHub = christmasSpecial || collection?.id === "christmas";
    const listedProducts = isChristmasHub
      ? [...new Map(
          baseListed.flatMap(entry => {
            if (!entry) return [];
            const childEntries = ("groupedDesigns" in entry && Array.isArray(entry.groupedDesigns))
              ? entry.groupedDesigns.map(d => activePublicProducts.find(p => p.id === d.id)).filter(Boolean)
              : [];
            return childEntries.length ? childEntries : [entry];
          }).map(entry => [entry!.id, entry!])
        ).values()]
      : baseListed;
    const faqEntries = isChristmasHub
      ? christmasFaqs
      : collection?.id === "headphone-stands"
        ? headphoneSearch.faqs
        : collection?.id === "planters"
          ? plantersCollectionFaqs
          : null;
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "CollectionPage",
          name: christmasSpecial ? "Christmas Gifts & Holiday Décor Made in Edmonton" : halloweenSpecial ? "Halloween Special" : collection?.name || (page === "/shop/all" ? "Shop All Products" : "Unique Gifts & Décor, Made in Edmonton"),
          description: (christmasSpecial || halloweenSpecial) ? getSeo(page).description : collection?.seoDescription || getSeo("/shop").description,
          url: canonical(page),
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: listedProducts.length,
            itemListElement: listedProducts.map((item, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: item!.name,
              url: canonical(`/shop/${item!.id}`),
            })),
          },
        },
        ...(faqEntries?.length
          ? [
              {
                "@type": "FAQPage",
                mainEntity: faqEntries.map(([question, answer]) => ({
                  "@type": "Question",
                  name: question,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: answer,
                  },
                })),
              },
            ]
          : []),
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: canonical("/") },
            { "@type": "ListItem", position: 2, name: "Shop", item: canonical("/shop") },
            ...(collection || halloweenSpecial || christmasSpecial || page === "/shop/all" ? [{ "@type": "ListItem", position: 3, name: christmasSpecial ? "Christmas Special" : halloweenSpecial ? "Halloween Special" : collection?.name || "Shop All Products", item: canonical(page) }] : []),
          ],
        },
      ],
    };
  }
  const service = services.find((s) => page === `/services/${s.id}`);
  if (!service) {
    if (page === "/") {
      return {
        "@context": "https://schema.org",
        "@graph": [
          localBusiness,
          {
            "@type": "WebSite",
            "@id": business.origin + "/#website",
            url: business.origin,
            name: business.name,
            potentialAction: {
              "@type": "SearchAction",
              target: `${business.origin}/shop/all?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          },
        ],
      };
    }
    return localBusiness;
  }
  return {
    "@context": "https://schema.org",
    "@graph": [
      localBusiness,
      {
        "@type": "Service",
        "@id": business.origin + page + "#service",
        name: serviceDetails[service.id].heading,
        description: service.intro,
        url: business.origin + page,
        provider: { "@id": business.origin + "/#business" },
        areaServed: { "@type": "City", name: "Edmonton" },
        serviceType: service.name,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: business.origin + "/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Services",
            item: business.origin + "/services",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: service.name,
            item: business.origin + page,
          },
        ],
      },
    ],
  };
}

export function attachProductReviewSchema(
  schema: Record<string, unknown>,
  reviews: ReadonlyArray<{
    authorName: string;
    rating: number;
    text: string;
    createdAt?: string;
  }>,
  aggregate: { count: number; average: number },
) {
  if (!aggregate || aggregate.count < 1 || !reviews.length) return schema;
  const graph = Array.isArray(schema["@graph"]) ? [...schema["@graph"]] : null;
  if (!graph) return schema;
  const reviewNodes = reviews.slice(0, 10).map((r) => ({
    "@type": "Review",
    author: { "@type": "Person", name: r.authorName },
    reviewRating: {
      "@type": "Rating",
      ratingValue: String(r.rating),
      bestRating: "5",
      worstRating: "1",
    },
    reviewBody: r.text,
    ...(r.createdAt ? { datePublished: String(r.createdAt).slice(0, 10) } : {}),
  }));
  const aggregateRating = {
    "@type": "AggregateRating",
    ratingValue: aggregate.average.toFixed(1),
    reviewCount: String(aggregate.count),
    bestRating: "5",
    worstRating: "1",
  };
  const updatedGraph = graph.map((node) => {
    if (!node || typeof node !== "object") return node;
    const typed = node as Record<string, unknown>;
    if (typed["@type"] === "Product" || typed["@type"] === "ProductGroup") {
      return {
        ...typed,
        aggregateRating,
        review: reviewNodes,
      };
    }
    return node;
  });
  return { ...schema, "@graph": updatedGraph };
}
