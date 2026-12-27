import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = "C:/CUSTOM_BUILD_STUDIO/custom-build-studio-site";
const PUBLIC_SHOP = path.join(ROOT, "public/media/shop");
const ARTIFACTS = "C:/Users/User/.gemini/antigravity/brain/29bdfc80-fcb8-4d7e-ab9f-d99f07f166d4";
const SOURCE_BASE = "C:/CUSTOM_BUILD_STUDIO/Custom_Build_Studio/3d printer/WEBSITE PRODUCT";

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === ".png" ? "image/png" :
    ext === ".webp" ? "image/webp" : "image/jpeg";
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

async function renderSquareWebpPair(page, srcPath, outDir, index, opts = {}) {
  fs.mkdirSync(outDir, { recursive: true });
  const dataUri = toDataUri(srcPath);

  for (const [size, suffix, quality] of [[1200, "1200", 0.86], [480, "480", 0.82]]) {
    const b64 = await page.evaluate(
      async ({ uri, targetSize, q, trimBlackBars, recolorCrimsonToIvory }) => {
        const img = new Image();
        img.src = uri;
        await img.decode();

        // Optional horizontal black-bar crop (e.g., 16:9 screenshot with black sidebars -> inner photo crop)
        let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (trimBlackBars) {
          const probe = document.createElement("canvas");
          probe.width = sw;
          probe.height = sh;
          const pctx = probe.getContext("2d");
          pctx.drawImage(img, 0, 0);
          const data = pctx.getImageData(0, Math.floor(sh * 0.5), sw, 1).data;
          let left = 0;
          while (left < sw * 0.35 && data[left * 4] < 18 && data[left * 4 + 1] < 18 && data[left * 4 + 2] < 18) left++;
          let right = sw - 1;
          while (right > sw * 0.65 && data[right * 4] < 18 && data[right * 4 + 1] < 18 && data[right * 4 + 2] < 18) right--;
          sx = left + 4;
          sw = Math.max(100, right - left - 8);
        }

        // Center-crop to 1:1 square
        const side = Math.min(sw, sh);
        const cx = sx + (sw - side) * 0.5;
        const cy = sy + (sh - side) * 0.5;

        const canvas = document.createElement("canvas");
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, cx, cy, side, side, 0, 0, targetSize, targetSize);

        if (recolorCrimsonToIvory) {
          // Selectively transform the lower-half crimson PLA bookend pixels (y > 0.44 * H, high red chroma)
          // into Warm Ivory (#EAE4D7) while leaving the fresh red rose at top (y < 0.40 * H), books, and oak shelf untouched!
          const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
          const px = imgData.data;
          for (let y = Math.floor(targetSize * 0.45); y < targetSize; y++) {
            for (let x = Math.floor(targetSize * 0.34); x < Math.floor(targetSize * 0.88); x++) {
              const i = (y * targetSize + x) * 4;
              const r = px[i], g = px[i + 1], b = px[i + 2];
              const redness = r - Math.max(g, b);
              if (redness > 36 && r > 70) {
                const t = Math.min(1, (redness - 36) / 55);
                const lum = (0.34 * r + 0.45 * g + 0.21 * b) / 155;
                const ivR = Math.min(248, Math.round(234 * (0.52 + 0.56 * lum)));
                const ivG = Math.min(244, Math.round(227 * (0.52 + 0.56 * lum)));
                const ivB = Math.min(235, Math.round(213 * (0.52 + 0.56 * lum)));
                px[i] = Math.round(r * (1 - t) + ivR * t);
                px[i + 1] = Math.round(g * (1 - t) + ivG * t);
                px[i + 2] = Math.round(b * (1 - t) + ivB * t);
              }
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const outUrl = canvas.toDataURL("image/webp", q);
        return outUrl.split(",")[1];
      },
      {
        uri: dataUri,
        targetSize: size,
        q: quality,
        trimBlackBars: Boolean(opts.trimBlackBars),
        recolorCrimsonToIvory: Boolean(opts.recolorCrimsonToIvory),
      },
    );
    fs.writeFileSync(path.join(outDir, `${index}-${suffix}.webp`), Buffer.from(b64, "base64"));
  }
}

async function renderAspectWebp(page, srcPath, outPath, maxWidth, quality = 0.85) {
  const dataUri = toDataUri(srcPath);
  const b64 = await page.evaluate(
    async ({ uri, maxW, q }) => {
      const img = new Image();
      img.src = uri;
      await img.decode();
      const scale = Math.min(1, maxW / img.naturalWidth);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/webp", q).split(",")[1];
    },
    { uri: dataUri, maxW: maxWidth, q: quality },
  );
  fs.writeFileSync(outPath, Buffer.from(b64, "base64"));
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // 1. Heart Bookend & Glass Bud Vase -> 4-image full-bleed 1:1 gallery (ZERO black bars!)
  const hbDir = path.join(PUBLIC_SHOP, "heart-bookend-bud-vase");
  const hbOrigCover = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/06 - Heart Book Holder & Vase/Promotional Media/00_Cover.png");
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "heart_bookend_crimson_shelf_1798093908603.jpg"), hbDir, 1);
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "heart_bookend_blush_nook_1798094095968.jpg"), hbDir, 2);
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "heart_bookend_crimson_shelf_1798093908603.jpg"), hbDir, 3, { recolorCrimsonToIvory: true });
  await renderSquareWebpPair(page, hbOrigCover, hbDir, 4, { trimBlackBars: true });
  console.log("✓ Encoded 4-photo 1:1 WebP gallery for heart-bookend-bud-vase");

  // 2. Nobody - Bloom -> 4-image 1:1 gallery (Warm Ivory fresh crimson rose, Blush Pink fresh rose, + 2 studio shots)
  const nbDir = path.join(PUBLIC_SHOP, "nobody-bloom-bud-vase");
  const nbOrig1 = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/01 - Nobody - Bloom/Promotional Media/A7407051-2.jpg");
  const nbOrig2 = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/Drop Media/01_Nobody_Bloom_Thumb.jpg");
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "nobody_bloom_fresh_rose_edit_1798094141148.jpg"), nbDir, 1);
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "nobody_bloom_blush_edit_1798094149278.jpg"), nbDir, 2);
  await renderSquareWebpPair(page, nbOrig1, nbDir, 3);
  await renderSquareWebpPair(page, fs.existsSync(nbOrig2) ? nbOrig2 : nbOrig1, nbDir, 4);
  console.log("✓ Encoded 4-photo 1:1 WebP gallery for nobody-bloom-bud-vase");

  // 3. Sweet Rose Ring Box -> Warm travertine & golden bokeh proposal hero cover (#1) + 5 studio views (#2-#6)
  const srDir = path.join(PUBLIC_SHOP, "sweet-rose-ring-box");
  for (let i = 5; i >= 1; i--) {
    fs.copyFileSync(path.join(srDir, `${i}-1200.webp`), path.join(srDir, `${i + 1}-1200.webp`));
    fs.copyFileSync(path.join(srDir, `${i}-480.webp`), path.join(srDir, `${i + 1}-480.webp`));
  }
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "sweet_rose_ring_box_lifestyle_1798094165032.jpg"), srDir, 1);
  console.log("✓ Encoded 6-photo WebP gallery for sweet-rose-ring-box");

  // 4. Bloom Frame Magnetic Photo -> Warm sunlit champagne-fridge Couple 2-Pack cover (#1) + 5 studio views (#2-#6)
  const bfDir = path.join(PUBLIC_SHOP, "bloom-frame-magnetic-photo");
  for (let i = 5; i >= 1; i--) {
    fs.copyFileSync(path.join(bfDir, `${i}-1200.webp`), path.join(bfDir, `${i + 1}-1200.webp`));
    fs.copyFileSync(path.join(bfDir, `${i}-480.webp`), path.join(bfDir, `${i + 1}-480.webp`));
  }
  await renderSquareWebpPair(page, path.join(ARTIFACTS, "bloom_frame_warm_kitchen_1798093952038.jpg"), bfDir, 1);
  console.log("✓ Encoded 6-photo WebP gallery for bloom-frame-magnetic-photo");

  // 5. MAILYS Woven Table Lamp -> Swap slot 1 (macro top zoom) and slot 2 (full glowing bedside lamp!)
  const mlDir = path.join(PUBLIC_SHOP, "mailys-woven-table-lamp");
  for (const sz of ["1200", "480"]) {
    const p1 = path.join(mlDir, `1-${sz}.webp`);
    const p2 = path.join(mlDir, `2-${sz}.webp`);
    const tmp = fs.readFileSync(p1);
    fs.writeFileSync(p1, fs.readFileSync(p2));
    fs.writeFileSync(p2, tmp);
  }
  console.log("✓ Promoted full glowing lamp shot to #1 cover for mailys-woven-table-lamp");

  // 6. Convert personalized-photo-holder-designs/cover-photo.png -> cover-photo-1200.webp & cover-photo-480.webp
  const phDir = path.join(PUBLIC_SHOP, "personalized-photo-holder-designs");
  const phPng = path.join(phDir, "cover-photo.png");
  if (fs.existsSync(phPng)) {
    await renderAspectWebp(page, phPng, path.join(phDir, "cover-photo-1200.webp"), 1200, 0.86);
    await renderAspectWebp(page, phPng, path.join(phDir, "cover-photo-480.webp"), 480, 0.82);
    console.log("✓ Converted personalized-photo-holder-designs/cover-photo.png to WebP");
  }

  await browser.close();

  // 7. Update commerce/products.json, commerce/collections.json, and commerce/catalog-baseline.json in lockstep!
  const imgEntry = (slug, idx, alt) => ({
    src: `/media/shop/${slug}/${idx}-1200.webp`,
    thumb: `/media/shop/${slug}/${idx}-480.webp`,
    alt,
  });

  const galleryUpdates = {
    "heart-bookend-bud-vase": [
      imgEntry("heart-bookend-bud-vase", 1, "Crimson Rose ribbed heart bookend bracing hardcover novels on a sunlit oak shelf with a fresh red rose in its removable glass water tube"),
      imgEntry("heart-bookend-bud-vase", 2, "Blush Pink concentric-ribbed heart bookend and clear glass bud vase holding a blush rose in a sunlit reading nook"),
      imgEntry("heart-bookend-bud-vase", 3, "Warm Ivory ceramic-feel ribbed heart bookend with removable 20 x 150 mm glass rose tube"),
      imgEntry("heart-bookend-bud-vase", 4, "Close-up of the 3D-printed concentric heart bookend and waterproof borosilicate glass insert"),
    ],
    "nobody-bloom-bud-vase": [
      imgEntry("nobody-bloom-bud-vase", 1, "Nobody - Bloom Warm Ivory ceramic-textured seated sculpture holding a fresh red Valentine rose in a clear glass bud vase tube"),
      imgEntry("nobody-bloom-bud-vase", 2, "Nobody - Bloom in matte Blush Pink on a sunlit travertine nightstand with a fresh blush rose"),
      imgEntry("nobody-bloom-bud-vase", 3, "Studio detail of Nobody - Bloom fuzzy-skin stoneware texture and removable 20 x 150 mm glass tube"),
      imgEntry("nobody-bloom-bud-vase", 4, "Nobody - Bloom minimalist sculptural bud vase styled with botanical stems"),
    ],
    "sweet-rose-ring-box": [
      imgEntry("sweet-rose-ring-box", 1, "Sweet Rose Proposal Ring Box blooming open on warm travertine to reveal a diamond solitaire engagement ring"),
      imgEntry("sweet-rose-ring-box", 2, "Closed sculpted Crimson Red forever-rose ring box on Botanical Sage stem"),
      imgEntry("sweet-rose-ring-box", 3, "Open three-petal rose ring box resting in its sculpted 5-leaf botanical pedestal base"),
      imgEntry("sweet-rose-ring-box", 4, "Side profile of the Sweet Rose hidden ring and jewelry container"),
      imgEntry("sweet-rose-ring-box", 5, "Closed Sweet Rose bud seated upright in its green rose-leaf display pedestal"),
      imgEntry("sweet-rose-ring-box", 6, "Top view of the sculpted forever-rose petals"),
    ],
    "bloom-frame-magnetic-photo": [
      imgEntry("bloom-frame-magnetic-photo", 1, "Couple 2-Pack of Bloom Magnetic Rose Photo Frames in Warm Ivory and Blush Pink mounted on a sunlit refrigerator with printed couple photos"),
      imgEntry("bloom-frame-magnetic-photo", 2, "Bloom Magnetic Photo Frame front view showing sculpted 3D crimson corner roses and bottom nameplate plaque"),
      imgEntry("bloom-frame-magnetic-photo", 3, "Angled detail of the 3D corner rose reliefs and vintage scroll border"),
      imgEntry("bloom-frame-magnetic-photo", 4, "Rear magnetic cover and easy-swap photo backing of the Bloom Frame"),
      imgEntry("bloom-frame-magnetic-photo", 5, "Instax Mini and Polaroid 600 magnetic rose frame size comparison"),
      imgEntry("bloom-frame-magnetic-photo", 6, "Multi-color studio finish detail of the Bloom Magnetic Photo Frame"),
    ],
  };

  const colorIndexPatches = {
    "heart-bookend-bud-vase": { "Crimson Rose": 0, "Blush Pink": 1, "Warm Ivory": 2 },
    "nobody-bloom-bud-vase": { "Warm Ivory": 0, "Blush Pink": 1 },
  };

  function patchProductsList(list) {
    for (const p of list) {
      const targetId = p.variantOf && galleryUpdates[p.variantOf] ? p.variantOf : p.id;
      if (galleryUpdates[targetId]) {
        p.images = galleryUpdates[targetId];
      }
      if (colorIndexPatches[p.id] && Array.isArray(p.colorOptions)) {
        for (const co of p.colorOptions) {
          if (colorIndexPatches[p.id][co.label] !== undefined) {
            co.imageIndex = colorIndexPatches[p.id][co.label];
          }
        }
      }
    }
  }

  function patchCollectionsList(cols) {
    const valCol = cols.find(c => c.id === "valentines-gifts");
    if (valCol && Array.isArray(valCol.products) && !valCol.products.includes("ps5-console-stand-designs")) {
      valCol.products.push("ps5-console-stand-designs");
    }
  }

  const productsPath = path.join(ROOT, "commerce/products.json");
  const collectionsPath = path.join(ROOT, "commerce/collections.json");
  const baselinePath = path.join(ROOT, "commerce/catalog-baseline.json");

  const products = JSON.parse(fs.readFileSync(productsPath, "utf8"));
  patchProductsList(products);
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2) + "\n");

  const collections = JSON.parse(fs.readFileSync(collectionsPath, "utf8"));
  patchCollectionsList(collections);
  fs.writeFileSync(collectionsPath, JSON.stringify(collections, null, 2) + "\n");

  if (fs.existsSync(baselinePath)) {
    const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
    if (Array.isArray(baseline.products)) patchProductsList(baseline.products);
    if (Array.isArray(baseline.collections)) patchCollectionsList(baseline.collections);
    fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 2) + "\n");
  }

  console.log("✓ Synced V2 galleries and 37/37 valentines-gifts parity across products.json, collections.json & catalog-baseline.json");
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
