import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const REPO_ROOT = "C:/CUSTOM_BUILD_STUDIO/custom-build-studio-site";
const SOURCE_BASE = "C:/CUSTOM_BUILD_STUDIO/Custom_Build_Studio/3d printer/WEBSITE PRODUCT";
const PUBLIC_SHOP = path.join(REPO_ROOT, "public/media/shop");

// Exact curated non-slicer marketing photos & optional WebM videos for all new Valentine 2027 SKUs
const MEDIA_SPEC = [
  {
    id: "nobody-bloom-bud-vase",
    photos: [
      "Valentine 2027 - Cubee Hive/01 - Nobody - Bloom/Promotional Media/A7407051-2.jpg",
      "Valentine 2027 - Cubee Hive/Drop Media/01_Nobody_Bloom_Thumb.jpg",
    ],
  },
  {
    id: "nobody-valentine-couple",
    photos: [
      "Valentine 2027 - Cubee Hive/02 - NObody - Valentine/Promotional Media/3.4.jpg",
      "Valentine 2027 - Cubee Hive/02 - NObody - Valentine/Promotional Media/4.31.jpg",
      "Valentine 2027 - Cubee Hive/01 - Nobody - Bloom/Promotional Media/A7407051-2.jpg",
      "Valentine 2027 - Cubee Hive/03 - Nobody - Love's Embrace/Promotional Media/copertina.png",
    ],
  },
  {
    id: "nobody-loves-embrace",
    photos: [
      "Valentine 2027 - Cubee Hive/03 - Nobody - Love's Embrace/Promotional Media/copertina.png",
      "Valentine 2027 - Cubee Hive/03 - Nobody - Love's Embrace/Promotional Media/frontale .png",
      "Valentine 2027 - Cubee Hive/03 - Nobody - Love's Embrace/Promotional Media/dettaglio .png",
      "Valentine 2027 - Cubee Hive/03 - Nobody - Love's Embrace/Promotional Media/lato .png",
    ],
  },
  {
    id: "heart-instax-photo-gift-box",
    photos: [
      "Valentine 2027 - Cubee Hive/04 - Heart Instax Display Box/Promotional Media/IMG_20260102_095916.jpg",
      "Valentine 2027 - Cubee Hive/04 - Heart Instax Display Box/Promotional Media/IMG_20260102_100132.jpg",
      "Valentine 2027 - Cubee Hive/04 - Heart Instax Display Box/Promotional Media/IMG_20260102_100348.jpg",
      "Valentine 2027 - Cubee Hive/04 - Heart Instax Display Box/Promotional Media/IMG_20260102_100727.jpg",
      "Valentine 2027 - Cubee Hive/04 - Heart Instax Display Box/Promotional Media/IMG_20260102_101613.jpg",
    ],
  },
  {
    id: "sunae-woven-stash-table-lamp",
    photos: [
      "Valentine 2027 - Cubee Hive/05 - SUNAE Table Lamp E26/Promotional Media/SUNAE_table-lamp_view1_square.jpg",
      "Valentine 2027 - Cubee Hive/05 - SUNAE Table Lamp E26/Promotional Media/SUNAE_table-lamp_view2_square.jpg",
      "Valentine 2027 - Cubee Hive/05 - SUNAE Table Lamp E26/Promotional Media/SUNAE_table-lamp_view3_square.jpg",
      "Valentine 2027 - Cubee Hive/05 - SUNAE Table Lamp E26/Promotional Media/SUNAE_table-lamp_view4_square.jpg",
      "Valentine 2027 - Cubee Hive/05 - SUNAE Table Lamp E26/Promotional Media/SUNAE_table-lamp_view5_square.jpg",
    ],
  },
  {
    id: "heart-bookend-bud-vase",
    photos: [
      "Valentine 2027 - Cubee Hive/06 - Heart Book Holder & Vase/Promotional Media/00_Cover.png",
    ],
  },
  {
    id: "horizon-edc-charging-tray",
    photos: [
      "Valentine 2027 - Cubee Hive/07 - Horizon 3-in-1 Wireless Charging & EDC Dock/Promotional Media/20260530_multiple slot wireless charging tray_1.jpg",
      "Valentine 2027 - Cubee Hive/07 - Horizon 3-in-1 Wireless Charging & EDC Dock/Promotional Media/20260530_multiple slot wireless charging tray_2.jpg",
      "Valentine 2027 - Cubee Hive/07 - Horizon 3-in-1 Wireless Charging & EDC Dock/Promotional Media/20260530_multiple slot wireless charging tray_3.jpg",
      "Valentine 2027 - Cubee Hive/07 - Horizon 3-in-1 Wireless Charging & EDC Dock/Promotional Media/20260530_multiple slot wireless charging tray_4.jpg",
      "Valentine 2027 - Cubee Hive/07 - Horizon 3-in-1 Wireless Charging & EDC Dock/Promotional Media/20260530_multiple slot wireless charging tray_5.jpg",
    ],
  },
  {
    id: "heart-shadow-box-lamp",
    photos: [
      "Valentine 2027 - Cubee Hive/08 - Heart Lamp/Promotional Media/IMG_20260819_112317.jpg",
      "Valentine 2027 - Cubee Hive/08 - Heart Lamp/Promotional Media/IMG_20260819_112333.jpg",
      "Valentine 2027 - Cubee Hive/08 - Heart Lamp/Promotional Media/IMG_20260819_112437.jpg",
      "Valentine 2027 - Cubee Hive/08 - Heart Lamp/Promotional Media/IMG_20260819_112516.jpg",
    ],
  },
  {
    id: "ripple-heart-ring-box",
    photos: [
      "Valentine 2027 - Cubee Hive/09 - Ripple Ring Box/Promotional Media/RIPPLE RING BOX 4 1080.png",
      "Valentine 2027 - Cubee Hive/09 - Ripple Ring Box/Promotional Media/RIPPLE RING BOX 5 1080.png",
      "Valentine 2027 - Cubee Hive/09 - Ripple Ring Box/Promotional Media/RIPPLE RING BOX 6 1080.png",
      "Valentine 2027 - Cubee Hive/09 - Ripple Ring Box/Promotional Media/RIPPLE RING BOX 7 1080.png",
    ],
  },
  {
    id: "ripple-heart-gift-box",
    photos: [
      "Valentine 2027 - Cubee Hive/10 - Ripple Heart Box/Promotional Media/HEART BOX RIPPLEMESH 2 1080.png",
      "Valentine 2027 - Cubee Hive/10 - Ripple Heart Box/Promotional Media/HEART BOX RIPPLEMESH 5 1080.png",
      "Valentine 2027 - Cubee Hive/10 - Ripple Heart Box/Promotional Media/HEART BOX RIPPLEMESH 6 1080.png",
      "Valentine 2027 - Cubee Hive/10 - Ripple Heart Box/Promotional Media/HEART BOX RIPPLEMESH 7 1080.png",
    ],
  },
  {
    id: "amoline-heart-tray-polaroid",
    photos: [
      "Valentine 2027 - Cubee Hive/11 - Amoline Heart Tray/Promotional Media/4-DSCF6495.jpg",
      "Valentine 2027 - Cubee Hive/11 - Amoline Heart Tray/Promotional Media/6-DSCF6506.jpg",
      "Valentine 2027 - Cubee Hive/11 - Amoline Heart Tray/Promotional Media/10-DSCF6512.jpg",
      "Valentine 2027 - Cubee Hive/11 - Amoline Heart Tray/Promotional Media/14-DSCF6518.jpg",
      "Valentine 2027 - Cubee Hive/11 - Amoline Heart Tray/Promotional Media/18-DSCF6522.jpg",
    ],
  },
  {
    id: "amare-heart-phone-stand",
    photos: [
      "Valentine 2027 - Cubee Hive/12 - Amare Phone Stand/Promotional Media/1-_DSF6667.jpg",
      "Valentine 2027 - Cubee Hive/12 - Amare Phone Stand/Promotional Media/3-_DSF6664.jpg",
      "Valentine 2027 - Cubee Hive/12 - Amare Phone Stand/Promotional Media/6-_DSF6659.jpg",
      "Valentine 2027 - Cubee Hive/12 - Amare Phone Stand/Promotional Media/11-_DSF6651.jpg",
    ],
  },
  {
    id: "mailys-woven-table-lamp",
    photos: [
      "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all/MAILYS_table-lamp_view1_square.jpg",
      "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all/MAILYS_table-lamp_view3_square.jpg",
      "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all/MAILYS_table-lamp_view5_square.jpg",
      "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all/MAILYS_table-lamp_view8_square.jpg",
      "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all/MAILYS_table-lamp_view10_square.jpg",
    ],
  },
  {
    id: "sweet-rose-ring-box",
    photos: [
      "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/Promotional Media/Sweet_Rose_Container_and_Ring_Box_1_b17d3af52c.png",
      "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/Promotional Media/Sweet_Rose_Container_and_Ring_Box_2_0720789df1.png",
      "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/Promotional Media/Sweet_Rose_Container_and_Ring_Box_3_dc41300d2a.png",
      "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/Promotional Media/Sweet_Rose_Container_and_Ring_Box_4_e2244c4edd.png",
      "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/Promotional Media/Sweet_Rose_Container_and_Ring_Box_5_3ccf7f0f10.png",
    ],
    video: "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/Promotional Media/Sweet_Rose_Container_and_Ring_Box_WEBM_336eba2347.webm",
  },
  {
    id: "bloom-frame-magnetic-photo",
    photos: [
      "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_Magnetic_Photo_Frame_1_e8d4728d1e.png",
      "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_Magnetic_Photo_Frame_2_dc9d0a8368.png",
      "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_Magnetic_Photo_Frame_3_2cfb3aa995.png",
      "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_Magnetic_Photo_Frame_4_c51d756cb6.png",
      "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_Magnetic_Photo_Frame_5_6d10b0811c.png",
    ],
    video: "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_WEBM_ab62b6a292.webm",
  },
  {
    id: "tulip-bud-vial-case",
    photos: [
      "Wildcard Drop 390/06 - Tulip Bud - Vial Case/Promotional Media/Tulip_Bud_Vial_Case1_30c8b2c3f3.png",
      "Wildcard Drop 390/06 - Tulip Bud - Vial Case/Promotional Media/Tulip_Bud_Vial_Case2_4ffd64ea37.png",
      "Wildcard Drop 390/06 - Tulip Bud - Vial Case/Promotional Media/Tulip_Bud_Vial_Case4_f4796b39ac.png",
      "Wildcard Drop 390/06 - Tulip Bud - Vial Case/Promotional Media/10_873fd341a0.jpg",
    ],
    video: "Wildcard Drop 390/06 - Tulip Bud - Vial Case/Promotional Media/Tulip_Bud_ff81b5bfff.webm",
  },
  {
    id: "rose-bloom-vial-case",
    photos: [
      "Wildcard Drop 390/01 - Rose Bloom - Vial Case/Promotional Media/Rose_Bloom_Vial_Case1_3175120de0.png",
      "Wildcard Drop 390/01 - Rose Bloom - Vial Case/Promotional Media/Rose_Bloom_Vial_Case2_1ef2d9a42c.png",
      "Wildcard Drop 390/01 - Rose Bloom - Vial Case/Promotional Media/Rose_Bloom_Vial_Case4_0752aeca5a.png",
      "Wildcard Drop 390/01 - Rose Bloom - Vial Case/Promotional Media/10_cc0f667641.jpg",
    ],
    video: "Wildcard Drop 390/01 - Rose Bloom - Vial Case/Promotional Media/Rose_Boom_319eb87e41.webm",
  },
  {
    id: "sweetheart-desk-proposal-box",
    photos: [
      "Valentine 2027 - Cubee Hive/09 - Ripple Ring Box/Promotional Media/RIPPLE RING BOX 4 1080.png",
      "Valentine 2027 - Cubee Hive/12 - Amare Phone Stand/Promotional Media/1-_DSF6667.jpg",
      "Roses & Hearts Collection - Drop 392/5 - Bloom Glow - Tealight Holder/Red Media/Bloom_Glow_Tealight_Holder1_47540e4b28.png",
      "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media/Bloom_Frame_Magnetic_Photo_Frame_1_e8d4728d1e.png",
    ],
  },
];

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  let totalImages = 0;
  let totalVideos = 0;

  for (const item of MEDIA_SPEC) {
    // Deduplicate identical source paths if any
    const uniquePhotos = [...new Set(item.photos)];
    const outDir = path.join(PUBLIC_SHOP, item.id);
    fs.mkdirSync(outDir, { recursive: true });

    for (let idx = 0; idx < uniquePhotos.length; idx++) {
      const rel = uniquePhotos[idx];
      const srcPath = path.join(SOURCE_BASE, rel);
      if (!fs.existsSync(srcPath)) {
        throw new Error(`Missing source photo for ${item.id}: ${srcPath}`);
      }
      const buf = fs.readFileSync(srcPath);
      const dataUrl = `data:${mimeFor(srcPath)};base64,${buf.toString("base64")}`;

      const encoded = await page.evaluate(async (url) => {
        const img = new Image();
        img.decoding = "sync";
        await new Promise((res, rej) => {
          img.onload = res;
          img.onerror = rej;
          img.src = url;
        });
        const makeSize = (maxDim, quality) => {
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL("image/webp", quality).split(",")[1];
        };
        return {
          w1200: makeSize(1200, 0.85),
          w480: makeSize(480, 0.82),
        };
      }, dataUrl);

      const n = idx + 1;
      fs.writeFileSync(path.join(outDir, `${n}-1200.webp`), Buffer.from(encoded.w1200, "base64"));
      fs.writeFileSync(path.join(outDir, `${n}-480.webp`), Buffer.from(encoded.w480, "base64"));
      totalImages++;
    }

    if (item.video) {
      const vidSrc = path.join(SOURCE_BASE, item.video);
      if (!fs.existsSync(vidSrc)) {
        throw new Error(`Missing source video for ${item.id}: ${vidSrc}`);
      }
      fs.copyFileSync(vidSrc, path.join(outDir, `${item.id}.webm`));
      totalVideos++;
    }
    console.log(`✓ Imported ${item.id}: ${uniquePhotos.length} responsive WebP pairs${item.video ? " + WebM video" : ""}`);
  }

  // Generate 1440x1080 4:3 social OpenGraph collage card for /shop/valentine-special/ and /shop/valentines-gifts/
  const collageDir = path.join(PUBLIC_SHOP, "_collections");
  fs.mkdirSync(collageDir, { recursive: true });
  const collageSources = [
    path.join(PUBLIC_SHOP, "nobody-valentine-couple/1-1200.webp"),
    path.join(PUBLIC_SHOP, "heart-instax-photo-gift-box/1-1200.webp"),
    path.join(PUBLIC_SHOP, "sunae-woven-stash-table-lamp/1-1200.webp"),
    path.join(PUBLIC_SHOP, "sweet-rose-ring-box/1-1200.webp"),
  ].map(p => `data:image/webp;base64,${fs.readFileSync(p).toString("base64")}`);

  const ogB64 = await page.evaluate(async (urls) => {
    const imgs = await Promise.all(urls.map(u => new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = u;
    })));
    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FAF7F2";
    ctx.fillRect(0, 0, 1440, 1080);

    const slots = [
      [36, 36, 666, 486],
      [738, 36, 666, 486],
      [36, 558, 666, 486],
      [738, 558, 666, 486],
    ];
    slots.forEach(([x, y, w, h], i) => {
      const im = imgs[i];
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 28);
      ctx.clip();
      const scale = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const dw = im.naturalWidth * scale;
      const dh = im.naturalHeight * scale;
      ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.restore();
    });
    return canvas.toDataURL("image/webp", 0.88).split(",")[1];
  }, collageSources);

  fs.writeFileSync(path.join(collageDir, "valentine-special-4x3-1440.webp"), Buffer.from(ogB64, "base64"));
  console.log(`✓ Generated _collections/valentine-special-4x3-1440.webp | Total products: ${MEDIA_SPEC.length}, images: ${totalImages}, videos: ${totalVideos}`);

  await browser.close();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
