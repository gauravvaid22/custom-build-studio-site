import { CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import valentineFaqs from "../../commerce/valentine-faqs.json";
import type { CatalogProduct } from "../data/catalog";
import { reviewSummary } from "../data/business";
import { money, useCart } from "../components/Cart";
import { useFulfillment } from "../components/Fulfillment";
import { useShopifyCatalog } from "../components/ShopifyCatalog";
import { useLiveCatalog } from "../lib/catalogAvailability";
import { saveVisualizerHandoff } from "../lib/photoHandoff";
import Valentine3DViewer, {
  VALENTINE_STUDIO_SWATCHES,
  type StudioSwatch,
} from "../components/Valentine3DViewer";
import { ShopNav } from "./Shop";
import "../valentine.css";

interface StageShowcase {
  id: string;
  shortTitle: string;
  kicker: string;
  has3d: boolean;
  hotspots: { x: number; y: number; text: string }[];
}

const STAGE_SHOWCASES: StageShowcase[] = [
  {
    id: "nobody-valentine-couple",
    shortTitle: "Magnetic Snapping Couple",
    kicker: "01 · MAGNETIC STONEWARE COUPLE",
    has3d: true,
    hotspots: [
      { x: 50, y: 48, text: "Shared Crimson Rose heart held securely between both figures" },
      { x: 48, y: 74, text: "Concealed neodymium magnets under the knees snap together cleanly" },
      { x: 28, y: 34, text: "Tactile matte ceramic-feel bioplastic — zero painted ink to chip" },
    ],
  },
  {
    id: "heart-instax-photo-gift-box",
    shortTitle: "4-Photo Heart Gift Box",
    kicker: "02 · 4 PRINTED PHOTOS FITTED INCLUDED",
    has3d: true,
    hotspots: [
      { x: 52, y: 38, text: "All 4 of your uploaded photos are printed, trimmed & fitted in Edmonton!" },
      { x: 66, y: 68, text: "Heart lid lifts open to hide jewelry, chocolates, or handwritten notes" },
    ],
  },
  {
    id: "sweet-rose-ring-box",
    shortTitle: "Forever-Rose Ring Vault",
    kicker: "03 · SECRET PROPOSAL RING CHAMBER",
    has3d: true,
    hotspots: [
      { x: 50, y: 28, text: "Three sculpted forever-rose petals bloom open to unveil a concealed ring slot" },
      { x: 50, y: 72, text: "Botanical Sage 5-leaf pedestal stands upright as lasting floral decor" },
    ],
  },
  {
    id: "sunae-woven-stash-table-lamp",
    shortTitle: "SUNAE Secret-Stash Lamp",
    kicker: "04 · WOVEN LAMP + HIDDEN RING STASH",
    has3d: true,
    hotspots: [
      { x: 50, y: 34, text: "Woven diffuser shade + included warm 2700K E26 LED bulb & cord" },
      { x: 50, y: 80, text: "Concealed screw-in chamber inside the pedestal hides a ring or watch!" },
    ],
  },
  {
    id: "nobody-bloom-bud-vase",
    shortTitle: "Nobody Bloom Rose Vase",
    kicker: "05 · REAL WATERPROOF GLASS TUBE INCL.",
    has3d: true,
    hotspots: [
      { x: 56, y: 28, text: "Removable 20 × 150 mm clear glass water tube holds real fresh Valentine roses" },
      { x: 44, y: 66, text: "Warm Ivory, Warm Sand, or Blush Pink matte ceramic-feel sculpture" },
    ],
  },
  {
    id: "heart-bookend-bud-vase",
    shortTitle: "Heart Bookend & Vase",
    kicker: "06 · BOOKTOK SHELF + FRESH ROSE TUBE",
    has3d: true,
    hotspots: [
      { x: 62, y: 34, text: "Real 20 × 150 mm glass water tube keeps fresh stems 100% isolated from books" },
      { x: 45, y: 68, text: "Architectural fluted ribs brace romantasy hardcovers on any shelf" },
    ],
  },
];

type RecipientKey = "her" | "him" | "couple" | "booktok" | "galentine" | "pet";
type VibeKey = "any" | "photo" | "ceramic" | "proposal" | "lamp" | "desk";
type BudgetKey = "any" | "under25" | "sweetspot" | "hero";

interface GiftTagMeta {
  recipients: RecipientKey[];
  vibes: VibeKey[];
  badge: string;
  why: string;
  filterCat: "photo" | "him" | "proposal" | "ceramic" | "lamp" | "bookpet";
}

const GIFT_MATRIX: Record<string, GiftTagMeta> = {
  "heart-instax-photo-gift-box": {
    recipients: ["her", "couple", "galentine"],
    vibes: ["photo", "proposal"],
    badge: "4 Photos Fitted!",
    why: "4 printed couple memories + hidden jewelry/truffle box",
    filterCat: "photo",
  },
  "nobody-valentine-couple": {
    recipients: ["couple", "her", "him"],
    vibes: ["ceramic"],
    badge: "Magnetic Duo",
    why: "Snaps magnetically together around one Crimson heart",
    filterCat: "ceramic",
  },
  "nobody-bloom-bud-vase": {
    recipients: ["her", "couple", "galentine"],
    vibes: ["ceramic"],
    badge: "Glass Tube Incl.",
    why: "100% waterproof real glass tube for a fresh Valentine rose",
    filterCat: "ceramic",
  },
  "sweet-rose-ring-box": {
    recipients: ["her", "couple"],
    vibes: ["proposal"],
    badge: "Proposal Hero",
    why: "Sculpted forever rose blooms open to reveal your ring inside",
    filterCat: "proposal",
  },
  "sunae-woven-stash-table-lamp": {
    recipients: ["her", "couple"],
    vibes: ["lamp", "proposal"],
    badge: "Hidden Ring Base",
    why: "2700K woven bedside lamp with secret screw-in base stash",
    filterCat: "lamp",
  },
  "horizon-edc-charging-tray": {
    recipients: ["him"],
    vibes: ["desk"],
    badge: "#1 Gift for Him",
    why: "3-in-1 nightstand EDC valet & wireless dock + free monogram",
    filterCat: "him",
  },
  "bloom-frame-magnetic-photo": {
    recipients: ["couple", "her", "galentine", "pet"],
    vibes: ["photo"],
    badge: "Couple 2-Pack $21.99",
    why: "Printed photos + custom couple names + fridge magnets",
    filterCat: "photo",
  },
  "heart-bookend-bud-vase": {
    recipients: ["booktok", "her", "galentine"],
    vibes: ["ceramic"],
    badge: "BookTok Favourite",
    why: "Ribbed heart bookend + real waterproof glass rose tube",
    filterCat: "bookpet",
  },
  "lithophane-table-lamp": {
    recipients: ["couple", "her", "him", "pet"],
    vibes: ["lamp", "photo"],
    badge: "Custom 3D Photo",
    why: "Your favourite couple or pet photograph glows in 3D on wood",
    filterCat: "lamp",
  },
  "mailys-woven-table-lamp": {
    recipients: ["couple", "her"],
    vibes: ["lamp", "ceramic"],
    badge: "Heirloom Lamp",
    why: "Tall basket-weave architectural E26 lamp (cord & bulb incl.)",
    filterCat: "lamp",
  },
  "heart-shadow-box-lamp": {
    recipients: ["couple", "her"],
    vibes: ["lamp"],
    badge: "7-Layer Diorama",
    why: "Illuminated couple under moon & stars + optional initials",
    filterCat: "lamp",
  },
  "amoline-heart-tray-polaroid": {
    recipients: ["her", "galentine", "pet"],
    vibes: ["photo", "desk"],
    badge: "Photo Included",
    why: "Ribbed heart ring catch-all dish + printed Polaroid stand",
    filterCat: "photo",
  },
  "rose-garden-photo-holder": {
    recipients: ["her", "couple"],
    vibes: ["photo", "ceramic"],
    badge: "Photo + Glass Vase",
    why: "Printed couple photo beside a real glass rose bud tube",
    filterCat: "photo",
  },
  "love-letters-photo-holder": {
    recipients: ["couple", "her"],
    vibes: ["photo"],
    badge: "Heart-Cut Photo",
    why: "Sculpted rose LOVE lettering framing your heart-trimmed photo",
    filterCat: "photo",
  },
  "rosy-heart-wine-holder": {
    recipients: ["couple", "her", "him"],
    vibes: ["ceramic"],
    badge: "Date-Night Table",
    why: "Cradles any 750 mL bottle in Crimson Red or Warm Ivory",
    filterCat: "ceramic",
  },
  "sweetheart-desk-proposal-box": {
    recipients: ["her", "galentine", "couple"],
    vibes: ["proposal", "desk"],
    badge: "Pick-3 Box $33.99",
    why: "Curated Ring Vault + Heart Phone Stand + Rose LED + Frame",
    filterCat: "proposal",
  },
  "ripple-heart-gift-box": {
    recipients: ["her", "couple", "galentine"],
    vibes: ["proposal"],
    badge: "Truffle & Ring Box",
    why: "Fluted heart gift box crowned with a sculpted rose ribbon",
    filterCat: "proposal",
  },
  "ripple-heart-ring-box": {
    recipients: ["her", "couple", "him"],
    vibes: ["proposal"],
    badge: "Pocket Ring Vault",
    why: "Coat-pocket screw-click proposal & travel ring safe ($12.99)",
    filterCat: "proposal",
  },
  "nobody-loves-embrace": {
    recipients: ["her", "couple", "galentine"],
    vibes: ["ceramic"],
    badge: "Under $20",
    why: "Minimalist seated stoneware-feel figure hugging a red heart",
    filterCat: "ceramic",
  },
  "amare-heart-phone-stand": {
    recipients: ["her", "galentine", "him"],
    vibes: ["desk"],
    badge: "FaceTime Stand",
    why: "Weighted sculptural heart smartphone & e-reader desk dock",
    filterCat: "him",
  },
  "bloom-glow-tealight-holder": {
    recipients: ["couple", "her", "galentine"],
    vibes: ["lamp"],
    badge: "2-Pack $23.99",
    why: "Sculpted rose & heart candle holders with warm LEDs included",
    filterCat: "lamp",
  },
  "personalized-photo-holder-designs": {
    recipients: ["pet", "couple", "her", "galentine"],
    vibes: ["photo", "desk"],
    badge: "13 Designs + Photo",
    why: "Paw Hold, Cat Cam, Heart Envelope & floral desk stands w/ photo",
    filterCat: "photo",
  },
  "tulip-bud-vial-case": {
    recipients: ["her", "galentine"],
    vibes: ["desk"],
    badge: "Self-Care Pod",
    why: "Discreet 6-vial travel perfume, skincare & peptide flower case",
    filterCat: "bookpet",
  },
  "rose-bloom-vial-case": {
    recipients: ["her", "galentine"],
    vibes: ["desk"],
    badge: "Vanity Pod $17.99",
    why: "Sculpted rose 6-vial organizer + 2-in-1 cap opener tool",
    filterCat: "bookpet",
  },
  "book-shaped-bookend-planter": {
    recipients: ["booktok", "her", "galentine"],
    vibes: ["ceramic", "desk"],
    badge: "Spill-Proof Shelf",
    why: "Hardcover bookend planter with hidden spill-proof reservoir",
    filterCat: "bookpet",
  },
  "double-arc-wine-holder": {
    recipients: ["him", "couple"],
    vibes: ["ceramic", "desk"],
    badge: "Modern Bar Gift",
    why: "Architectural double-arch wine bottle & date-night cork stand",
    filterCat: "him",
  },
  "ps5-console-stand-designs": {
    recipients: ["him"],
    vibes: ["desk"],
    badge: "Gamer Boyfriend",
    why: "Precision-fitted sculptural stands for Original PS5 & PS5 Slim",
    filterCat: "him",
  },
  "lovebirds-secret": {
    recipients: ["couple", "him", "her"],
    vibes: ["proposal"],
    badge: "Hidden Key & Ring",
    why: "Two sculpted Lovebirds hiding a spare house key or ring",
    filterCat: "proposal",
  },
  "cute-sitting-cat-planter": {
    recipients: ["pet", "galentine", "her"],
    vibes: ["ceramic", "desk"],
    badge: "Pet-Parent Pick",
    why: "Blush Pink or Cream kawaii sitting cat desk succulent pot",
    filterCat: "bookpet",
  },
};

const FREE_SHIP_THRESHOLD_CENTS = 8000;

interface BundlePreset {
  id: string;
  title: string;
  blurb: string;
  skus: { productId: string; skuId: string }[];
}

const BUNDLE_PRESETS: BundlePreset[] = [
  {
    id: "date-night-table",
    title: "The $80+ Date-Night Centerpiece Trio",
    blurb: "Rosy Heart Wine Holder + Date-Night Set of 2 Rose LED Tealights + Ripple Heart Ring Vault — unlocks FREE Tracked Shipping!",
    skus: [
      { productId: "rosy-heart-wine-holder", skuId: "rosy-heart-wine-holder" },
      { productId: "bloom-glow-tealight-holder", skuId: "bloom-glow-tealight-holder-2pack" },
      { productId: "ripple-heart-ring-box", skuId: "ripple-heart-ring-box" },
    ],
  },
  {
    id: "proposal-night",
    title: "The Secret-Stash Lamp & Proposal Rose Set",
    blurb: "SUNAE Woven Table Lamp (w/ hidden base ring stash!) + Sweet Rose Proposal Ring Vault — unlocks FREE Tracked Shipping!",
    skus: [
      { productId: "sunae-woven-stash-table-lamp", skuId: "sunae-woven-stash-table-lamp" },
      { productId: "sweet-rose-ring-box", skuId: "sweet-rose-ring-box" },
    ],
  },
  {
    id: "ceramic-couple-gallery",
    title: "The Ceramic-Look Couple + Bookend Rose Set",
    blurb: "NObody Complete 3-Piece Collector Set (Couple + Embrace + Glass Rose Vase) + Ribbed Heart Bookend Vase + Ripple Ring Vault — FREE Shipping!",
    skus: [
      { productId: "nobody-valentine-couple", skuId: "nobody-valentine-collector-3pc" },
      { productId: "heart-bookend-bud-vase", skuId: "heart-bookend-bud-vase" },
      { productId: "ripple-heart-ring-box", skuId: "ripple-heart-ring-box" },
    ],
  },
];

const FRAME_VISUALIZER_STYLES = [
  {
    id: "heart-instax-photo-gift-box",
    label: "4-Photo Heart Box ($20.99)",
    mode: "grid4" as const,
    slots: 4,
    hasNameplate: false,
    badge: "4 Printed Photos Fitted + Hidden Vault",
  },
  {
    id: "bloom-frame-magnetic-photo",
    label: "Magnetic Rose Fridge Frame ($12.99 / 2-Pack $21.99)",
    mode: "fridge" as const,
    slots: 1,
    hasNameplate: true,
    badge: "Fridge Magnets + Raised 3D Nameplate",
  },
  {
    id: "rose-garden-photo-holder",
    label: "Rose Garden + Glass Bud Vase ($24.99 / $26.99)",
    mode: "rose-vase" as const,
    slots: 1,
    hasNameplate: false,
    badge: "Printed Photo + Real 20mm Glass Rose Tube",
  },
  {
    id: "love-letters-photo-holder",
    label: "LOVE Heart-Cut Frame ($24.99 / $40.99)",
    mode: "love-heart" as const,
    slots: 1,
    hasNameplate: false,
    badge: "Sculpted Rose LOVE + Heart-Cut Photo",
  },
];

const DEFAULT_SAMPLE_PHOTOS = [
  "/media/shop/_visualizer/sample-couple-1.webp",
  "/media/shop/_visualizer/sample-couple-2.webp",
  "/media/shop/_visualizer/sample-couple-3.webp",
  "/media/shop/_visualizer/sample-couple-4.webp",
];

const HEART_BOX_FINISHES = [
  { id: "black", label: "Overture Matte Black", lidTop: "#26282b", lidEdge: "#18191c", pillar: "#1f2124", base: "#17181b", innerAccent: "#9f1239" },
  { id: "ivory", label: "Overture Warm Ivory", lidTop: "#f4efe4", lidEdge: "#ded5c4", pillar: "#ebe4d6", base: "#e3dac9", innerAccent: "#9f1239" },
  { id: "crimson", label: "Overture Crimson Red", lidTop: "#b91c1c", lidEdge: "#881337", pillar: "#9f1239", base: "#7f102d", innerAccent: "#222426" },
  { id: "blush", label: "Overture Blush Pink", lidTop: "#f2c6ce", lidEdge: "#dfaab4", pillar: "#eab8c1", base: "#e0aab5", innerAccent: "#9f1239" },
] as const;

function requiresPhotoUpload(p: CatalogProduct): boolean {
  return Boolean(("personalization" in p && p.personalization) || p.id === "lithophane-table-lamp");
}

function defaultAddableSku(p: CatalogProduct): string {
  if (p.id === "bloom-glow-tealight-holder") return "bloom-glow-tealight-holder-2pack";
  if (p.id === "sweetheart-desk-proposal-box") return "sweetheart-box-pick-3";
  if ("variants" in p && p.variants && p.variants.length > 0) {
    return p.variants[0].id;
  }
  return p.id;
}

function RoseClusterSvg({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 88 88" aria-hidden="true">
      {/* Main sculpted crimson rose (matches real 3-rose cluster STL with zero green leaves) */}
      <circle cx="44" cy="44" r="23" fill="#881337" />
      <path d="M44 23 C 58 23, 65 34, 62 47 C 59 59, 46 65, 34 61 C 23 57, 20 43, 27 32 C 33 24, 42 25, 48 31" fill="#be123c" />
      <path d="M44 29 C 54 30, 58 39, 54 48 C 50 56, 39 58, 33 52 C 27 46, 29 35, 38 32" fill="#e11d48" />
      <path d="M43 36 C 49 36, 51 42, 47 47 C 43 51, 37 49, 37 43 C 37 39, 41 37, 45 39" fill="#9f1239" stroke="#fda4af" strokeWidth="1.2" />
      {/* Secondary rosebud */}
      <circle cx="22" cy="24" r="12" fill="#9f1239" />
      <path d="M22 14 C 30 14, 33 22, 29 29 C 24 34, 16 33, 13 25 C 12 19, 18 15, 23 19" fill="#e11d48" />
      {/* Third rosebud */}
      <circle cx="66" cy="54" r="11" fill="#9f1239" />
      <path d="M66 45 C 73 46, 75 53, 71 58 C 66 62, 59 59, 59 52" fill="#e11d48" />
    </svg>
  );
}

export default function ValentineSpecial() {
  const navigate = useNavigate();
  const { products, collections } = useLiveCatalog();
  const { priceFor, nameFor } = useShopifyCatalog();
  const { add } = useCart();
  const { mode, choose: chooseFulfillment } = useFulfillment();

  // Hero 3D/Hotspot Stage state
  const [stageId, setStageId] = useState(STAGE_SHOWCASES[0].id);
  const [stageMode, setStageMode] = useState<"3d" | "photo" | "video">("3d");
  const [activeSwatch, setActiveSwatch] = useState<StudioSwatch | null>(VALENTINE_STUDIO_SWATCHES[0]);
  const [openHotspot, setOpenHotspot] = useState<number>(0);

  // Gift Matcher state
  const [recipient, setRecipient] = useState<RecipientKey>("her");
  const [vibe, setVibe] = useState<VibeKey>("any");
  const [budget, setBudget] = useState<BudgetKey>("any");

  // 4-Stage Live Photo Visualizer state (supports 1–4 independent user photos + live nameplate!)
  const [frameStyleId, setFrameStyleId] = useState(FRAME_VISUALIZER_STYLES[0].id);
  const [vizFiles, setVizFiles] = useState<(File | null)[]>([null, null, null, null]);
  const [vizUrls, setVizUrls] = useState<string[]>(["", "", "", ""]);
  const [captionText, setCaptionText] = useState("ALEX & MAYA · 02.14.27");
  const [heartBoxFinishId, setHeartBoxFinishId] = useState<(typeof HEART_BOX_FINISHES)[number]["id"]>("black");
  const [heartBoxBackView, setHeartBoxBackView] = useState(false);
  const slotInputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  // 2700K Dark Lamp Theatre dimmer (0-100)
  const [lampGlow, setLampGlow] = useState(88);

  // Catalog filter & Smart Collapsible $80 Bundle Dock (starts collapsed so ZERO elements are ever covered!)
  const [catalogTab, setCatalogTab] = useState<string>("all");
  const [bundleItems, setBundleItems] = useState<{ productId: string; skuId: string }[]>([
    { productId: "nobody-valentine-couple", skuId: "nobody-valentine-couple-pair" },
    { productId: "sweet-rose-ring-box", skuId: "sweet-rose-ring-box" },
  ]);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [dockPulse, setDockPulse] = useState(false);
  const [bundleToast, setBundleToast] = useState("");

  useEffect(() => {
    const urls = vizFiles.map(f => (f ? URL.createObjectURL(f) : ""));
    setVizUrls(urls);
    return () => {
      urls.forEach(u => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [vizFiles]);

  const byId = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);
  const valentineCollection = useMemo(
    () => collections.find(c => c.id === "valentines-gifts") || collections.find(c => c.id === "roses-hearts-gifts"),
    [collections],
  );

  const allValentineProducts = useMemo(() => {
    const ids = valentineCollection?.products || Object.keys(GIFT_MATRIX);
    const list = ids
      .map(id => byId.get(id))
      .filter((p): p is CatalogProduct => Boolean(p && p.launchReady !== false && !p.purchaseOnly && !("variantOf" in p)));
    const ps5 = byId.get("ps5-console-stand-designs");
    if (ps5 && !list.some(x => x.id === ps5.id)) list.push(ps5);
    return list;
  }, [valentineCollection, byId]);

  const getLowestPrice = (p: CatalogProduct) => {
    if ("variants" in p && p.variants && p.variants.length > 0) {
      return Math.min(...p.variants.map(v => priceFor(v.id, v.priceCents)));
    }
    return priceFor(p.id, p.priceCents);
  };

  const getSkuPrice = (productId: string, skuId: string) => {
    const p = byId.get(productId);
    if (!p) return 0;
    const v = "variants" in p && p.variants ? p.variants.find(x => x.id === skuId) : undefined;
    return priceFor(skuId, v ? v.priceCents : p.priceCents);
  };

  const activeShowcase = STAGE_SHOWCASES.find(s => s.id === stageId) || STAGE_SHOWCASES[0];
  const stageProduct = byId.get(activeShowcase.id) || allValentineProducts[0];

  useEffect(() => {
    if (stageMode === "video" && !stageProduct?.video) {
      setStageMode("3d");
    }
  }, [stageId, stageMode, stageProduct]);

  const cutoffNote = useMemo(() => {
    const cutoff = Date.UTC(2027, 1, 5, 23, 59, 0);
    const now = Date.now();
    const days = Math.ceil((cutoff - now) / (1000 * 60 * 60 * 24));
    if (days > 0 && days <= 60) {
      return `${days} days left for Feb 14 Canada-wide tracked shipping (Free South Edmonton pickup open through Feb 13!)`;
    }
    return "Order early for Valentine's Day — $8.99 flat Canadian shipping (FREE $80+) or Free 24–48h South Edmonton pickup!";
  }, []);

  // 30-Second Gift Matcher scoring with transparent Exact Match vs Closest Recipient Pick tiers
  const { matchedProducts, hasRelaxedMatch } = useMemo(() => {
    const scored = allValentineProducts.map((p, catalogIdx) => {
      const meta = GIFT_MATRIX[p.id];
      const cents = getLowestPrice(p);

      const matchesRecipientPrimary = meta?.recipients[0] === recipient;
      const matchesRecipientAny = Boolean(meta?.recipients.includes(recipient));
      const matchesVibe = vibe === "any" || Boolean(meta?.vibes.includes(vibe));
      const matchesBudget =
        budget === "any" ? true :
        budget === "under25" ? cents <= 2500 :
        budget === "sweetspot" ? cents > 2000 && cents <= 4999 :
        cents >= 4800;

      // Anchor recipient heavily so Pet Parent / BookTok / Him always lead even on narrow vibe+budget combos!
      let score = 0;
      if (matchesRecipientPrimary) score += 115;
      else if (matchesRecipientAny) score += 88;

      if (vibe === "any") score += 18;
      else if (meta?.vibes[0] === vibe) score += 52;
      else if (matchesVibe) score += 40;

      if (matchesBudget) score += 36;
      else score -= 24;

      const exactThreeWay = matchesRecipientAny && matchesVibe && matchesBudget;

      return {
        product: p,
        meta,
        score,
        cents,
        catalogIdx,
        exactThreeWay,
        matchesRecipientAny,
      };
    });

    const top4 = scored
      .sort((a, b) => b.score - a.score || a.catalogIdx - b.catalogIdx)
      .slice(0, 4);
    const relaxed = top4.some(item => !item.exactThreeWay);
    return { matchedProducts: top4, hasRelaxedMatch: relaxed };
  }, [allValentineProducts, recipient, vibe, budget, priceFor]);

  const filteredCatalog = useMemo(() => {
    return allValentineProducts.filter(p => {
      if (catalogTab === "all") return true;
      if (catalogTab === "under25") return getLowestPrice(p) <= 2500;
      const cat = GIFT_MATRIX[p.id]?.filterCat;
      if (catalogTab === "photo") return cat === "photo" || requiresPhotoUpload(p);
      return cat === catalogTab;
    });
  }, [allValentineProducts, catalogTab, priceFor]);

  const bundleSubtotalCents = useMemo(
    () => bundleItems.reduce((sum, item) => sum + getSkuPrice(item.productId, item.skuId), 0),
    [bundleItems, priceFor, byId],
  );
  const remainingForFreeShip = Math.max(0, FREE_SHIP_THRESHOLD_CENTS - bundleSubtotalCents);
  const freeShipPct = Math.min(100, Math.round((bundleSubtotalCents / FREE_SHIP_THRESHOLD_CENTS) * 100));

  function triggerDockPulse(msg: string) {
    setBundleToast(msg);
    setDockPulse(true);
    window.setTimeout(() => setDockPulse(false), 1100);
  }

  function addToBundleTray(product: CatalogProduct) {
    if (requiresPhotoUpload(product)) {
      navigate(`/shop/${product.id}/`);
      return;
    }
    const skuId = defaultAddableSku(product);
    setBundleItems(prev => [...prev, { productId: product.id, skuId }]);
    triggerDockPulse(`Added ${product.name.split(" — ")[0]}`);
  }

  function removeBundleIndex(idx: number) {
    setBundleItems(prev => prev.filter((_, i) => i !== idx));
  }

  function applyPreset(preset: BundlePreset) {
    const valid = preset.skus.filter(s => byId.has(s.productId));
    setBundleItems(valid);
    setDockExpanded(true);
    triggerDockPulse(`Loaded "${preset.title}" — FREE Shipping Unlocked!`);
  }

  function commitBundleToCart() {
    if (!bundleItems.length) return;
    const counts = new Map<string, number>();
    for (const item of bundleItems) {
      counts.set(item.skuId, (counts.get(item.skuId) || 0) + 1);
    }
    for (const [skuId, qty] of counts.entries()) {
      add(skuId, qty);
    }
    navigate("/shop/cart");
  }

  function onVisualizerSlotPick(slotIndex: number, fileList?: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const picked = Array.from(fileList).slice(0, 4 - slotIndex);
    setVizFiles(prev => {
      const next = [...prev];
      picked.forEach((f, offset) => {
        if (slotIndex + offset < 4) next[slotIndex + offset] = f;
      });
      return next;
    });
  }

  const activeFrameStyle = FRAME_VISUALIZER_STYLES.find(f => f.id === frameStyleId) || FRAME_VISUALIZER_STYLES[0];
  const hasAnyCustomPhoto = vizUrls.some(Boolean);
  const primaryPhotoSrc = vizUrls[0] || DEFAULT_SAMPLE_PHOTOS[0];
  const slotPhotoSrc = (idx: number) => vizUrls[idx] || vizUrls[0] || DEFAULT_SAMPLE_PHOTOS[idx % DEFAULT_SAMPLE_PHOTOS.length];

  async function continueFromVisualizerToPdp() {
    const chosenFiles = vizFiles.filter((f): f is File => Boolean(f));
    if (chosenFiles.length > 0 || captionText.trim()) {
      await saveVisualizerHandoff({
        targetProductId: activeFrameStyle.id,
        files: activeFrameStyle.slots === 4 ? chosenFiles.slice(0, 4) : chosenFiles.slice(0, 1),
        captionText: activeFrameStyle.hasNameplate ? captionText : "",
      });
      navigate(`/shop/${activeFrameStyle.id}/?from=visualizer`);
      return;
    }
    navigate(`/shop/${activeFrameStyle.id}/`);
  }

  const lampIds = [
    "sunae-woven-stash-table-lamp",
    "mailys-woven-table-lamp",
    "lithophane-table-lamp",
    "heart-shadow-box-lamp",
  ];
  const lampProducts = lampIds.map(id => byId.get(id)).filter((p): p is CatalogProduct => Boolean(p));
  const glowRatio = lampGlow / 100;
  const lampMoodLabel =
    lampGlow < 35
      ? "🌅 Soft Dusk · Gentle Ambient Fill"
      : lampGlow < 75
        ? "🕯 Evening Warmth · 2700K Warm White"
        : "✨ Midnight Candlelight · Full 2700K Golden Bloom";

  return (
    <div className="val-root">
      {/* SMART SHIPPING CUTOFF & SOUTH EDMONTON PICKUP BAR */}
      <div className="val-cutoff-bar" role="region" aria-label="Valentine delivery and Edmonton pickup options">
        <div className="container val-cutoff-inner">
          <div className="val-cutoff-msg">
            <span className="val-cutoff-pill">💕 Valentine 2027</span>
            <span>{cutoffNote}</span>
          </div>
          <div className="val-mode-toggle" role="group" aria-label="Choose shipping or local Edmonton pickup">
            <button
              type="button"
              className={mode !== "pickup" ? "is-active" : ""}
              onClick={() => chooseFulfillment("delivered")}
            >
              🚚 Canada Shipping ($8.99 · FREE $80+)
            </button>
            <button
              type="button"
              className={mode === "pickup" ? "is-active" : ""}
              onClick={() => chooseFulfillment("pickup")}
            >
              📍 Free South Edmonton Pickup (+10% Bonus)
            </button>
          </div>
        </div>
      </div>

      <ShopNav showFulfillment={false} />

      {/* 1. SPLIT EDITORIAL HERO + REAL WEBGL2 3D / HOTSPOT STAGE */}
      <section className="val-hero">
        <div className="container val-hero-grid">
          <div>
            <div className="val-badge-row">
              <span className="val-pill-badge is-crimson">✦ Valentine&apos;s Day 2027 Edition</span>
              <span className="val-pill-badge">Crafted in Edmonton, AB</span>
              <Link className="val-pill-badge" to="/reviews">
                ★★★★★ {reviewSummary.rating} ({reviewSummary.totalCount} Verified Reviews)
              </Link>
            </div>

            <h1 className="val-hero-title">
              Crafted to be <em>kept</em>,<br />
              not forgotten by February 15.
            </h1>

            <p className="val-hero-lead">
              Magnetic ceramic-feel couple sculptures, 4-photo heart keepsake boxes with your printed photos already fitted, waterproof glass-tube rose vases, woven lamps concealing secret ring stashes, and sleek EDC docks for him.
            </p>

            <div className="val-stage-picker-label">Select a Studio Piece to Spin in 3D or Inspect Hotspots:</div>
            <div className="val-hero-tabs" role="tablist" aria-label="Interactive Valentine hero showcase">
              {STAGE_SHOWCASES.map(item => {
                const p = byId.get(item.id);
                if (!p) return null;
                const active = item.id === stageId;
                const lowest = getLowestPrice(p);
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`val-hero-tab${active ? " is-active" : ""}`}
                    onClick={() => {
                      setStageId(item.id);
                      setOpenHotspot(0);
                    }}
                  >
                    <img src={p.images[0]?.thumb || p.images[0]?.src} alt="" width="42" height="42" />
                    <div>
                      <strong>{item.shortTitle}</strong>
                      <small>From {money(lowest)} CAD</small>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="val-cta-row">
              <a className="val-btn-primary" href="#gift-matcher">
                ✦ Take 30-Sec Gift Matcher
              </a>
              <a className="val-btn-secondary" href="#bundle-builder">
                Build $80 Free-Ship Gift Box ↓
              </a>
            </div>

            <div className="val-trust-micro">
              <span><strong>✓ Printed Photos Fitted</strong> in Edmonton</span>
              <span><strong>✓ Zero US Tariffs:</strong> 100% Made in Canada</span>
              <span><strong>✓ 6 Timeless Matte Shades</strong></span>
            </div>
          </div>

          {/* RIGHT INTERACTIVE STAGE */}
          {stageProduct && (
            <div className="val-stage-card">
              <div className="val-stage-top">
                <div>
                  <div className="val-stage-kicker">{activeShowcase.kicker}</div>
                  <h2>{nameFor(stageProduct.id, stageProduct.name).split(" — ")[0]}</h2>
                </div>
                <div className="val-stage-modes" role="tablist" aria-label="Switch 3D, photo hotspots, or video">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={stageMode === "3d"}
                    className={stageMode === "3d" ? "is-active" : ""}
                    onClick={() => setStageMode("3d")}
                  >
                    🧊 3D CAD
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={stageMode === "photo"}
                    className={stageMode === "photo" ? "is-active" : ""}
                    onClick={() => setStageMode("photo")}
                  >
                    ✦ Hotspots
                  </button>
                  {stageProduct.video && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stageMode === "video"}
                      className={stageMode === "video" ? "is-active" : ""}
                      onClick={() => setStageMode("video")}
                    >
                      ▶ Video
                    </button>
                  )}
                </div>
              </div>

              <div className="val-stage-viewport">
                {stageMode === "3d" ? (
                  <Valentine3DViewer
                    modelId={stageProduct.id}
                    productName={stageProduct.name}
                    poster={stageProduct.images[0]?.src}
                    activeSwatch={activeSwatch}
                    onSwatchSelect={setActiveSwatch}
                  />
                ) : stageMode === "video" && stageProduct.video ? (
                  <div className="val-stage-photo-box">
                    <video
                      key={stageProduct.video}
                      src={stageProduct.video}
                      poster={stageProduct.images[0]?.src}
                      autoPlay
                      loop
                      muted
                      playsInline
                      controls
                    />
                  </div>
                ) : (
                  <div className="val-stage-photo-box">
                    <img
                      src={stageProduct.images[0]?.src}
                      alt={stageProduct.images[0]?.alt || stageProduct.name}
                      width="900"
                      height="900"
                    />
                    {activeShowcase.hotspots.map((hs, idx) => (
                      <div
                        key={hs.text}
                        className="val-hotspot"
                        style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                      >
                        <button
                          type="button"
                          className={`val-hotspot-pin${openHotspot === idx ? " is-open" : ""}`}
                          aria-label={`Detail ${idx + 1}: ${hs.text}`}
                          onClick={() => setOpenHotspot(openHotspot === idx ? -1 : idx)}
                        >
                          ✦
                        </button>
                        {openHotspot === idx && <div className="val-hotspot-tip">{hs.text}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="val-stage-bottom">
                <div className="val-stage-price">
                  <strong>
                    {"variants" in stageProduct && stageProduct.variants?.length ? "From " : ""}
                    {money(getLowestPrice(stageProduct))} CAD
                  </strong>
                  <span>
                    {requiresPhotoUpload(stageProduct)
                      ? "Printed photo(s) included & fitted"
                      : "Crafted to order in 1–3 business days"}
                  </span>
                </div>
                <div className="val-stage-actions">
                  {!requiresPhotoUpload(stageProduct) && (
                    <button
                      type="button"
                      className="val-btn-secondary"
                      onClick={() => addToBundleTray(stageProduct)}
                    >
                      + Gift Box
                    </button>
                  )}
                  <Link className="val-btn-primary" to={`/shop/${stageProduct.id}/`}>
                    {requiresPhotoUpload(stageProduct) ? "Upload Photo & Order ↗" : "Open Listing ↗"}
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. DRIBBBLE ASYMMETRIC EDITORIAL BENTO STORYTELLING */}
      <section className="val-section" aria-label="Signature Valentine collections">
        <div className="container">
          <div className="val-sec-head">
            <div>
              <div className="val-eyebrow">FIVE STUDIO SIGNATURES · ZERO DISPOSABLE NOVELTIES</div>
              <h2>Why Custom Build Studio gifts stay out all year.</h2>
            </div>
          </div>

          <div className="val-bento-grid">
            <Link className="val-bento-tile is-tall" to="/shop/heart-instax-photo-gift-box/">
              <div>
                <span className="val-bento-tag">01 · PRINTED PHOTOS INCLUDED</span>
                <h3>Never hand someone an empty frame on Valentine&apos;s morning.</h3>
                <p>
                  Upload your photos at checkout — we print, precision-trim, and fit all 4 couple memories into our Heart Keepsake Box ($20.99), Rose Garden Vase ($19.99), or Magnetic Fridge Duo ($21.99) before it leaves our Edmonton studio.
                </p>
              </div>
              <img
                className="val-bento-img"
                src="/media/shop/heart-instax-photo-gift-box/1-1200.webp"
                alt="Heart 4-Photo Keepsake Gift Box with 4 printed couple photographs fitted into the lid"
                loading="lazy"
              />
              <span className="val-bento-cta">Personalize the 4-Photo Heart Box — $20.99 CAD ↗</span>
            </Link>

            <Link className="val-bento-tile" to="/shop/nobody-bloom-bud-vase/">
              <img
                className="val-bento-img"
                src="/media/shop/nobody-bloom-bud-vase/1-1200.webp"
                alt="Nobody - Bloom ceramic-look sculpture holding a real waterproof glass bud vase tube"
                loading="lazy"
              />
              <div>
                <span className="val-bento-tag">02 · REAL WATERPROOF GLASS TUBES</span>
                <h3>Made for real watered Valentine roses.</h3>
                <p>Removable 20 × 150 mm clear glass water tubes inside Nobody - Bloom ($18.99) &amp; Heart Bookend ($21.99).</p>
              </div>
              <span className="val-bento-cta">Explore Glass-Tube Rose Vases ↗</span>
            </Link>

            <Link className="val-bento-tile is-dark" to="/shop/horizon-edc-charging-tray/">
              <img
                className="val-bento-img"
                src="/media/shop/horizon-edc-charging-tray/1-1200.webp"
                alt="Horizon Modular 3-in-1 Men's EDC Valet Tray and Wireless Charging Nightstand Dock"
                loading="lazy"
              />
              <div>
                <span className="val-bento-tag">03 · GIFTS FOR HIM (FREE MONOGRAM)</span>
                <h3>The nightstand upgrade he&apos;ll use 365 days a year.</h3>
                <p>Horizon 3-in-1 Wireless &amp; Men&apos;s EDC Valet Tray ($37.99) with his initials printed flush into the sliding lid.</p>
              </div>
              <span className="val-bento-cta">Customize His Horizon EDC Dock ↗</span>
            </Link>

            <Link className="val-bento-tile" to="/shop/sweet-rose-ring-box/">
              <img
                className="val-bento-img val-bento-img-compact"
                src="/media/shop/sweet-rose-ring-box/1-1200.webp"
                alt="Sweet Rose Proposal Ring Box blooming open to reveal an engagement ring"
                loading="lazy"
              />
              <div>
                <span className="val-bento-tag">04 · PROPOSALS &amp; HIDDEN STASHES</span>
                <h3>Hide the ring inside a forever rose — or a bedside lamp.</h3>
                <p>Sweet Rose Ring Vault ($20.99), Lunfardo Pocket Ring Box ($12.99), and SUNAE Secret-Stash Lamp ($59.99).</p>
              </div>
              <span className="val-bento-cta">Shop Proposal &amp; Jewelry Vaults ↗</span>
            </Link>

            <Link className="val-bento-tile" to="/shop/heart-bookend-bud-vase/">
              <img
                className="val-bento-img val-bento-img-compact"
                src="/media/shop/heart-bookend-bud-vase/1-1200.webp"
                alt="Ribbed Heart Bookend & Glass Bud Vase bracing hardcover novels with a fresh red rose"
                loading="lazy"
              />
              <div>
                <span className="val-bento-tag">05 · BOOKTOK &amp; GALENTINE&apos;S</span>
                <h3>Romantasy shelves, vanity ring trays &amp; floral travel pods.</h3>
                <p>Ribbed Heart Bookend Vase ($21.99), Amoline Polaroid Ring Tray ($30.99) &amp; Tulip Vial Pods ($20.99).</p>
              </div>
              <span className="val-bento-cta">Explore BookTok &amp; Galentine Picks ↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 3. 30-SECOND INTERACTIVE GIFT MATCHER CONCIERGE */}
      <section className="val-section" id="gift-matcher" aria-labelledby="val-matcher-heading">
        <div className="container">
          <div className="val-matcher-card">
            <div className="val-sec-head">
              <div>
                <div className="val-eyebrow">INTERACTIVE VALENTINE CONCIERGE</div>
                <h2 id="val-matcher-heading">Find their top 4 studio matches in 15 seconds.</h2>
                <p>Tap a recipient, vibe, and budget — every recommendation updates live.</p>
              </div>
            </div>

            <div className="val-matcher-layout">
              <div>
                <div className="val-step-group">
                  <span className="val-step-label">Step 1 · Who are you spoiling?</span>
                  <div className="val-pill-grid">
                    {([
                      ["her", "💕 Her / Wife / Girlfriend"],
                      ["him", "🖤 Him / Boyfriend / Husband"],
                      ["couple", "🥂 Couple / Anniversary"],
                      ["booktok", "📚 BookTok / Reader"],
                      ["galentine", "🌸 Galentine / Bestie"],
                      ["pet", "🐾 Pet Parent"],
                    ] as const).map(([key, lbl]) => (
                      <button
                        key={key}
                        type="button"
                        className={`val-choice-pill${recipient === key ? " is-active" : ""}`}
                        onClick={() => setRecipient(key)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="val-step-group">
                  <span className="val-step-label">Step 2 · Pick their signature vibe</span>
                  <div className="val-pill-grid">
                    {([
                      ["any", "✦ Best Overall"],
                      ["photo", "📸 Printed Photo Included"],
                      ["ceramic", "🏺 Ceramic-Look & Fresh Rose"],
                      ["proposal", "💍 Proposal / Secret Box"],
                      ["lamp", "🕯 Warm Ambient Lamp"],
                      ["desk", "⚡ Clean Desk & EDC"],
                    ] as const).map(([key, lbl]) => (
                      <button
                        key={key}
                        type="button"
                        className={`val-choice-pill${vibe === key ? " is-active" : ""}`}
                        onClick={() => setVibe(key)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="val-step-group">
                  <span className="val-step-label">Step 3 · Target budget (CAD)</span>
                  <div className="val-pill-grid">
                    {([
                      ["any", "All Budgets"],
                      ["under25", "Under $25"],
                      ["sweetspot", "$21 – $49 Sweet Spot"],
                      ["hero", "$50+ Showstopper"],
                    ] as const).map(([key, lbl]) => (
                      <button
                        key={key}
                        type="button"
                        className={`val-choice-pill${budget === key ? " is-active" : ""}`}
                        onClick={() => setBudget(key)}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                {hasRelaxedMatch && (vibe !== "any" || budget !== "any") && (
                  <p className="val-matcher-note" role="status">
                    Showing exact matches first, followed by our highest-rated recipient picks across adjacent price/style tiers.
                  </p>
                )}
                <div className="val-matches-grid" aria-live="polite">
                  {matchedProducts.map(({ product, meta, cents, exactThreeWay }) => (
                    <article key={product.id} className="val-match-item">
                      <Link className="val-match-media" to={`/shop/${product.id}/`}>
                        <img src={product.images[0]?.thumb || product.images[0]?.src} alt={product.images[0]?.alt || product.name} loading="lazy" />
                        <span className="val-match-price-tag">{money(cents)}</span>
                        <span className={`val-match-tier${exactThreeWay ? " is-exact" : ""}`}>
                          {exactThreeWay ? "✦ Exact Match" : "★ Top Recipient Pick"}
                        </span>
                        {meta?.badge && <span className="val-match-why">{meta.badge}</span>}
                      </Link>
                      <div className="val-match-body">
                        <div>
                          <h4>{nameFor(product.id, product.name).split(" — ")[0]}</h4>
                        </div>
                        <div className="val-match-btns">
                          {!requiresPhotoUpload(product) && (
                            <button
                              type="button"
                              className="val-mini-btn"
                              onClick={() => addToBundleTray(product)}
                            >
                              + Gift Box
                            </button>
                          )}
                          <Link className="val-mini-btn is-primary" to={`/shop/${product.id}/`}>
                            {requiresPhotoUpload(product) ? "Add Photo ↗" : "Details ↗"}
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 4-STAGE PHOTOREALISTIC SVG/COMPOSITE PHOTO VISUALIZER + SEAMLESS PDP HANDOFF */}
      <section className="val-section" id="photo-visualizer" aria-labelledby="val-photo-studio-heading">
        <div className="container">
          <div className="val-photo-studio">
            <div>
              <div className="val-eyebrow">LIVE IN-BROWSER PHOTO STUDIO · 1-CLICK CHECKOUT HANDOFF</div>
              <h2 id="val-photo-studio-heading">Preview your own photo inside our frames — then carry it straight to checkout.</h2>
              <p style={{ color: "var(--val-muted)", marginTop: "8px", lineHeight: 1.55 }}>
                Drop {activeFrameStyle.slots === 4 ? "1 to 4 couple or pet photos" : "any photo from your phone or computer"} below to preview how it looks fitted inside each sculpted studio design. When you click the order button below, any previewed photo{activeFrameStyle.hasNameplate ? " and custom nameplate text carry" : " carries"} straight into the checkout form!
              </p>

              <div className="val-pill-grid" style={{ margin: "14px 0" }} role="tablist" aria-label="Choose personalized frame style to preview">
                {FRAME_VISUALIZER_STYLES.map(st => (
                  <button
                    key={st.id}
                    type="button"
                    role="tab"
                    aria-selected={frameStyleId === st.id}
                    className={`val-choice-pill${frameStyleId === st.id ? " is-active" : ""}`}
                    onClick={() => setFrameStyleId(st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <label className="val-upload-drop">
                <div>
                  <strong>
                    📷 {activeFrameStyle.slots === 4 ? "Select 1–4 Couple Photos to Test Live" : "Tap to Test Your Own Couple or Pet Photo"}
                  </strong>
                  <small>
                    {hasAnyCustomPhoto
                      ? `${vizFiles.filter(Boolean).length} custom photo(s) active — ready to carry into checkout!`
                      : "100% private in-browser preview · JPG, PNG, WebP"}
                  </small>
                </div>
                <span className="val-pill-badge is-crimson">
                  {hasAnyCustomPhoto ? "Swap Photo(s)" : "Choose Photo"}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple={activeFrameStyle.slots === 4}
                  onChange={e => onVisualizerSlotPick(0, e.target.files)}
                />
              </label>

              {activeFrameStyle.slots === 4 && (
                <div className="val-slot-strip" aria-label="Upload individual photos for each of the 4 heart box windows">
                  {[0, 1, 2, 3].map(slotIdx => (
                    <button
                      key={slotIdx}
                      type="button"
                      className={`val-slot-btn${vizFiles[slotIdx] ? " is-filled" : ""}`}
                      onClick={() => slotInputRefs[slotIdx].current?.click()}
                    >
                      <img src={slotPhotoSrc(slotIdx)} alt="" width="26" height="26" />
                      <span>Slot {slotIdx + 1}{vizFiles[slotIdx] ? " ✓" : ""}</span>
                      <input
                        ref={slotInputRefs[slotIdx]}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        onChange={e => onVisualizerSlotPick(slotIdx, e.target.files)}
                      />
                    </button>
                  ))}
                </div>
              )}

              {activeFrameStyle.hasNameplate && (
                <label className="val-caption-field">
                  <span>Raised 3D Couple Nameplate Text (Included Free):</span>
                  <input
                    type="text"
                    className="val-caption-input"
                    maxLength={22}
                    value={captionText}
                    onChange={e => setCaptionText(e.target.value)}
                    placeholder="Type custom names or date (e.g. ALEX & MAYA · 2027)"
                  />
                </label>
              )}

              <button
                type="button"
                className="val-btn-primary"
                onClick={() => void continueFromVisualizerToPdp()}
              >
                {hasAnyCustomPhoto
                  ? "Continue With Your Previewed Photo & Text →"
                  : "Order This Frame With Printed Photo Included ↗"}
              </button>
            </div>

            {/* 4 DISTINCT BESPOKE VISUALIZER STAGES */}
            <div className={`val-frame-preview-stage is-mode-${activeFrameStyle.mode}`} aria-label="Live photo frame preview">
              <span className="val-stage-floating-badge">{activeFrameStyle.badge}</span>

              {activeFrameStyle.mode === "grid4" && (() => {
                const boxFinish = HEART_BOX_FINISHES.find(f => f.id === heartBoxFinishId) || HEART_BOX_FINISHES[0];
                const leftIdx = heartBoxBackView ? 2 : 0;
                const rightIdx = heartBoxBackView ? 3 : 1;
                return (
                  <div className="val-viz-lantern-wrap">
                    <div className="val-viz-lantern-toolbar">
                      <div className="val-viz-finish-dots" role="group" aria-label="Preview Overture Matte box finish">
                        <span>Box Shade:</span>
                        {HEART_BOX_FINISHES.map(fin => (
                          <button
                            key={fin.id}
                            type="button"
                            title={fin.label}
                            aria-label={fin.label}
                            aria-pressed={heartBoxFinishId === fin.id}
                            className={`val-viz-finish-dot${heartBoxFinishId === fin.id ? " is-active" : ""}`}
                            style={{ backgroundColor: fin.lidTop }}
                            onClick={() => setHeartBoxFinishId(fin.id)}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        className="val-viz-spin-btn"
                        onClick={() => setHeartBoxBackView(v => !v)}
                      >
                        ⟳ {heartBoxBackView ? "Viewing Curved Lobes (#3 & #4)" : "Viewing Front V-Walls (#1 & #2)"}
                      </button>
                    </div>

                    {/* True 3D-Perspective Heart Keepsake Box: Smooth Solid Heart Lid on Top + Vertical Side-Wall Instax Mini Windows */}
                    <div
                      className={`val-viz-lantern-3d${heartBoxBackView ? " is-back-lobes" : ""}`}
                      style={{
                        "--hb-lid-top": boxFinish.lidTop,
                        "--hb-lid-edge": boxFinish.lidEdge,
                        "--hb-pillar": boxFinish.pillar,
                        "--hb-base": boxFinish.base,
                        "--hb-accent": boxFinish.innerAccent,
                      } as CSSProperties}
                    >
                      {/* Isometric Smooth Solid Heart Lid crowning the vertical walls */}
                      <svg className="val-viz-lantern-lid-svg" viewBox="0 0 320 116" aria-hidden="true">
                        {/* Lid vertical skirt / rim */}
                        <path
                          d="M160 110 L32 62 C14 50 18 24 58 16 C92 10 136 16 160 28 C184 16 228 10 262 16 C302 24 306 50 288 62 Z"
                          fill={boxFinish.lidEdge}
                        />
                        {/* Subtle contrasting inner keepsake velvet seam */}
                        <path
                          d="M36 63 L160 111 L284 63"
                          fill="none"
                          stroke={boxFinish.innerAccent}
                          strokeWidth="2.5"
                          strokeOpacity="0.85"
                        />
                        {/* Smooth flat solid 3D-printed heart top face (zero grid cutouts on lid!) */}
                        <path
                          d="M160 100 L34 53 C16 42 20 18 60 11 C94 5 136 11 160 23 C184 11 226 5 260 11 C300 18 304 42 286 53 Z"
                          fill={boxFinish.lidTop}
                          stroke="rgba(255,255,255,0.22)"
                          strokeWidth="1.5"
                        />
                      </svg>

                      {/* Vertical Side-Wall Instax Mini Portrait Windows Meeting at the Heart V-Corner Pillar */}
                      <div className="val-viz-lantern-body">
                        <div className="val-viz-side-pillar is-outer-left" />
                        <button
                          type="button"
                          className="val-viz-vertical-wall is-left-wall"
                          title={`Click to change Photo #${leftIdx + 1}`}
                          onClick={() => slotInputRefs[leftIdx].current?.click()}
                        >
                          <div className="val-viz-instax-card">
                            <img src={slotPhotoSrc(leftIdx)} alt={`Heart box side wall photo ${leftIdx + 1}`} />
                            <small>Photo #{leftIdx + 1}</small>
                          </div>
                        </button>

                        <div className="val-viz-center-pillar" />

                        <button
                          type="button"
                          className="val-viz-vertical-wall is-right-wall"
                          title={`Click to change Photo #${rightIdx + 1}`}
                          onClick={() => slotInputRefs[rightIdx].current?.click()}
                        >
                          <div className="val-viz-instax-card">
                            <img src={slotPhotoSrc(rightIdx)} alt={`Heart box side wall photo ${rightIdx + 1}`} />
                            <small>Photo #{rightIdx + 1}</small>
                          </div>
                        </button>
                        <div className="val-viz-side-pillar is-outer-right" />
                      </div>

                      <div className="val-viz-lantern-plinth" />
                    </div>

                    <div className="val-viz-all4-mini-bar" aria-label="All 4 vertical side-wall photos">
                      {[0, 1, 2, 3].map(i => {
                        const activeOnFace = i === leftIdx || i === rightIdx;
                        return (
                          <button
                            key={i}
                            type="button"
                            className={`val-viz-mini-thumb${activeOnFace ? " is-visible-face" : ""}`}
                            title={`Side Wall #${i + 1} — tap to view or click Slot ${i + 1} to replace`}
                            onClick={() => setHeartBoxBackView(i >= 2)}
                          >
                            <img src={slotPhotoSrc(i)} alt={`Preview thumbnail ${i + 1}`} />
                            <span>Wall #{i + 1}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {activeFrameStyle.mode === "fridge" && (
                <div className="val-viz-fridge-scene">
                  <div className="val-viz-bloom-frame">
                    {/* Vintage top-left scroll flourish */}
                    <svg className="val-viz-scroll-corner" viewBox="0 0 64 64" aria-hidden="true">
                      <path
                        d="M8 54 V14 Q8 8 14 8 H54 M14 38 C14 22 22 14 38 14 M14 24 C22 24 24 18 24 14"
                        fill="none"
                        stroke="#d8ccb8"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <RoseClusterSvg className="val-viz-rose-tr" />
                    <RoseClusterSvg className="val-viz-rose-bl" />
                    <div className="val-viz-bloom-window">
                      <img src={primaryPhotoSrc} alt="Live magnetic rose fridge frame preview" />
                    </div>
                    <div className="val-viz-raised-plaque">
                      <span>{captionText || "YOUR NAMES · 2027"}</span>
                    </div>
                  </div>
                </div>
              )}

              {activeFrameStyle.mode === "rose-vase" && (
                <div className="val-viz-rosegarden">
                  <div className="val-viz-rosegarden-upper">
                    <div className="val-viz-rg-polaroid">
                      <img src={primaryPhotoSrc} alt="Live Rose Garden desk photo preview" />
                    </div>
                    {/* Illustrated 20x150mm Clear Borosilicate Glass Bud Tube + Fresh Red Rose */}
                    <svg className="val-viz-glass-tube-svg" viewBox="0 0 92 225" aria-hidden="true">
                      {/* Rose stem & leaves */}
                      <path d="M46 196 C46 150 47 105 45 54" stroke="#3f6239" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                      <path d="M45 78 C24 72 18 56 35 56 C42 62 45 70 45 78 Z" fill="#4f7548" />
                      <path d="M46 68 C66 60 72 46 56 47 C49 52 46 60 46 68 Z" fill="#3f6239" />
                      {/* Velvet crimson rose blossom */}
                      <circle cx="45" cy="32" r="22" fill="#881337" />
                      <path d="M45 12 C59 12 65 24 61 37 C57 48 42 53 31 48 C22 42 21 27 30 18 C36 12 45 14 50 20" fill="#be123c" />
                      <path d="M45 19 C54 20 57 29 52 37 C47 43 37 43 33 37 C30 31 34 22 42 21" fill="#e11d48" />
                      <path d="M44 26 C49 26 50 32 46 35 C42 38 38 35 39 30" fill="#9f1239" stroke="#fda4af" strokeWidth="1.2" />
                      {/* Water fill + meniscus inside glass tube */}
                      <rect x="29" y="112" width="34" height="92" rx="15" fill="rgba(186, 230, 253, 0.34)" />
                      <ellipse cx="46" cy="112" rx="16.5" ry="3.5" fill="rgba(224, 242, 254, 0.78)" />
                      {/* Borosilicate glass cylinder + specular highlight */}
                      <rect x="27" y="76" width="38" height="132" rx="17" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.88)" strokeWidth="2.4" />
                      <ellipse cx="46" cy="76" rx="20" ry="4" fill="rgba(255,255,255,0.45)" stroke="#ffffff" strokeWidth="2" />
                      <path d="M33 84 V194" stroke="rgba(255,255,255,0.82)" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </div>
                  <div className="val-viz-rosegarden-base">
                    <RoseClusterSvg className="val-viz-rg-roses" />
                    <span>SCULPTED ROSE GARDEN + 20MM GLASS TUBE</span>
                    <RoseClusterSvg className="val-viz-rg-roses" />
                  </div>
                </div>
              )}

              {activeFrameStyle.mode === "love-heart" && (
                <div className="val-viz-love-block">
                  <div className="val-viz-love-letters">
                    <span className="val-viz-letter">L</span>
                    <div className="val-viz-heart-o">
                      <svg viewBox="0 0 120 112" role="img" aria-label="Heart-trimmed photo inside sculpted LOVE lettering">
                        <defs>
                          <clipPath id="valLoveHeartClip">
                            <path d="M60 104 C60 104 8 72 8 36 C8 16 25 5 42 5 C52 5 58 11 60 18 C62 11 68 5 78 5 C95 5 112 16 112 36 C112 72 60 104 60 104 Z" />
                          </clipPath>
                        </defs>
                        <path
                          d="M60 108 C60 108 4 74 4 36 C4 13 23 1 42 1 C52 1 58 7 60 14 C62 7 68 1 78 1 C97 1 116 13 116 36 C116 74 60 108 60 108 Z"
                          fill="#9f1239"
                        />
                        <image
                          href={primaryPhotoSrc}
                          x="6"
                          y="4"
                          width="108"
                          height="102"
                          preserveAspectRatio="xMidYMid slice"
                          clipPath="url(#valLoveHeartClip)"
                        />
                      </svg>
                    </div>
                    <span className="val-viz-letter">V</span>
                    <span className="val-viz-letter">E</span>
                  </div>
                  <div className="val-viz-love-pedestal">HEART-TRIMMED PRINT FITTED IN EDMONTON</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. DEEP ESPRESSO DUSK-TO-MIDNIGHT 2700K AMBIENT LAMP & HIDDEN-STASH THEATRE */}
      <section
        className="val-lamp-theatre"
        aria-labelledby="val-lamp-heading"
        style={{
          "--lamp-room-lightness": `${Math.round(18 - glowRatio * 13)}%`,
          "--lamp-glow-alpha": (0.06 + glowRatio * 0.46).toFixed(2),
          "--lamp-cone-opacity": (0.08 + glowRatio * 0.86).toFixed(2),
          "--lamp-img-bright": (0.68 + glowRatio * 0.46).toFixed(2),
          "--lamp-img-sat": (0.82 + glowRatio * 0.44).toFixed(2),
        } as CSSProperties}
      >
        <div className="val-lamp-halo" aria-hidden="true" />
        <div className="container">
          <div className="val-sec-head">
            <div>
              <div className="val-eyebrow">ARCHITECTURAL 2700K BEDROOM LIGHTING · CORD &amp; LED INCLUDED</div>
              <h2 id="val-lamp-heading">Turn down the room. Turn up the warmth.</h2>
              <p>Slide the ambient room dimmer from twilight dusk to midnight 2700K candlelight — pair any lamp with a $12.99+ frame or ring vault to unlock FREE Canadian shipping.</p>
            </div>
            <div className="val-dimmer-box">
              <label className="val-dimmer-control">
                <span>🕯 2700K Glow: {lampGlow}%</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={lampGlow}
                  onChange={e => setLampGlow(Number(e.target.value))}
                />
              </label>
              <small className="val-dimmer-mood">{lampMoodLabel}</small>
            </div>
          </div>

          <div className="val-lamps-grid">
            {lampProducts.map(lamp => {
              const meta = GIFT_MATRIX[lamp.id];
              return (
                <article key={lamp.id} className="val-lamp-card">
                  <div className="val-lamp-cone" aria-hidden="true" />
                  <Link className="val-lamp-img-wrap" to={`/shop/${lamp.id}/`}>
                    <img src={lamp.images[0]?.src} alt={lamp.images[0]?.alt || lamp.name} loading="lazy" />
                    <span className="val-lamp-kelvin-chip">2700K Warm LED</span>
                  </Link>
                  <div className="val-lamp-body">
                    <div>
                      <div className="val-lamp-tag">{meta?.badge || "WARM LED INCLUDED"}</div>
                      <h3>{nameFor(lamp.id, lamp.name).split(" — ")[0]}</h3>
                      <p>{meta?.why}</p>
                    </div>
                    <div className="val-lamp-foot">
                      <strong>{money(getLowestPrice(lamp))}</strong>
                      <Link className="val-lamp-link" to={`/shop/${lamp.id}/`}>
                        {requiresPhotoUpload(lamp) ? "Personalize ↗" : "Explore Lamp ↗"}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. $80 FREE-SHIPPING BUNDLE PRESETS & COMPLETE FILTERABLE CATALOG */}
      <section className="val-section" id="bundle-builder" aria-labelledby="val-catalog-heading">
        <div className="container">
          <div className="val-sec-head">
            <div>
              <div className="val-eyebrow">UNLOCK FREE TRACKED CANADIAN SHIPPING AT $80+ CAD</div>
              <h2 id="val-catalog-heading">1-Click $80+ Free-Shipping Sets &amp; Full Valentine Lineup</h2>
              <p>Load a curated $80+ set in one tap, or tap &ldquo;+ Gift Box&rdquo; on any keepsake below to build your own.</p>
            </div>
          </div>

          <div className="val-presets-row">
            {BUNDLE_PRESETS.map(preset => {
              const total = preset.skus.reduce((s, item) => s + getSkuPrice(item.productId, item.skuId), 0);
              return (
                <div key={preset.id} className="val-preset-card">
                  <div>
                    <span className="val-preset-badge">✓ Unlocks FREE Shipping (Save $8.99)</span>
                    <h3>{preset.title}</h3>
                    <p>{preset.blurb}</p>
                  </div>
                  <div className="val-preset-foot">
                    <strong>{money(total)} CAD</strong>
                    <button
                      type="button"
                      className="val-btn-primary"
                      style={{ padding: "8px 15px", fontSize: "0.8rem" }}
                      onClick={() => applyPreset(preset)}
                    >
                      Load Into Gift Box ↓
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="val-filter-bar" role="tablist" aria-label="Filter Valentine products">
            {([
              ["all", `All Valentine Picks (${allValentineProducts.length})`],
              ["photo", "📸 Printed Photo Included"],
              ["him", "🖤 Gifts for Him"],
              ["proposal", "💍 Proposals & Gift Boxes"],
              ["ceramic", "🏺 Ceramic Couples & Rose Vases"],
              ["lamp", "🕯 Ambient Lamps & LEDs"],
              ["bookpet", "📚 BookTok, Galentine & Pets"],
              ["under25", "🏷 Under $25 CAD"],
            ] as const).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                role="tab"
                aria-selected={catalogTab === tabKey}
                className={`val-choice-pill${catalogTab === tabKey ? " is-active" : ""}`}
                onClick={() => setCatalogTab(tabKey)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="val-catalog-grid">
            {filteredCatalog.map(product => {
              const lowest = getLowestPrice(product);
              const hasRange = Boolean("variants" in product && product.variants && product.variants.length > 1);
              const meta = GIFT_MATRIX[product.id];
              const needsPhoto = requiresPhotoUpload(product);
              return (
                <article key={product.id} className="val-prod-card">
                  <Link className="val-prod-img" to={`/shop/${product.id}/`}>
                    <img
                      src={product.images[0]?.thumb || product.images[0]?.src}
                      alt={product.images[0]?.alt || product.name}
                      loading="lazy"
                    />
                    {meta?.badge && <span className="val-prod-pill">{meta.badge}</span>}
                  </Link>
                  <div className="val-prod-body">
                    <div>
                      <Link className="val-prod-title" to={`/shop/${product.id}/`}>
                        {nameFor(product.id, product.name)}
                      </Link>
                      {product.colorOptions && product.colorOptions.length > 0 && (
                        <div className="val-prod-swatches" aria-label="Available matte studio shades">
                          {product.colorOptions.slice(0, 5).map(c => (
                            <span key={c.label} title={c.label} style={{ backgroundColor: c.hex }} />
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="val-prod-foot">
                      <span className="val-prod-price">
                        {hasRange ? "From " : ""}{money(lowest)}
                      </span>
                      {needsPhoto ? (
                        <Link className="val-mini-btn is-primary" style={{ flex: "0 0 auto", padding: "7px 13px" }} to={`/shop/${product.id}/`}>
                          Upload Photo ↗
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="val-mini-btn is-primary"
                          style={{ flex: "0 0 auto", padding: "7px 13px" }}
                          onClick={() => addToBundleTray(product)}
                        >
                          + Gift Box
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. VISIBLE BUYER FAQ ACCORDION (MATCHES FAQPAGE JSON-LD) */}
      <section className="val-section" aria-labelledby="val-faq-heading">
        <div className="container">
          <div className="val-sec-head">
            <div>
              <div className="val-eyebrow">QUESTIONS &amp; SHIPPING GUARANTEES</div>
              <h2 id="val-faq-heading">Valentine&apos;s Day 2027 Studio FAQ</h2>
            </div>
          </div>
          <div className="val-faq-grid">
            {valentineFaqs.map(([q, a]) => (
              <details key={q} className="val-faq-item" open>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* SMART COLLAPSIBLE FROSTED-GLASS $80 FREE-SHIPPING GIFT BOX DOCK (ZERO OVERLAP!) */}
      {bundleItems.length > 0 && (
        <aside
          className={`val-sticky-dock${dockExpanded ? " is-expanded" : " is-collapsed"}${dockPulse ? " is-pulsing" : ""}`}
          aria-label="Your Valentine $80 Free-Shipping Gift Box"
        >
          {!dockExpanded ? (
            <div className="val-dock-pill-bar">
              <button
                type="button"
                className="val-dock-expand-trigger"
                aria-expanded="false"
                onClick={() => setDockExpanded(true)}
              >
                <span className="val-dock-gift-icon">🎁</span>
                <strong>Gift Box ({bundleItems.length})</strong>
                <span className="val-dock-sep">·</span>
                <span>{money(bundleSubtotalCents)}</span>
                <span className={`val-dock-ship-tag${remainingForFreeShip === 0 ? " is-free" : ""}`}>
                  {remainingForFreeShip === 0 ? "✓ FREE Ship" : `${money(remainingForFreeShip)} to FREE Ship`}
                </span>
                <span className="val-dock-caret" aria-hidden="true">▲</span>
              </button>
              <button
                type="button"
                className="val-dock-quick-add"
                onClick={commitBundleToCart}
              >
                Add to Cart →
              </button>
            </div>
          ) : (
            <div className="val-dock-drawer">
              <div className="val-dock-drawer-head">
                <strong>🎁 Your Valentine Gift Box ({bundleItems.length} {bundleItems.length === 1 ? "item" : "items"})</strong>
                <button
                  type="button"
                  className="val-dock-minimize-btn"
                  aria-expanded="true"
                  onClick={() => setDockExpanded(false)}
                >
                  Minimize ▾
                </button>
              </div>

              <div className="val-dock-items">
                {bundleItems.map((item, idx) => {
                  const p = byId.get(item.productId);
                  if (!p) return null;
                  return (
                    <span key={`${item.skuId}-${idx}`} className="val-dock-chip">
                      <img src={p.images[0]?.thumb || p.images[0]?.src} alt="" />
                      <span>{p.name.split(" — ")[0].slice(0, 22)}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${p.name} from gift box`}
                        onClick={() => removeBundleIndex(idx)}
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>

              <div className="val-dock-drawer-foot">
                <div className="val-dock-progress">
                  <small className={remainingForFreeShip === 0 ? "is-unlocked" : ""}>
                    {remainingForFreeShip === 0
                      ? "🎉 FREE Tracked Canadian Shipping Unlocked! (You Save $8.99)"
                      : `Add ${money(remainingForFreeShip)} more to unlock FREE Canadian Shipping ($80+)`}
                    {bundleToast ? ` · ${bundleToast}` : ""}
                  </small>
                  <div className="val-dock-bar">
                    <span style={{ width: `${freeShipPct}%` }} />
                  </div>
                </div>

                <div className="val-dock-cta">
                  <strong>{money(bundleSubtotalCents)} CAD</strong>
                  <button type="button" className="val-dock-submit" onClick={commitBundleToCart}>
                    Add Gift Box ({bundleItems.length}) to Cart →
                  </button>
                </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
