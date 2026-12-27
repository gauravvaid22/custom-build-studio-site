import fs from "node:fs";
import path from "node:path";

const REPO = "C:/CUSTOM_BUILD_STUDIO/custom-build-studio-site";
const PRODUCTS_PATH = path.join(REPO, "commerce/products.json");
const COLLECTIONS_PATH = path.join(REPO, "commerce/collections.json");
const BASELINE_PATH = path.join(REPO, "commerce/catalog-baseline.json");

const SWATCHES = {
  ivory: { label: "Warm Ivory", spoolName: "Warm Ivory (Matte Bone White)", hex: "#EAE4D7" },
  crimson: { label: "Crimson Rose Red", spoolName: "Crimson Rose Red", hex: "#B91C1C" },
  blush: { label: "Blush Pink", spoolName: "Blush Pink (Matte Baby Pink)", hex: "#F0C4CC" },
  black: { label: "Matte Black", spoolName: "Matte Black", hex: "#222426" },
  sage: { label: "Botanical Sage", spoolName: "Botanical Sage (Matte Green)", hex: "#8FA88E" },
  sand: { label: "Warm Sand", spoolName: "Warm Sand (Matte Travertine)", hex: "#C8B090" },
};

function makeImages(slug, alts) {
  return alts.map((alt, i) => ({
    src: `/media/shop/${slug}/${i + 1}-1200.webp`,
    thumb: `/media/shop/${slug}/${i + 1}-480.webp`,
    alt,
  }));
}

function makeVariant(id, label, priceCents, dimensions, extra = {}) {
  return {
    id,
    label,
    dimensions,
    priceCents,
    basePriceCents: priceCents,
    deliveryExtraCents: 0,
    pricingSchemaVersion: 2,
    ...extra,
  };
}

function baseProduct(fields) {
  return {
    material: "Matte PLA Bioplastic",
    priceCents: fields.priceCents,
    basePriceCents: fields.priceCents,
    deliveryExtraCents: 0,
    pricingSchemaVersion: 2,
    pickupPriceDifferenceCents: 0,
    shippingFeeCents: 0,
    shippingPriceMode: "included",
    seasonal: false,
    launchReady: true,
    productionReviewed: true,
    ...fields,
  };
}

const NEW_VALENTINE_PRODUCTS = [
  baseProduct({
    id: "nobody-bloom-bud-vase",
    name: "Nobody - Bloom — Minimalist Ceramic-Look Figure & Glass Rose Bud Vase (Glass Tube Included)",
    category: "Roses & Hearts gifts",
    material: "Matte PLA Bioplastic & Borosilicate Glass Tube",
    priceCents: 1899,
    description: "A serene, ceramic-feel minimalist sculpture cradling a real 20 × 150 mm clear glass bud-vase tube so you can display a single fresh watered Valentine rose, tulip, or dried stem with 100% waterproof peace of mind. Crafted in Edmonton with a tactile stoneware fuzzy-skin matte finish that stays on display year-round.",
    included: "One finished ceramic-look Nobody - Bloom sculpture in your chosen matte studio shade plus one removable 20 × 150 mm clear glass bud-vase water tube. Fresh or dried flowers are not included.",
    dimensions: "Sculpture body: approx. 112 × 96 × 145 mm · includes removable 20 × 150 mm clear glass water tube.",
    notes: "100% waterproof for real fresh cut flowers thanks to the removable glass tube. Crafted to order in Edmonton, Alberta. Designed by Collecticraft. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Minimalist Ceramic-Look Figure & Glass Rose Bud Vase — Fresh Flower Tube Included",
    seoDescription: "Minimalist matte stoneware-feel figure holding a real 20×150 mm glass bud vase tube for a fresh Valentine rose ($18.99 CAD). Crafted in Edmonton.",
    searchKeywords: [
      "single rose bud vase",
      "glass tube flower vase",
      "minimalist couple sculpture",
      "ceramic look bud vase",
      "valentine gift for her Canada",
      "fresh rose desk vase",
      "japandi flower holder",
      "galentines gift vase",
      "Nobody Bloom Vase",
    ],
    colorOptions: [
      { ...SWATCHES.ivory, imageIndex: 0 },
      { ...SWATCHES.sand, imageIndex: 0 },
      { ...SWATCHES.blush, imageIndex: 0 },
    ],
    images: makeImages("nobody-bloom-bud-vase", [
      "Nobody - Bloom minimalist Warm Ivory ceramic-look figure cradling a clear glass bud vase tube with dried florals",
      "Close-up studio view of Nobody - Bloom matte stoneware texture holding the removable 20×150 mm glass flower tube",
    ]),
  }),

  baseProduct({
    id: "nobody-valentine-couple",
    name: "NObody - Valentine — Magnetic Snapping Couple Sculpture Set Sharing Crimson Heart",
    category: "Roses & Hearts gifts",
    material: "Matte PLA Bioplastic & Neodymium Magnets",
    priceCents: 2399,
    description: "Two minimalist ceramic-feel seated figures that click magnetically together at the knees to hold one shared Crimson Rose Red heart between them. Display the magnetic pair solo ($23.99), pair them with the matching Nobody - Bloom fresh-rose glass bud vase ($36.99), or collect the complete 3-piece sculpture gallery set ($47.99).",
    included: "Your selected NObody sculpture configuration crafted in matte ceramic-look finish with embedded neodymium magnets on the Couple Pair (plus the real 20 × 150 mm glass bud tube on sets including Nobody - Bloom).",
    dimensions: "Seated magnetic couple assembled: approx. 138 × 94 × 118 mm (2 separate magnetic figures + shared Crimson heart).",
    notes: "Crafted to order in Edmonton, Alberta with concealed neodymium magnets and zero painted ink to chip. Designed by Collecticraft. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Magnetic Couple Sculpture Sharing Heart — Minimalist Ceramic-Look Anniversary & Valentine Gift",
    seoDescription: "Two minimalist matte stoneware-look figures that snap together magnetically around a crimson heart ($23.99 CAD, or $36.99 with Glass Rose Bud Vase). Made in Edmonton.",
    searchKeywords: [
      "magnetic couple sculpture",
      "couple figurine sharing heart",
      "minimalist anniversary gift",
      "valentine gift for couple",
      "wedding table couple statue",
      "boyfriend girlfriend desk gift",
      "japandi couple decor",
      "ceramic look heart statue",
      "NObody Valentine Magnetic Couple",
    ],
    colorOptions: [
      { label: "Warm Ivory + Crimson Heart", spoolName: "Warm Ivory (+ Crimson Heart)", hex: "#EAE4D7", accentHex: "#B91C1C", imageIndex: 0 },
      { label: "Warm Sand + Crimson Heart", spoolName: "Warm Sand (+ Crimson Heart)", hex: "#C8B090", accentHex: "#B91C1C", imageIndex: 1 },
      { label: "Blush Pink + Ivory Heart", spoolName: "Blush Pink (+ Warm Ivory Heart)", hex: "#F0C4CC", accentHex: "#EAE4D7", imageIndex: 0 },
    ],
    variantLabel: "Sculpture set",
    variants: [
      makeVariant("nobody-valentine-couple-pair", "Magnetic Snapping Couple Pair (2 Figures + Shared Heart)", 2399, "Approx. 138 × 94 × 118 mm assembled · 2 magnetic figures + Crimson heart.", { imageIndex: 0 }),
      makeVariant("nobody-valentine-couple-vase-duo", "Couple Pair + Nobody Bloom Glass Rose Bud Vase (2-Set Bundle)", 3699, "Includes Magnetic Couple Pair + Nobody - Bloom figure with real 20×150 mm glass rose tube.", { imageIndex: 2 }),
      makeVariant("nobody-valentine-collector-3pc", "Complete 3-Piece Collector Set (Magnetic Couple + Embrace + Glass Rose Vase)", 4799, "All 3 Collecticraft sculptures: Magnetic Couple Pair + Love's Embrace + Nobody Bloom with glass tube.", { imageIndex: 0 }),
    ],
    images: makeImages("nobody-valentine-couple", [
      "NObody - Valentine two Warm Ivory ceramic-look figures snapped together magnetically holding a shared Crimson Rose heart",
      "Angled studio view showing the two seated magnetic couple figures meeting knee-to-knee around the red heart",
      "Companion Nobody - Bloom ceramic-look figure holding a real 20×150 mm glass bud vase tube for a fresh rose",
      "Companion Nobody - Love's Embrace seated minimalist figure cradling a Crimson heart",
    ]),
  }),

  baseProduct({
    id: "nobody-loves-embrace",
    name: "Nobody - Love's Embrace — Minimalist Seated Figure Cradling Crimson Heart",
    category: "Roses & Hearts gifts",
    priceCents: 1899,
    description: "A quiet, sculptural expression of affection: a matte ceramic-feel seated figure gently cradling a contrasting Crimson Rose Red heart against its chest. Sized effortlessly for bookshelves, bedside tables, and office desks long after Valentine's Day.",
    included: "One finished Nobody - Love's Embrace minimalist sculpture with contrasting heart in your selected studio shade.",
    dimensions: "Approx. 92 × 88 × 116 mm.",
    notes: "Multi-part precision assembly in solid matte PLA bioplastic (zero paint). Crafted in Edmonton, Alberta. Designed by Collecticraft. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Minimalist Seated Heart Sculpture — Ceramic-Look Romantic Desk & Shelf Figurine",
    seoDescription: "Matte stoneware-feel minimalist figure cradling a crimson heart ($18.99 CAD). Thoughtful Valentine, anniversary, or desk keepsake crafted in Edmonton.",
    searchKeywords: [
      "minimalist heart figurine",
      "figure holding red heart",
      "small anniversary gift under 20",
      "romantic bookshelf sculpture",
      "sweetheart desk decor",
      "modern valentine figurine",
      "Nobody Loves Embrace",
    ],
    colorOptions: [
      { label: "Warm Ivory + Crimson Heart", spoolName: "Warm Ivory (+ Crimson Heart)", hex: "#EAE4D7", accentHex: "#B91C1C", imageIndex: 0 },
      { label: "Warm Sand + Crimson Heart", spoolName: "Warm Sand (+ Crimson Heart)", hex: "#C8B090", accentHex: "#B91C1C", imageIndex: 0 },
      { label: "Blush Pink + Crimson Heart", spoolName: "Blush Pink (+ Crimson Heart)", hex: "#F0C4CC", accentHex: "#B91C1C", imageIndex: 0 },
    ],
    images: makeImages("nobody-loves-embrace", [
      "Nobody - Love's Embrace matte Warm Ivory seated sculpture hugging a Crimson Rose heart",
      "Front elevation of Nobody - Love's Embrace highlighting stoneware surface texture",
      "Close-up detail of hands cradling the contrasting Crimson heart",
      "Side profile of Nobody - Love's Embrace minimalist shelf figurine",
    ]),
  }),

  baseProduct({
    id: "heart-instax-photo-gift-box",
    name: "Heart 4-Photo Keepsake Gift Box — Your 4 Printed Photos Fitted + Hidden Jewelry & Chocolate Box",
    category: "Personalized photo holders",
    priceCents: 2099,
    personalization: { kind: "photo-print", photoCount: 1 },
    description: "Four cherished couple, family, or Galentine memories form a sculpted heart collage across the lid — and lift open to reveal a deep secret keepsake box ready for jewelry, chocolates, concert tickets, or handwritten love notes! Upload your photo collage or lead photo on this page (and reply with up to 3 additional photos if desired) — we print, trim, and fit all 4 photos into your heart lid in Edmonton before shipping.",
    included: "One 2-piece sculpted Heart Photo Display Gift Box (lid + deep keepsake base) with all 4 mini photo windows printed, trimmed, and fitted for you. Chocolates, jewelry, and example photos are not included.",
    dimensions: "Heart gift box: approx. 148 × 136 × 58 mm · displays 4 custom mini photographs in the sculpted heart lid.",
    notes: "Upload your favourite couple photo (or a 2×2 collage of 4 photos) right on this page before adding to cart; if you want 4 separate photos and upload 1 here, simply reply to your order confirmation email with the other 3! Personalized photo gifts are custom-made and excluded from change-of-mind returns. Designed by Creaserra. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Custom 4-Photo Heart Keepsake Gift Box — All 4 Printed Photos Fitted Included | Canada",
    seoDescription: "Sculpted heart jewelry & chocolate gift box with 4 customer photos printed and fitted into the lid ($20.99 CAD). Handcrafted in Edmonton.",
    searchKeywords: [
      "heart photo gift box",
      "4 photo keepsake box",
      "instax heart memory box",
      "custom couple jewelry box",
      "valentine chocolate gift box",
      "printed photos included gift",
      "first valentines gift for girlfriend",
      "boyfriend memory box Canada",
      "Heart Instax Display Box",
    ],
    colorOptions: [
      { label: "Warm Ivory Lid + Crimson Base", spoolName: "Warm Ivory + Crimson Rose", hex: "#EAE4D7", accentHex: "#B91C1C", imageIndex: 0 },
      { label: "Crimson Rose Red", spoolName: "Crimson Rose Red", hex: "#B91C1C", imageIndex: 1 },
      { label: "Blush Pink + Warm Ivory", spoolName: "Blush Pink + Warm Ivory", hex: "#F0C4CC", accentHex: "#EAE4D7", imageIndex: 2 },
    ],
    images: makeImages("heart-instax-photo-gift-box", [
      "Heart 4-Photo Keepsake Gift Box displaying four printed couple memories framed inside the sculpted heart lid",
      "Open Heart 4-Photo Gift Box showing the deep hidden interior compartment for jewelry, chocolates, or love letters",
      "Angled nightstand view of the Heart Instax Display Box with custom printed photographs fitted",
      "Close-up of the precision-trimmed mini photo windows forming a heart mosaic on the box lid",
      "Two-part lid and base construction of the Heart 4-Photo Keepsake Gift Box",
    ]),
  }),

  baseProduct({
    id: "sunae-woven-stash-table-lamp",
    name: "SUNAE Woven Architectural Table Lamp with Hidden Base Ring & Keepsake Compartment (Bulb & Cord Included)",
    category: "Lamps & Personalized Gifts",
    material: "Matte PLA Bioplastic & E26 Warm LED Cord Kit",
    priceCents: 5999,
    description: "Boutique architectural lighting meets an unforgettable Valentine surprise: beneath SUNAE's delicately woven translucent diffuser shade sits a precision screw-in secret compartment hidden inside the sculpted pedestal base — sized to conceal an engagement ring, wristwatch, spare key, or rolled love letter. Ships ready to plug in with an E26 switched cord set and warm 2700K LED bulb included.",
    included: "One finished SUNAE woven diffuser shade, one sculpted base with concealed screw-in secret stash container, one E26 inline-switched power cord, and one warm-white LED bulb (indoor LED bulb use only).",
    dimensions: "Assembled lamp: approx. 175 mm diameter × 245 mm tall · hidden base stash compartment ~54 mm inner diameter.",
    notes: "Use included low-heat LED bulbs ONLY (max 9W LED; never incandescent/halogen). Crafted to order in Edmonton, Alberta. Pair with any $20.99+ keepsake to unlock FREE tracked Canadian shipping ($80+ CAD)! Designed by Charles Regaud Design. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "SUNAE Woven Table Lamp with Hidden Ring Stash Compartment — E26 LED Lamp Made in Edmonton",
    seoDescription: "Architectural woven bedside table lamp with a secret screw-in ring & keepsake compartment hidden inside the base ($59.99 CAD, LED bulb & cord included).",
    searchKeywords: [
      "woven table lamp Canada",
      "lamp with hidden compartment",
      "secret ring stash lamp",
      "romantic bedside table lamp",
      "japandi pleated table lamp",
      "anniversary bedroom lighting",
      "proposal surprise gift idea",
      "SUNAE Table Lamp",
    ],
    colorOptions: [
      { label: "Warm Ivory Shade + Warm Sand Base", spoolName: "Warm Ivory + Warm Sand", hex: "#C8B090", accentHex: "#EAE4D7", imageIndex: 0 },
      { label: "Warm Ivory Shade + Matte Black Base", spoolName: "Warm Ivory + Matte Black", hex: "#222426", accentHex: "#EAE4D7", imageIndex: 1 },
      { label: "Warm Ivory Shade + Botanical Sage Base", spoolName: "Warm Ivory + Botanical Sage", hex: "#8FA88E", accentHex: "#EAE4D7", imageIndex: 2 },
    ],
    images: makeImages("sunae-woven-stash-table-lamp", [
      "SUNAE Woven Architectural Table Lamp glowing at 2700K warm white on a bedside table",
      "SUNAE lamp lifted to reveal the concealed screw-in secret ring and keepsake compartment inside the sculpted base",
      "Macro detail of the woven lattice shade diffusing soft warm evening light without glare",
      "Daylight editorial view of SUNAE Woven Table Lamp in Warm Ivory and Warm Sand stoneware tones",
      "Detail of the precision threaded hidden stash chamber built into the SUNAE lamp pedestal",
    ]),
  }),

  baseProduct({
    id: "mailys-woven-table-lamp",
    name: "MAILYS Tall Woven Architectural Table Lamp — Warm 2700K Ambient Bedside Lamp (Bulb & Cord Included)",
    category: "Lamps & Personalized Gifts",
    material: "Matte PLA Bioplastic & E26 Warm LED Cord Kit",
    priceCents: 7099,
    description: "An heirloom-scale woven architectural table lamp whose intricate basket-weave shade casts warm, honeyed lattice shadows across bedrooms, living rooms, and reading nooks. Crafted to order in Edmonton in Warm Ivory diffuser bioplastic paired with your choice of sculpted matte base, complete with switched E26 power cord and warm 2700K LED bulb.",
    included: "One finished MAILYS woven architectural shade, one sculpted E26 lamp base, one UL/CSA-listed inline-switched E26 cord kit, and one warm 2700K LED bulb.",
    dimensions: "Assembled lamp: approx. 188 mm diameter × 285 mm tall.",
    notes: "Use low-heat LED bulbs ONLY (max 9W LED). Crafted to order in Edmonton, Alberta. Add any $12.99+ magnetic frame or ring box to cross $80 for FREE tracked Canadian shipping! Designed by Charles Regaud Design. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "MAILYS Woven Architectural Bedside Table Lamp (LED Bulb & Cord Included) — Made in Canada",
    seoDescription: "Tall woven lattice ambient table lamp crafted in Edmonton with switched E26 cord & warm 2700K LED bulb included ($70.99 CAD). Romantic bedroom & home gift.",
    searchKeywords: [
      "architectural 3d printed table lamp",
      "woven bedside lamp Canada",
      "warm ambient night light lamp",
      "anniversary housewarming lamp gift",
      "scandinavian woven shade lamp",
      "luxury gift for couple home",
      "MAILYS Table Lamp",
    ],
    colorOptions: [
      { label: "Warm Ivory Shade + Warm Sand Base", spoolName: "Warm Ivory + Warm Sand", hex: "#C8B090", accentHex: "#EAE4D7", imageIndex: 0 },
      { label: "Warm Ivory Shade + Matte Black Base", spoolName: "Warm Ivory + Matte Black", hex: "#222426", accentHex: "#EAE4D7", imageIndex: 1 },
      { label: "All Warm Ivory", spoolName: "Warm Ivory", hex: "#EAE4D7", imageIndex: 2 },
    ],
    images: makeImages("mailys-woven-table-lamp", [
      "MAILYS Tall Woven Architectural Table Lamp casting warm 2700K woven light across a modern nightstand",
      "Close-up of MAILYS woven shade texture showing glowing textile-inspired 3D lattice",
      "Full silhouette of MAILYS Woven Table Lamp in daylight Warm Ivory and Warm Sand finish",
      "Top-down warm ambient glow detail of MAILYS table lamp",
      "Living room styling of MAILYS Woven Architectural Table Lamp",
    ]),
  }),

  baseProduct({
    id: "heart-shadow-box-lamp",
    name: "Heart Shadow-Box Table Lamp — Illuminated Couple Under Moon & Stars (LED & Optional Names Included)",
    category: "Lamps & Personalized Gifts",
    material: "Matte PLA Bioplastic & Warm USB LED Illumination",
    priceCents: 5399,
    description: "Seven precision depth-layered lithophane-style silhouette plates sit inside a sculpted heart frame — switching on the warm LED backlight reveals a romantic couple on a swing beneath a crescent moon and starry sky! Add optional custom couple initials or an anniversary date along the lower heart rim at no extra charge.",
    included: "One assembled 7-layer Heart Shadow-Box Table Lamp with integrated warm LED lighting and switched USB power cable.",
    dimensions: "Approx. 185 × 168 × 48 mm.",
    notes: "Optional custom initials/date (up to 18 characters, e.g. 'A & M · 02.14.27') printed cleanly in contrasting filament. Crafted in Edmonton, Alberta. Designed by In-House. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Illuminated Heart Shadow-Box Couple Lamp — Moon & Stars Romantic Night Light | Canada",
    seoDescription: "Multi-layer glowing heart shadow-box lamp revealing a couple on a swing under moon and stars ($53.99 CAD, warm LED included). Optional custom initials.",
    searchKeywords: [
      "heart shadow box lamp",
      "couple under moon night light",
      "romantic anniversary table lamp",
      "layered light box valentine gift",
      "personalized couple night light",
      "girlfriend wife bedroom gift",
      "Heart Lamp Couple Swing",
    ],
    colorOptions: [
      { label: "Matte Black Frame + Warm Ivory Layers", spoolName: "Matte Black + Warm Ivory", hex: "#222426", accentHex: "#EAE4D7", imageIndex: 0 },
      { label: "Crimson Rose Frame + Warm Ivory Layers", spoolName: "Crimson Rose + Warm Ivory", hex: "#B91C1C", accentHex: "#EAE4D7", imageIndex: 1 },
    ],
    customTextOption: {
      label: "Optional Couple Initials / Date Plaque (Free)",
      placeholder: "e.g. A & M · 02.14.27 (or leave blank)",
      maxLength: 18,
      attributeKey: "Custom nameplate text",
      helper: "Optional up to 18 characters — leave blank for the classic minimalist bezel.",
    },
    images: makeImages("heart-shadow-box-lamp", [
      "Heart Shadow-Box Table Lamp illuminated in warm amber revealing a couple on a swing under a crescent moon and stars",
      "Evening bedside glow of the 7-layer Heart Shadow-Box Couple Lamp",
      "Angled perspective showing multi-plane 3D depth inside the Heart Shadow-Box frame",
      "Daylight off-state view of the sculpted Heart Shadow-Box Lamp",
    ]),
  }),

  baseProduct({
    id: "heart-bookend-bud-vase",
    name: "Ribbed Heart Bookshelf Bookend & Glass-Tube Bud Vase — Real 20mm Glass Rose Tube Included",
    category: "Planters & pots",
    material: "Matte PLA Bioplastic & Borosilicate Glass Tube",
    priceCents: 2199,
    description: "Built for romantasy readers and BookTok shelves: an architectural fluted heart bookend that braces your favourite novels while holding a real 20 × 150 mm clear glass water tube for a fresh Valentine rose, dried eucalyptus, or propagation cutting — keeping water 100% isolated from hardcover pages!",
    included: "One finished ribbed Heart Bookend & Bud Vase in your selected matte studio shade plus one removable 20 × 150 mm clear glass flower tube. Books and flowers are not included.",
    dimensions: "Heart bookend body: approx. 132 × 118 × 68 mm · includes removable 20 × 150 mm clear glass water tube.",
    notes: "Pairs effortlessly with our Book-Shaped Bookshelf Bookend Planter for a complete book-lover gift set! Crafted in Edmonton, Alberta. Designed by Holydesign. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Ribbed Heart Bookend & Glass Bud Vase — Bookish Valentine Gift for Readers | Canada",
    seoDescription: "Architectural ribbed heart bookend with removable 20×150 mm glass bud vase tube for fresh roses right on your bookshelf ($21.99 CAD). Made in Edmonton.",
    searchKeywords: [
      "heart bookend vase",
      "booktok valentine gift",
      "romantasy bookshelf decor",
      "book lover gift for her",
      "glass tube propagation bookend",
      "ribbed heart shelf decor",
      "galentines bookish gift",
      "Heart Book Holder Vase",
    ],
    colorOptions: [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.blush, imageIndex: 0 },
      { ...SWATCHES.ivory, imageIndex: 0 },
      { ...SWATCHES.sage, imageIndex: 0 },
    ],
    images: makeImages("heart-bookend-bud-vase", [
      "Crimson Rose ribbed Heart Bookend & Glass Bud Vase supporting hardcover novels on a warm wooden bookshelf",
    ]),
  }),

  baseProduct({
    id: "horizon-edc-charging-tray",
    name: "Horizon Modular 3-in-1 Wireless Charging & Men's EDC Valet Tray — Personalized Nightstand Dock",
    category: "Desk & Console Docks",
    priceCents: 3799,
    description: "The #1 Valentine & anniversary gift for boyfriends and husbands who appreciate a clean setup: Horizon combines a precision wireless/MagSafe phone-pad deck with a smooth-gliding top catch-all lid and concealed lower compartments for wallets, AirPods, watches, rings, and everyday-carry keys. Add his monogram initials flush into the sliding lid at no extra cost.",
    included: "One assembled 3-part modular Horizon EDC Valet & Charging Dock (compartment base, sliding stash tray, and cable-routed charging deck). Wireless charging puck, cables, phone, and EDC accessories are not included.",
    dimensions: "Assembled dock: approx. 218 × 154 × 46 mm · cable-routed wireless pad recess fits standard 56–60 mm MagSafe/Qi pucks.",
    notes: "Optional custom monogram/initials (up to 12 characters) 3D-printed flush on our 4-head system with zero stickers or ink to peel. Crafted in Edmonton, Alberta. Designed by Jer{folio}. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Men's EDC Valet Tray & Modular Wireless Charging Nightstand Organizer — Gift for Him | Canada",
    seoDescription: "Modular 3-in-1 men's nightstand EDC valet tray & wireless charging dock with hidden key/ring stash and free monogram initials ($37.99 CAD). Made in Edmonton.",
    searchKeywords: [
      "valentine gift for him",
      "valentine gift for boyfriend",
      "husband anniversary desk gift",
      "mens edc valet tray Canada",
      "magsafe nightstand organizer",
      "wireless charging catchall tray",
      "personalized monogram mens gift",
      "minimalist desk organizer for men",
      "Horizon Modular Charging Tray",
    ],
    colorOptions: [
      { label: "Matte Black + Warm Sand Lid", spoolName: "Matte Black + Warm Sand", hex: "#222426", accentHex: "#C8B090", imageIndex: 0 },
      { label: "Matte Black + Botanical Sage Lid", spoolName: "Matte Black + Botanical Sage", hex: "#222426", accentHex: "#8FA88E", imageIndex: 1 },
      { label: "Matte Black + Crimson Accent", spoolName: "Matte Black + Crimson Rose", hex: "#222426", accentHex: "#B91C1C", imageIndex: 2 },
      { label: "All Matte Black", spoolName: "Matte Black", hex: "#222426", imageIndex: 3 },
    ],
    customTextOption: {
      label: "Optional Flush Monogram / Initials on Lid (Free)",
      placeholder: "e.g. J.M., ALEX, or leave blank",
      maxLength: 12,
      attributeKey: "Custom nameplate text",
      helper: "Optional up to 12 characters printed flush into the sliding valet lid.",
    },
    images: makeImages("horizon-edc-charging-tray", [
      "Horizon Modular 3-in-1 Wireless Charging & EDC Valet Tray organizing smartphone, earbuds, and everyday carry items",
      "Sliding valet lid opened on the Horizon EDC Dock to reveal concealed lower wallet, ring, and key compartments",
      "Clean rear cable-routing channel and modular wireless charging pad deck on Horizon organizer",
      "Top-down architectural grid layout of the Horizon Men's Nightstand & Desk Valet Tray",
      "Two-tone Matte Black and Warm Sand Horizon EDC Dock styled on an executive workspace",
    ]),
  }),

  baseProduct({
    id: "sweet-rose-ring-box",
    name: "Sweet Rose Engagement Ring Box & Hidden Jewelry Container — Sculpted Forever-Rose Proposal Vault",
    category: "Roses & Hearts gifts",
    priceCents: 2099,
    video: "/media/shop/sweet-rose-ring-box/sweet-rose-ring-box.webm",
    description: "Twenty-five percent of Valentine shoppers gift rings or jewelry — present yours inside a sculpted forever rose that never wilts. Lift the layered crimson rose petals off the botanical stem base to unveil a concealed ring slot and secret necklace/earring chamber inside.",
    included: "One assembled 3-part Sweet Rose Ring Box & Hidden Jewelry Container (sculpted rose petal lid, inner ring/jewelry cylinder, and leaf pedestal base). Rings and jewelry shown are not included.",
    dimensions: "Approx. 84 mm diameter × 150 mm tall · fits standard engagement, promise, and wedding bands plus stud earrings or dainty chains.",
    notes: "100% support-free multi-part precision fit in solid matte PLA bioplastic. Crafted in Edmonton, Alberta.",
    seoTitle: "Sculpted Red Rose Engagement Ring Box & Secret Proposal Jewelry Holder — Made in Canada",
    seoDescription: "Forever-rose proposal ring box & hidden jewelry container ($20.99 CAD). Lift the sculpted rose head to reveal the ring slot inside. Crafted in Edmonton.",
    searchKeywords: [
      "rose engagement ring box",
      "proposal ring holder Canada",
      "forever rose jewelry box",
      "valentine proposal ring case",
      "hidden ring container rose",
      "promise ring gift box for her",
      "wedding ring bearer rose",
      "Sweet Rose Ring Box",
    ],
    colorOptions: [
      { label: "Crimson Rose + Botanical Sage Stem", spoolName: "Crimson Rose + Botanical Sage", hex: "#B91C1C", accentHex: "#8FA88E", imageIndex: 0 },
      { label: "Blush Pink Rose + Botanical Sage Stem", spoolName: "Blush Pink + Botanical Sage", hex: "#F0C4CC", accentHex: "#8FA88E", imageIndex: 1 },
      { label: "Warm Ivory Wedding Rose + Sage Stem", spoolName: "Warm Ivory + Botanical Sage", hex: "#EAE4D7", accentHex: "#8FA88E", imageIndex: 2 },
    ],
    images: makeImages("sweet-rose-ring-box", [
      "Sweet Rose sculpted Crimson Rose Engagement Ring Box standing on its Botanical Sage leaf pedestal",
      "Open Sweet Rose Ring Box revealing the concealed engagement ring slot inside the rose bloom",
      "Three-quarter close-up of layered rose petals on the Sweet Rose Proposal Ring Vault",
      "Hidden inner jewelry compartment of the Sweet Rose Container & Ring Box",
      "Studio display of the Sweet Rose forever-rose ring holder closed as tabletop floral decor",
    ]),
  }),

  baseProduct({
    id: "bloom-frame-magnetic-photo",
    name: "Bloom Frame Personalized Rose Magnetic Fridge Photo Frames — Printed Photos & Custom Names Included",
    category: "Personalized photo holders",
    material: "Matte PLA Bioplastic & Neodymium Magnets",
    priceCents: 1299,
    video: "/media/shop/bloom-frame-magnetic-photo/bloom-frame-magnetic-photo.webm",
    personalization: { kind: "photo-print", photoCount: 1 },
    description: "Sculpted corner roses and a dedicated lower nameplate turn your refrigerator, office board, or locker into a personalized gallery! Every frame arrives with high-pull neodymium magnets AND your uploaded photo printed, trimmed, and fitted for you — plus optional couple names or a date printed on the nameplate. Choose Instax Mini ($12.99), Polaroid 600 ($13.99), or save with the Couple 2-Pack ($21.99), 3-Pack ($27.99), or 5-Frame Family Collage ($39.99).",
    included: "Your selected pack of Bloom Frame magnetic rose photo frames with embedded neodymium magnets and printed & fitted customer photograph(s) included.",
    dimensions: "Instax Mini Frame: approx. 72 × 98 × 11 mm (fits 54 × 86 mm print). Polaroid 600 Frame: approx. 98 × 118 × 12 mm (fits 79 × 79 mm print).",
    notes: "Upload your lead photo right on this page and include your custom nameplate text (e.g. 'ALEX & MAYA · 2027') in the photo instructions box! For 2-Pack, 3-Pack, or 5-Pack orders, reply to your order confirmation email with your additional photos (or we print matching copies if 1 photo is sent). Personalized items are excluded from change-of-mind returns.",
    seoTitle: "Personalized Rose Magnetic Fridge Photo Frame — Printed Photo & Custom Name Included | Canada",
    seoDescription: "Magnetic rose fridge photo frames with your printed photo & custom couple name included! Single from $12.99 or Couple 2-Pack $21.99 CAD. Made in Edmonton.",
    searchKeywords: [
      "magnetic fridge photo frame",
      "personalized couple fridge magnet",
      "printed photo magnet gift",
      "instax mini magnetic frame",
      "polaroid fridge magnet custom",
      "rose picture magnet Valentine",
      "anniversary kitchen magnet",
      "Bloom Frame Magnetic Photo Frame",
    ],
    variantLabel: "Frame size & pack",
    variants: [
      makeVariant("bloom-frame-instax-single", "1 × Instax Mini Magnetic Frame (+ 1 Printed Photo & Name)", 1299, "Approx. 72 × 98 × 11 mm · 1 printed photo & magnets included.", { imageIndex: 0 }),
      makeVariant("bloom-frame-polaroid-single", "1 × Polaroid 600 Magnetic Frame (+ 1 Printed Photo & Name)", 1399, "Approx. 98 × 118 × 12 mm · 1 printed photo & magnets included.", { imageIndex: 1 }),
      makeVariant("bloom-frame-couple-2pack", "Couple 2-Pack — 2 Magnetic Frames + 2 Printed Photos + Custom Names (Most Popular)", 2199, "Two magnetic rose frames (mix Instax or Polaroid in notes) + 2 printed photos fitted.", { imageIndex: 2 }),
      makeVariant("bloom-frame-story-3pack", "3-Frame Story Trio — 3 Magnetic Frames + 3 Printed Photos", 2799, "Three magnetic rose frames + 3 printed & fitted photos.", { imageIndex: 3 }),
      makeVariant("bloom-frame-collage-5pack", "5-Frame Family Collage — 5 Magnetic Frames + 5 Printed Photos", 3999, "Five magnetic rose frames + 5 printed & fitted photos.", { imageIndex: 4 }),
    ],
    images: makeImages("bloom-frame-magnetic-photo", [
      "Bloom Frame Personalized Rose Magnetic Fridge Photo Frame displaying a printed couple photo",
      "Polaroid 600 size Bloom Frame Magnetic Rose Photo Frame with sculpted corner roses",
      "Couple 2-Pack of Bloom Frame Magnetic Photo Frames arranged together on a kitchen refrigerator",
      "Angled detail showing 3D sculpted rose corners and lower custom nameplate bar on Bloom Frame",
      "Multi-frame fridge collage of Bloom Frame magnetic rose keepsakes",
    ]),
  }),

  baseProduct({
    id: "ripple-heart-ring-box",
    name: "Ripple Heart Proposal Ring Box — Textured Screw-Click Pocket Ring Vault",
    category: "Roses & Hearts gifts",
    priceCents: 1299,
    description: "Designed by Lunfardo: a pocket-friendly architectural rippled heart ring vault with a satisfying mechanical screw-click closure that hides discreetly in a coat pocket until the big moment — then lives on the nightstand as a daily ring safe.",
    included: "One finished 2-piece Ripple Heart Ring Box with cushioned ring slot insert (1 mm, 2 mm, or 3 mm band fit). Ring not included.",
    dimensions: "Approx. 52 × 48 × 36 mm · pocket-slim profile for surprise proposals and travel ring storage.",
    notes: "Crafted to order in Edmonton, Alberta. Designed by Lunfardo. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Ripple Heart Pocket Engagement Ring Box — Mechanical Screw-Click Ring Safe | Canada",
    seoDescription: "Architectural rippled heart pocket engagement & travel ring box ($12.99 CAD) crafted in Edmonton. Discreet coat-pocket size for Valentine proposals.",
    searchKeywords: [
      "pocket engagement ring box",
      "slim proposal ring case",
      "heart ring holder travel",
      "small gift add on under 15",
      "nightstand ring vault",
      "Ripple Heart Ring Box Lunfardo",
    ],
    colorOptions: [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.black, imageIndex: 1 },
      { ...SWATCHES.ivory, imageIndex: 2 },
      { ...SWATCHES.blush, imageIndex: 3 },
    ],
    images: makeImages("ripple-heart-ring-box", [
      "Ripple Heart Proposal Ring Box opened to show precision ring slot and architectural rippled shell",
      "Closed pocket-slim Ripple Heart Ring Vault highlighting tactile wave ribs",
      "Multiple matte studio colourways of the Lunfardo Ripple Ring Box",
      "Close-up of the mechanical twist-click closure on the Ripple Heart Ring Box",
    ]),
  }),

  baseProduct({
    id: "ripple-heart-gift-box",
    name: "Ripple Heart Woven Rose-Ribbon Gift Box — Sculptural Jewelry, Truffle & Keepsake Box",
    category: "Roses & Hearts gifts",
    priceCents: 2799,
    description: "Elevate chocolates, jewelry, or love notes into a lasting keepsake: Lunfardo's Ripple Heart Gift Box pairs a fluted matte stoneware-feel heart vessel with a contrasting sculpted rose-ribbon cross band on the lid — zero wrapping paper required.",
    included: "One finished multi-part Ripple Heart Keepsake Box with contrasting sculpted rose-ribbon lid band. Chocolates and props shown are not included.",
    dimensions: "Approx. 142 × 132 × 56 mm.",
    notes: "Multi-part solid matte colour construction (no paint). Crafted in Edmonton, Alberta. Designed by Lunfardo. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Ripple Heart Keepsake & Chocolate Gift Box with Sculpted Rose Ribbon — Made in Edmonton",
    seoDescription: "Fluted matte heart jewelry and chocolate keepsake box topped with a contrasting sculpted rose-ribbon band ($27.99 CAD). Reusable heirloom Valentine box.",
    searchKeywords: [
      "heart keepsake gift box",
      "reusable valentine chocolate box",
      "heart jewelry organizer box",
      "rose ribbon heart box",
      "bridal shower keepsake box",
      "Ripple Heart Box Lunfardo",
    ],
    colorOptions: [
      { label: "Warm Ivory Box + Crimson Ribbon", spoolName: "Warm Ivory + Crimson Rose", hex: "#EAE4D7", accentHex: "#B91C1C", imageIndex: 0 },
      { label: "Blush Pink Box + Crimson Ribbon", spoolName: "Blush Pink + Crimson Rose", hex: "#F0C4CC", accentHex: "#B91C1C", imageIndex: 1 },
      { label: "Warm Ivory Box + Blush Ribbon", spoolName: "Warm Ivory + Blush Pink", hex: "#EAE4D7", accentHex: "#F0C4CC", imageIndex: 2 },
    ],
    images: makeImages("ripple-heart-gift-box", [
      "Open Ripple Heart Keepsake Box filled with chocolates beside its sculpted rose-ribbon lid",
      "Closed Ripple Heart Gift Box in Warm Ivory with contrasting Crimson Rose ribbon band",
      "Macro texture view of the Lunfardo rippled heart walls and woven ribbon relief",
      "Vanity organizer styling of the Ripple Heart Jewelry & Keepsake Box",
    ]),
  }),

  baseProduct({
    id: "amoline-heart-tray-polaroid",
    name: "Amoline Ribbed Heart Vanity Catch-All Tray & Upright Polaroid Photo Stand (Photo Included)",
    category: "Personalized photo holders",
    priceCents: 3099,
    personalization: { kind: "photo-print", photoCount: 1 },
    description: "Architectural radial ribs form a generous heart-shaped nightstand and vanity catch-all dish whose perimeter ridges neatly hold an upright Polaroid-style couple photo or love card while cradling daily rings, earrings, and lip balm in the center! Includes 1 customer photograph printed and fitted in Edmonton.",
    included: "One finished Amoline Ribbed Heart Catch-All Tray with non-slip feet plus one customer-uploaded Polaroid-style photograph printed and trimmed for the perimeter slot. Jewelry not included.",
    dimensions: "Approx. 168 × 154 × 26 mm.",
    notes: "Upload your favourite couple, pet, or Galentine photo right on this page before adding to cart! Personalized photo items are excluded from change-of-mind returns. Designed by additiveworks. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Ribbed Heart Jewelry Catch-All Tray & Polaroid Photo Stand (Printed Photo Included) | Canada",
    seoDescription: "Architectural ribbed heart ring dish & upright Polaroid photo holder with your printed photo included ($30.99 CAD). Vanity & Galentine gift made in Edmonton.",
    searchKeywords: [
      "heart jewelry trinket dish",
      "polaroid stand jewelry tray",
      "galentines vanity gift",
      "nightstand ring dish with photo",
      "ribbed heart catchall tray",
      "girlfriend bedside organizer",
      "Amoline Heart Tray",
    ],
    colorOptions: [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.blush, imageIndex: 1 },
      { ...SWATCHES.ivory, imageIndex: 2 },
    ],
    images: makeImages("amoline-heart-tray-polaroid", [
      "Amoline Ribbed Heart Catch-All Tray in Crimson Rose holding jewelry and an upright printed Polaroid photo",
      "Overhead view of Amoline Ribbed Heart Vanity Dish showing precision radial grooves",
      "Side profile of Amoline Heart Tray holding a photograph upright in its ribbed perimeter channel",
      "Close-up of fine architectural ridges and matte finish on the Amoline Heart Catch-All Tray",
      "Vanity bedside styling of Amoline Heart Ring Dish & Photo Stand",
    ]),
  }),

  baseProduct({
    id: "amare-heart-phone-stand",
    name: "Amare Sculptural Heart Desk Phone & Mini-Tablet Stand — Hands-Free FaceTime Dock",
    category: "Desk & Console Docks",
    priceCents: 1899,
    description: "Clean, sculptural curves form a weighted heart silhouette engineered to cradle any iPhone, Android phone (with case), or e-reader at the ideal viewing angle for FaceTime calls, desk notifications, and bedside charging.",
    included: "One finished Amare Sculptural Heart Phone Stand with protective non-slip base pads. Phone not included.",
    dimensions: "Approx. 96 × 92 × 64 mm · fits smartphones & e-readers up to 14 mm case thickness.",
    notes: "100% support-free smooth matte PLA bioplastic crafted in Edmonton, Alberta. Designed by additiveworks. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Sculptural Heart Desk Phone Stand — Cute Minimalist Smartphone Dock Made in Edmonton",
    seoDescription: "Minimalist sculptural heart desk & nightstand phone stand in Blush Pink, Crimson Rose, Warm Ivory, or Matte Black ($18.99 CAD). Crafted in Edmonton.",
    searchKeywords: [
      "heart phone stand desk",
      "cute desk phone holder gift",
      "galentines coworker desk gift",
      "long distance relationship facetime stand",
      "minimalist nightstand phone dock",
      "gift under 20 Canada",
      "Amare Heart Phone Stand",
    ],
    colorOptions: [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.blush, imageIndex: 1 },
      { ...SWATCHES.ivory, imageIndex: 2 },
      { ...SWATCHES.black, imageIndex: 3 },
    ],
    images: makeImages("amare-heart-phone-stand", [
      "Amare Sculptural Heart Phone Stand in Crimson Rose on a minimalist desk",
      "Smartphone resting hands-free in the Amare Heart Desk Phone Dock",
      "Three-quarter sculptural curve view of the Amare Heart Phone Stand",
      "Side profile showing deep case-friendly device channel on Amare Phone Stand",
    ]),
  }),

  baseProduct({
    id: "tulip-bud-vial-case",
    name: "Tulip Bud 6-Vial Storage Case & Travel Perfume / Peptide Organizer — With 2-in-1 Opener Tool",
    category: "Clever Home & Décor",
    priceCents: 2099,
    video: "/media/shop/tulip-bud-vial-case/tulip-bud-vial-case.webm",
    description: "Discreet floral vanity elegance meets protective hardshell storage: this sculpted Tulip Bud twist-lock pod holds six standard 3 mL glass vials, perfume decants, skincare ampoules, or peptide/GLP-1/insulin vials upright in the fridge or handbag while looking like a charming spring flower Sculpture. Includes a matching 2-in-1 vial cap & ampoule opener tool.",
    included: "One finished 6-vial Tulip Bud hardshell storage pod (petal lid + botanical leaf base) plus one matching 2-in-1 vial opener tool. Vials are not included.",
    dimensions: "Approx. 88 mm diameter × 96 mm tall · six ~19 mm cushioned slots for standard 3 mL vials & travel atomizers.",
    notes: "Safe for refrigerator and travel bag use; hand wash cool only. Protective organizer only (not a medical device). Crafted in Edmonton, Alberta.",
    seoTitle: "Tulip Bud 3mL Vial Storage Case & Discreet Travel Perfume / Peptide Organizer | Canada",
    seoDescription: "Discreet floral Tulip Bud 6-vial 3mL storage case & fridge/travel organizer with 2-in-1 opener tool ($20.99 CAD). Blush Pink, Crimson, or Ivory. Made in Edmonton.",
    searchKeywords: [
      "floral vial storage case",
      "discreet peptide fridge organizer",
      "3ml travel perfume vial case",
      "tulip flower pill vial pod",
      "skincare ampoule travel case",
      "self care valentine gift for her",
      "glp1 vial holder cute",
      "Tulip Bud Vial Case",
    ],
    colorOptions: [
      { label: "Blush Pink Tulip + Botanical Sage Base", spoolName: "Blush Pink + Botanical Sage", hex: "#F0C4CC", accentHex: "#8FA88E", imageIndex: 0 },
      { label: "Crimson Tulip + Botanical Sage Base", spoolName: "Crimson Rose + Botanical Sage", hex: "#B91C1C", accentHex: "#8FA88E", imageIndex: 1 },
      { label: "Warm Ivory Tulip + Botanical Sage Base", spoolName: "Warm Ivory + Botanical Sage", hex: "#EAE4D7", accentHex: "#8FA88E", imageIndex: 2 },
    ],
    images: makeImages("tulip-bud-vial-case", [
      "Tulip Bud 6-Vial Floral Storage Pod closed in Blush Pink petals and Botanical Sage stem base",
      "Open Tulip Bud Vial Case showing six precision 3 mL vial slots and matching opener tool",
      "Side profile of the Tulip Bud discreet vanity & refrigerator vial organizer",
      "Lifestyle vanity display of the Tulip Bud 3 mL Vial Case",
    ]),
  }),

  baseProduct({
    id: "rose-bloom-vial-case",
    name: "Rose Bloom 6-Vial Storage Case & Discreet Vanity / Travel Organizer — With 2-in-1 Opener Tool",
    category: "Clever Home & Décor",
    priceCents: 1799,
    video: "/media/shop/rose-bloom-vial-case/rose-bloom-vial-case.webm",
    description: "Keep six 3 mL travel perfume samples, essential oil rollers, skincare serums, or peptide vials upright, protected, and completely disguised inside a sculpted crimson or blush Rose Bloom vanity pod. Includes our 2-in-1 vial cap & ampoule opener tool.",
    included: "One finished 6-vial Rose Bloom hardshell storage case plus one matching 2-in-1 vial opener tool. Vials not included.",
    dimensions: "Approx. 86 mm diameter × 82 mm tall · six ~19 mm slots for standard 3 mL vials.",
    notes: "Fridge and travel safe; keep away from dishwashers and high heat. Crafted to order in Edmonton, Alberta.",
    seoTitle: "Rose Bloom 3mL Vial Storage Case & Discreet Vanity Travel Organizer — Made in Edmonton",
    seoDescription: "Sculpted Rose Bloom 6-vial 3mL storage case & travel organizer with 2-in-1 opener tool ($17.99 CAD). Discreet floral vanity & fridge pod made in Canada.",
    searchKeywords: [
      "rose vial storage case",
      "3ml vial holder Canada",
      "essential oil vial travel pod",
      "discreet fridge vial box",
      "perfume sample organizer gift",
      "galentines self care gift",
      "Rose Bloom Vial Case",
    ],
    colorOptions: [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.blush, imageIndex: 1 },
      { ...SWATCHES.ivory, imageIndex: 2 },
    ],
    images: makeImages("rose-bloom-vial-case", [
      "Rose Bloom sculpted crimson rose 6-vial storage pod closed as vanity decor",
      "Open Rose Bloom Vial Case revealing six upright 3 mL vial compartments",
      "Detail of carved rose petals on the Rose Bloom hardshell travel organizer",
      "Lifestyle shot of the Rose Bloom Vial Case with 2-in-1 opener tool",
    ]),
  }),

  baseProduct({
    id: "sweetheart-desk-proposal-box",
    name: "Sweetheart Desk & Proposal Pick-N Gift Box — Mix & Match Ring Vault, Heart Stand & Rose LED",
    category: "Roses & Hearts gifts",
    priceCents: 2799,
    description: "Build a curated Valentine or Galentine gift box in seconds and save with shared-box studio bundle pricing! Mix & match across four best-selling keepsakes: (1) Ripple Screw-Click Heart Ring Box, (2) Amare Sculptural Heart Phone Stand, (3) Bloom Glow Rose LED Tealight (LED included), and (4) Bloom Magnetic Rose Fridge Frame — or grab the Complete 4-Piece Collector Box for $38.99 CAD!",
    included: "Your selected 2-Piece ($27.99), 3-Piece ($33.99), Complete 4-Piece ($38.99), or 5-Piece ($49.99) Sweetheart Gift Box crafted in your chosen studio palette (LED tealight & fridge magnets included on respective pieces).",
    dimensions: "Gift-boxed multi-piece studio set · individual piece sizes from 52 mm (Ring Vault) to 98 mm (Amare Stand & Magnetic Frame).",
    notes: "Tell us your exact piece picks or colour preference in the Gift Box Selection box above (or leave blank for our signature curated mix: 1 Ring Box + 1 Heart Phone Stand + 1 Rose LED Tealight on 3-Packs, and 1 of each on the 4-Piece Collector Box!). Crafted in Edmonton, Alberta. Designed by Lunfardo & additiveworks. Printed and sold by Custom Build Studio — Hive Authorized Seller.",
    seoTitle: "Sweetheart Valentine Gift Box Set — Ring Box, Heart Phone Stand & Rose LED Bundle | Canada",
    seoDescription: "Curated Valentine gift box: mix & match Ripple Heart Ring Box, Amare Heart Phone Stand, Rose LED Tealight & Magnetic Frame. Pick 2 ($27.99), Pick 3 ($33.99), or Full 4-Pc Set ($38.99).",
    searchKeywords: [
      "valentine gift box for her Canada",
      "proposal gift set ring box",
      "galentines gift bundle",
      "sweetheart desk gift set",
      "curated romantic gift box Edmonton",
      "Sweetheart Desk Proposal Pick 3 Box",
    ],
    colorOptions: [
      { label: "Crimson Rose & Warm Ivory Signature Mix", spoolName: "Crimson Rose + Warm Ivory", hex: "#B91C1C", accentHex: "#EAE4D7", imageIndex: 0 },
      { label: "Blush Pink & Warm Ivory Pastel Mix", spoolName: "Blush Pink + Warm Ivory", hex: "#F0C4CC", accentHex: "#EAE4D7", imageIndex: 1 },
      { label: "All Crimson Rose Romance", spoolName: "Crimson Rose Red", hex: "#B91C1C", imageIndex: 2 },
    ],
    customTextOption: {
      label: "Your Item Picks / Custom Note (Optional)",
      placeholder: "e.g. Ring Box + Phone Stand + Rose LED (or leave default)",
      maxLength: 60,
      attributeKey: "Gift box choices",
      helper: "Tell us which designs to include (defaults to 1 of each top pick).",
    },
    variantLabel: "Gift box tier",
    variants: [
      makeVariant("sweetheart-box-pick-2", "Pick Any 2 Duo Gift Box", 2799, "Choose any 2 keepsakes in one shared studio gift box.", { imageIndex: 0 }),
      makeVariant("sweetheart-box-pick-3", "Pick Any 3 Sweetheart Gift Box (Most Popular)", 3399, "Choose any 3 keepsakes (default: Ring Vault + Heart Phone Stand + Rose LED Tealight).", { imageIndex: 1 }),
      makeVariant("sweetheart-box-full-4pc", "Complete 4-Piece Collector Box (1 of All 4 Designs!)", 3899, "Includes Ripple Ring Box + Amare Phone Stand + Bloom Glow LED Tealight + Magnetic Rose Frame.", { imageIndex: 2 }),
      makeVariant("sweetheart-box-pick-5", "5-Piece Galentine / Table Mega Pack", 4999, "Choose any 5 pieces across the 4 designs for gifting or date-night tables.", { imageIndex: 3 }),
    ],
    images: makeImages("sweetheart-desk-proposal-box", [
      "Ripple Heart Screw-Click Proposal Ring Vault included in the Sweetheart Gift Box",
      "Amare Sculptural Heart Desk Phone Stand included in the Sweetheart Gift Box",
      "Bloom Glow Sculpted Crimson Rose LED Tealight Holder glowing warmly",
      "Bloom Frame Magnetic Rose Photo Frame included in the Complete 4-Piece Collector Box",
    ]),
  }),
];

function applyCatalogUpdates(productsInput, collectionsInput) {
  let products = structuredClone(productsInput);
  let collections = structuredClone(collectionsInput);

  // 1. Per A1 owner confirmation: exclude 47h love-arrangement-rose-table-lamp capacity bottleneck, keep fast Drop 198 items
  products = products.filter(p => p.id !== "love-arrangement-rose-table-lamp");
  for (const c of collections) {
    if (Array.isArray(c.products)) {
      c.products = c.products.filter(id => id !== "love-arrangement-rose-table-lamp");
    }
  }

  // 2. Reprice existing Drop 392 Roses & Hearts SKUs to exact official CBS Web App Website numbers ($1.50/hr · 20% · $4 baked · 2.9% Shopify)
  const bloomGlow = products.find(p => p.id === "bloom-glow-tealight-holder");
  if (bloomGlow) {
    bloomGlow.priceCents = 1499;
    bloomGlow.basePriceCents = 1499;
    bloomGlow.description = "Delicate sculpted rose petals cup a recessed warm LED tealight that softly illuminates dinner tables, nightstands, and bookshelves. Choose 1 Heart or Rose Bloom ($14.99), or save with our Date-Night Set of 2 ($23.99), Set of 3 ($30.99), or Table Set of 5 ($44.99) — battery LED tealights included with every holder!";
    bloomGlow.included = "Your selected single, 2-pack, 3-pack, or 5-pack of Bloom Glow sculpted rose LED tealight holders, each complete with a warm battery-powered CR2032 LED tealight.";
    bloomGlow.seoTitle = "3D Sculpted Rose LED Tealight Holders — Single $14.99 or Date-Night Set of 2 $23.99 | Canada";
    bloomGlow.seoDescription = "Sculpted rose & heart LED tealight candle holders with warm LED candles included: $14.99 single, $23.99 Set of 2, or $30.99 Set of 3. Crafted in Edmonton.";
    bloomGlow.colorOptions = [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.ivory, imageIndex: 0 },
      { ...SWATCHES.blush, imageIndex: 0 },
    ];
    bloomGlow.variantLabel = "Shape & pack size";
    bloomGlow.variants = [
      makeVariant("bloom-glow-tealight-holder-heart", "1 × Heart Rose Tealight (1 LED Included)", 1499, "Approx. 92 × 82 × 33 mm · 1 warm LED tealight included."),
      makeVariant("bloom-glow-tealight-holder-flower", "1 × Rose Bloom Tealight (1 LED Included)", 1499, "Approx. 89 × 87 × 38 mm · 1 warm LED tealight included."),
      makeVariant("bloom-glow-tealight-holder-2pack", "Date-Night Set of 2 — 1 Heart + 1 Rose Bloom (2 LEDs Included)", 2399, "Includes 1 Heart + 1 Rose Bloom holder + 2 warm LED tealights."),
      makeVariant("bloom-glow-tealight-holder-3pack", "Centerpiece Set of 3 — Mix Heart & Bloom (3 LEDs Included)", 3099, "Three sculpted rose holders + 3 warm LED tealights."),
      makeVariant("bloom-glow-tealight-holder-5pack", "Sweetheart Table Set of 5 (5 LEDs Included)", 4499, "Five sculpted rose holders + 5 warm LED tealights."),
    ];
  }

  const stackedHearts = products.find(p => p.id === "stacked-hearts-planter");
  if (stackedHearts) {
    stackedHearts.priceCents = 2199;
    stackedHearts.basePriceCents = 2199;
    stackedHearts.seoDescription = "Sculpted crimson stacked-hearts bud vase and mini succulent planter for dried lavender, greenery, or shelf décor ($21.99 CAD). Crafted to order in Edmonton.";
  }

  const loveLetters = products.find(p => p.id === "love-letters-photo-holder");
  if (loveLetters) {
    loveLetters.priceCents = 1899;
    loveLetters.basePriceCents = 1899;
    loveLetters.description = "Bold sculpted-rose LOVE lettering holds a heart-shaped cutout of your favourite couple, wedding, or family photo right inside the \"O\". Choose Small ($18.99) for desks and nightstands or Large ($37.99) for mantels and gift tables — upload your photo and we print, heart-trim, and fit it for you in Edmonton.";
    loveLetters.seoDescription = "Sculpted red rose LOVE frame with your uploaded photo heart-trimmed and fitted inside. Small ($18.99) or Large ($37.99). Custom couple gift made in Edmonton.";
    loveLetters.variants = [
      makeVariant("love-letters-photo-holder-small", "Small Desk Size (123 × 115 mm)", 1899, "Approx. 123 × 115 × 19 mm · ~40 × 41 mm heart photo bezel."),
      makeVariant("love-letters-photo-holder-large", "Large Display Size (220 × 202 mm — Featured)", 3799, "Approx. 220 × 202 × 35 mm · ~72 × 74 mm heart photo bezel."),
    ];
  }

  const roseGarden = products.find(p => p.id === "rose-garden-photo-holder");
  if (roseGarden) {
    roseGarden.priceCents = 1999;
    roseGarden.basePriceCents = 1999;
    roseGarden.description = "A bed of sculpted roses frames your favourite photograph on any desk, nightstand, or entryway shelf! Our featured Glass Bud Vase edition ($19.99) includes a real 20 × 150 mm clear glass water tube right beside your printed photo for a fresh Valentine rose, or choose the Classic Solid Rose Base ($20.99). Upload your photograph and we print, trim, and fit it for you in Edmonton.";
    roseGarden.included = "One finished Rose Garden photo holder plus one customer-uploaded photo printed, trimmed, and fitted for you. The Glass Bud Vase option ($19.99) INCLUDES the real 20 × 150 mm glass bud-vase water tube. Flowers are not included.";
    roseGarden.seoDescription = "Sculpted rose desk photo stand with your uploaded photo printed & fitted + real glass bud vase tube ($19.99 CAD, or Solid Base $20.99). Made in Edmonton.";
    // Put Glass Bud Vase ($19.99) FIRST as the featured lead variant!
    roseGarden.variants = [
      makeVariant("rose-garden-photo-holder-vase", "Photo Holder + Real Glass Bud Vase Included (Most Popular)", 1999, "Holder body: approx. 156 × 88 × 52 mm · includes 1 printed & fitted photo + real 20 × 150 mm glass bud vase tube."),
      makeVariant("rose-garden-photo-holder-standard", "Photo Holder (Classic Solid Rose Base)", 2099, "Holder body: approx. 156 × 88 × 49 mm · includes 1 printed & fitted Polaroid-style photo."),
    ];
  }

  const rosyWine = products.find(p => p.id === "rosy-heart-wine-holder");
  if (rosyWine) {
    rosyWine.priceCents = 4899;
    rosyWine.basePriceCents = 4899;
    rosyWine.description = "A romantic heart silhouette wrapped in deeply sculpted rose petals that cradles a standard 750 mL wine bottle at center stage. Choose rich Crimson Rose Red or modern Warm Ivory stoneware finish — an unforgettable anniversary, wedding sweetheart table, Valentine's Day, or date-night centerpiece crafted to order in Edmonton ($48.99 CAD).";
    rosyWine.seoDescription = "Sculpted rose heart wine bottle holder in Crimson Red or Warm Ivory for Valentine date nights, weddings & anniversaries ($48.99 CAD). Made in Edmonton.";
    rosyWine.colorOptions = [
      { ...SWATCHES.crimson, imageIndex: 0 },
      { ...SWATCHES.ivory, imageIndex: 0 },
    ];
  }

  // 3. Reprice Personalized Photo Holders (13-Design Group + 2-Pack $27.99 + 3-Pack $35.99 from CBS Bundle Studio!)
  const photoGroup = products.find(p => p.id === "personalized-photo-holder-designs");
  if (photoGroup) {
    photoGroup.priceCents = 1699;
    photoGroup.basePriceCents = 1699;
    if (Array.isArray(photoGroup.variants)) {
      photoGroup.variants = photoGroup.variants.map(v => ({
        ...v,
        priceCents: 1699,
        basePriceCents: 1699,
      }));
    }
    photoGroup.seoTitle = "Personalized Desk Photo Holders (Photo Included) — $16.99 Single, 2 for $27.99 or 3 for $35.99";
    photoGroup.seoDescription = "Custom 3D desk photo holders with your photo printed and fitted. $16.99 single, Couple 2-Pack $27.99, or Pick Any 3 for $35.99 CAD. Crafted in Edmonton.";
    photoGroup.bundleOffers = [
      { quantity: 2, sku: "personalized-photo-holder-designs-mix-pack-2", label: "Couple 2-Pack" },
      { quantity: 3, sku: "personalized-photo-holder-designs-mix-pack", label: "Any 3 holders" },
    ];
    photoGroup.mixPackConfig = {
      allowSingle: true,
      unitSingular: "holder",
      unitPlural: "holders",
      attributeKey: "Holder designs (Mix & Match)",
    };
  }
  // Update all 13 child photo frame records to 1699
  for (const p of products) {
    if (p.listingGroup === "personalized-photo-holder-designs" && !p.purchaseOnly) {
      p.priceCents = 1699;
      p.basePriceCents = 1699;
    }
  }
  const mixPack3 = products.find(p => p.id === "personalized-photo-holder-designs-mix-pack");
  if (mixPack3) {
    mixPack3.priceCents = 3599;
    mixPack3.basePriceCents = 3599;
    mixPack3.description = "Pick & choose any 3 personalized desk photo holder designs for $35.99 CAD. Upload 1 photo for all three or up to 3 different photos — each 2.5 × 2.5 inch photo is printed, trimmed, and fitted before shipping.";
    const mixPack2 = {
      ...structuredClone(mixPack3),
      id: "personalized-photo-holder-designs-mix-pack-2",
      name: "Personalized Photo Holders — Couple 2-Pack (2 Photos Included)",
      description: "Pick & choose any 2 personalized desk photo holder designs for $27.99 CAD — includes 2 printed & fitted 2.5 × 2.5 inch photographs.",
      included: "Two personalized desk photo holders in your chosen designs, each with a 2.5 × 2.5 inch photo printed, trimmed, and fitted before shipping.",
      priceCents: 2799,
      basePriceCents: 2799,
      personalization: { photoCount: 2 },
    };
    products = products.filter(p => p.id !== "personalized-photo-holder-designs-mix-pack-2");
    products.push(mixPack2);
  }

  // 4. Upsert all 18 new Valentine 2027 root products
  const newIds = new Set(NEW_VALENTINE_PRODUCTS.map(p => p.id));
  products = products.filter(p => !newIds.has(p.id));
  products.push(...structuredClone(NEW_VALENTINE_PRODUCTS));

  // 5. Enrich searchKeywords on cross-tagged existing live winners so "valentine" / "couple" / "ring box" find them!
  const crossTagKeywordBoosts = {
    "lithophane-table-lamp": ["valentine gift for wife", "romantic couple photo lamp", "anniversary lamp gift Canada", "valentine photo keepsake"],
    "lovebirds-secret": ["valentine ring hiding box", "engagement ring birdhouse stash", "couple first home gift", "lovebirds valentine gift"],
    "personalized-name-minimal-planter": ["valentine plant gift", "galentines custom name pot", "couple kitchen herb planter"],
    "double-arc-wine-holder": ["valentine wine gift for him", "date night wine cork holder", "modern couple bar gift"],
    "book-shaped-bookend-planter": ["booktok valentine gift", "bookish girlfriend gift", "romantasy reader planter"],
    "cute-sitting-cat-planter": ["cat mom valentine gift", "blush pink cat planter", "galentines cat lover"],
    "the-eyes-swap-planter": ["pet parent valentine gift", "dog mom cat mom valentine"],
  };
  for (const [id, extraKw] of Object.entries(crossTagKeywordBoosts)) {
    const target = products.find(p => p.id === id);
    if (target) {
      const set = new Set([...(target.searchKeywords || []), ...extraKw]);
      target.searchKeywords = [...set];
    }
  }

  // 6. Collections: Create dedicated `valentines-gifts` collection + enrich `roses-hearts-gifts` & evergreen departments
  const valentineHeroOrder = [
    "nobody-valentine-couple",
    "heart-instax-photo-gift-box",
    "sweet-rose-ring-box",
    "sunae-woven-stash-table-lamp",
    "nobody-bloom-bud-vase",
    "horizon-edc-charging-tray",
    "bloom-frame-magnetic-photo",
    "heart-bookend-bud-vase",
    "lithophane-table-lamp",
    "mailys-woven-table-lamp",
    "heart-shadow-box-lamp",
    "amoline-heart-tray-polaroid",
    "rose-garden-photo-holder",
    "love-letters-photo-holder",
    "rosy-heart-wine-holder",
    "sweetheart-desk-proposal-box",
    "ripple-heart-gift-box",
    "ripple-heart-ring-box",
    "nobody-loves-embrace",
    "amare-heart-phone-stand",
    "bloom-glow-tealight-holder",
    "personalized-photo-holder-designs",
    "tulip-bud-vial-case",
    "rose-bloom-vial-case",
    "stacked-hearts-planter",
    "lovebirds-secret",
    "personalized-name-minimal-planter",
    "double-arc-wine-holder",
    "book-shaped-bookend-planter",
    "cute-sitting-cat-planter",
    "the-eyes-swap-planter",
    "framed-with-love-magnetic-frame",
    "puzzled-love-magnetic-collage",
    "cat-ching-moments-photo-holder",
    "heartstring-photo-holder",
    "light-hearted-bear-night-light",
  ].filter(id => products.some(p => p.id === id && p.launchReady !== false));

  const valentinesCollection = {
    id: "valentines-gifts",
    kind: "seasonal",
    name: "Valentine's Day Gifts & Keepsakes",
    shortName: "Valentine's Gifts",
    eyebrow: "VALENTINE'S DAY 2027 · CRAFTED IN EDMONTON",
    heading: "Crafted to be kept, not forgotten by February 15.",
    description: "Magnetic ceramic-look couple sculptures, real glass-tube fresh-rose bud vases, 4-photo heart keepsake boxes with your printed photos already fitted, woven lamps with hidden ring compartments, proposal rose vaults, and sleek EDC docks for him — made in Edmonton with $8.99 flat-rate Canadian shipping (free $80+ CAD) or free South Edmonton pickup.",
    seoTitle: "Unique Valentine's Day Gifts Canada — Custom Photo Keepsakes, Couple Sculptures, Ring Boxes & Gifts for Him",
    seoDescription: "Shop Canadian-made Valentine's Day gifts crafted in Edmonton: printed-photo heart boxes, magnetic couple sculptures, glass-tube rose vases, proposal ring boxes & EDC trays for him. Free shipping $80+.",
    coverProduct: "nobody-valentine-couple",
    products: valentineHeroOrder,
  };

  collections = collections.filter(c => c.id !== "valentines-gifts");
  collections.push(valentinesCollection);

  const appendToCollection = (collId, idsToAdd) => {
    const c = collections.find(x => x.id === collId);
    if (!c) return;
    // Remove hidden 47h lamp
    c.products = (c.products || []).filter(id => id !== "love-arrangement-rose-table-lamp");
    for (const pid of idsToAdd) {
      if (products.some(p => p.id === pid && p.launchReady !== false) && !c.products.includes(pid)) {
        c.products.push(pid);
      }
    }
  };

  appendToCollection("roses-hearts-gifts", [
    "nobody-valentine-couple",
    "nobody-bloom-bud-vase",
    "nobody-loves-embrace",
    "heart-instax-photo-gift-box",
    "sweet-rose-ring-box",
    "bloom-frame-magnetic-photo",
    "heart-bookend-bud-vase",
    "heart-shadow-box-lamp",
    "amoline-heart-tray-polaroid",
    "ripple-heart-gift-box",
    "ripple-heart-ring-box",
    "amare-heart-phone-stand",
    "sweetheart-desk-proposal-box",
  ]);
  const rosesColl = collections.find(x => x.id === "roses-hearts-gifts");
  if (rosesColl) {
    rosesColl.eyebrow = "CERAMIC-LOOK COUPLES, FOREVER ROSES & PHOTO KEEPSAKES";
    rosesColl.seoTitle = "Romantic Rose & Heart Gifts, Couple Sculptures, Ring Boxes & Photo Frames — Canada";
    rosesColl.seoDescription = "Shop romantic keepsakes crafted in Edmonton: magnetic couple sculptures, glass-tube rose vases, proposal rose ring boxes, and custom printed-photo heart boxes.";
  }

  appendToCollection("personalized-gifts", [
    "heart-instax-photo-gift-box",
    "sunae-woven-stash-table-lamp",
    "mailys-woven-table-lamp",
    "heart-shadow-box-lamp",
    "bloom-frame-magnetic-photo",
    "amoline-heart-tray-polaroid",
  ]);
  appendToCollection("photo-frames", [
    "heart-instax-photo-gift-box",
    "bloom-frame-magnetic-photo",
    "amoline-heart-tray-polaroid",
  ]);
  appendToCollection("home-decor", [
    "sunae-woven-stash-table-lamp",
    "mailys-woven-table-lamp",
    "nobody-valentine-couple",
    "nobody-bloom-bud-vase",
    "heart-bookend-bud-vase",
    "ripple-heart-gift-box",
    "tulip-bud-vial-case",
    "rose-bloom-vial-case",
  ]);
  appendToCollection("planters", [
    "nobody-bloom-bud-vase",
    "heart-bookend-bud-vase",
  ]);
  appendToCollection("gaming-desk", [
    "horizon-edc-charging-tray",
    "amare-heart-phone-stand",
  ]);
  appendToCollection("gifts-under-25", [
    "nobody-bloom-bud-vase",
    "nobody-valentine-couple",
    "nobody-loves-embrace",
    "heart-instax-photo-gift-box",
    "heart-bookend-bud-vase",
    "sweet-rose-ring-box",
    "bloom-frame-magnetic-photo",
    "ripple-heart-ring-box",
    "amare-heart-phone-stand",
    "tulip-bud-vial-case",
    "rose-bloom-vial-case",
  ]);

  return { products, collections };
}

const currentProducts = JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf8"));
const currentCollections = JSON.parse(fs.readFileSync(COLLECTIONS_PATH, "utf8"));
const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8"));

const updatedLive = applyCatalogUpdates(currentProducts, currentCollections);
// Also synchronize baseline so export-admin-catalog.mjs preserves 100% of Valentine 2027 items & CBS prices!
const baselineMergedProducts = [
  ...baseline.products.filter(bp => !updatedLive.products.some(up => up.id === bp.id)),
  ...updatedLive.products.filter(up => up.launchReady !== false),
];
const updatedBaseline = applyCatalogUpdates(baselineMergedProducts, baseline.collections);

fs.writeFileSync(PRODUCTS_PATH, JSON.stringify(updatedLive.products, null, 2) + "\n", "utf8");
fs.writeFileSync(COLLECTIONS_PATH, JSON.stringify(updatedLive.collections, null, 2) + "\n", "utf8");
fs.writeFileSync(BASELINE_PATH, JSON.stringify({
  ...baseline,
  products: updatedBaseline.products,
  collections: updatedBaseline.collections,
}, null, 2) + "\n", "utf8");

console.log(`✓ Synced Valentine 2027 catalog! Live products: ${updatedLive.products.length}, Collections: ${updatedLive.collections.length}, Baseline products: ${updatedBaseline.products.length}`);
const { buildAllOvertureGalleries } = await import("./generate-overture-color-galleries.mjs");
await buildAllOvertureGalleries();
