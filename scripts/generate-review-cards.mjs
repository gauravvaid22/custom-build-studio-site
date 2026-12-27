import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import QRCode from "qrcode";
import { chromium } from "@playwright/test";

const outDir = resolve("docs/print-cards");
await mkdir(outDir, { recursive: true });

const REVIEW_URL = "https://custombuildstudio.ca/review";
const COUPON_CODE = "LAMP10";

async function fileToDataUrl(filePath, mime) {
  const buf = await readFile(resolve(filePath));
  return `data:${mime};base64,${buf.toString("base64")}`;
}

const cubeLogoDataUrl = await fileToDataUrl("facebook_profile_avatar_1080x1080.png", "image/png");
const lampPhotoDataUrl = await fileToDataUrl("public/media/shop/lithophane-table-lamp/7-1200.webp", "image/webp");

const browser = await chromium.launch();

// Pure vector SVG QR code (infinite sharpness at any print DPI)
const qrSvg = await QRCode.toString(REVIEW_URL, {
  type: "svg",
  margin: 1,
  errorCorrectionLevel: "H",
  color: { dark: "#111418", light: "#ffffff" },
});
await writeFile(resolve(outDir, "review-qr-code.svg"), qrSvg, "utf8");

// High-res PNG QR code backup
const qrDataUrl = await QRCode.toDataURL(REVIEW_URL, {
  width: 1200,
  margin: 2,
  errorCorrectionLevel: "H",
  color: { dark: "#111418", light: "#ffffff" },
});
await writeFile(
  resolve(outDir, "review-qr-code-1024px.png"),
  Buffer.from(qrDataUrl.split(",")[1], "base64"),
);

// Pure vector CSS using exact physical inches & points (no blur shadows / no low-res scaling)
const cardCss = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .card {
    width: 6in;
    height: 4in;
    overflow: hidden;
    position: relative;
    background: #ffffff;
  }

  /* ================= FRONT CARD ================= */
  .card-front {
    display: grid;
    grid-template-columns: 3.24in 2.76in;
  }
  .front-left {
    background: #14181d;
    color: #ffffff;
    padding: 0.24in 0.24in 0.20in 0.26in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    position: relative;
  }
  .top-accent {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 0.05in;
    background: linear-gradient(90deg, #0095ff 0%, #fa713f 100%);
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 0.10in;
  }
  .brand-cube {
    width: 0.38in;
    height: 0.38in;
    border-radius: 0.07in;
    overflow: hidden;
    border: 1pt solid #36414d;
    flex-shrink: 0;
  }
  .brand-cube img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .brand-name {
    font-size: 9.8pt;
    font-weight: 800;
    letter-spacing: 0.07em;
    color: #ffffff;
    line-height: 1.1;
  }
  .brand-loc {
    margin-top: 2pt;
    font-size: 5.8pt;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #6bc0ff;
    text-transform: uppercase;
  }
  .front-body {
    margin-top: 0.02in;
  }
  .eyebrow {
    font-size: 6pt;
    font-weight: 800;
    letter-spacing: 0.16em;
    color: #fa713f;
    text-transform: uppercase;
    margin-bottom: 4pt;
  }
  .front-body h1 {
    font-size: 17.5pt;
    font-weight: 800;
    line-height: 1.08;
    letter-spacing: -0.015em;
    color: #ffffff;
    margin-bottom: 7pt;
  }
  .front-lead {
    font-size: 7.8pt;
    line-height: 1.44;
    color: #e2e7ec;
  }
  .front-sig {
    margin-top: 5pt;
    font-size: 7.6pt;
    font-weight: 700;
    color: #ffffff;
  }
  .front-sig span {
    color: #fa713f;
  }
  .services-box {
    margin-top: 8pt;
    padding: 6.5pt 8.5pt;
    border-radius: 5pt;
    background: #1d232a;
    border: 0.75pt solid #333d48;
    font-size: 6.7pt;
    line-height: 1.38;
    color: #d6dde4;
  }
  .services-box strong {
    color: #ffffff;
  }
  .contact-bar {
    padding-top: 6pt;
    border-top: 0.75pt solid #2f3842;
    display: flex;
    align-items: center;
    gap: 4pt;
    flex-wrap: nowrap;
    white-space: nowrap;
    font-size: 5.65pt;
    font-weight: 700;
    color: #c8d0d8;
  }
  .contact-bar .dot {
    color: #fa713f;
  }

  .front-right {
    background: #ffffff;
    color: #111418;
    padding: 0.21in 0.22in 0.19in 0.22in;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    text-align: center;
    border-left: 1pt solid #e2e5e8;
  }
  .stars-badge {
    display: inline-flex;
    align-items: center;
    gap: 4pt;
    padding: 3pt 9pt;
    border-radius: 99pt;
    background: #fff8e6;
    border: 1pt solid #ebb949;
    font-size: 6.4pt;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #7c4a00;
  }
  .stars {
    color: #df8d00;
    font-size: 8pt;
    letter-spacing: 1pt;
  }
  .qr-head h2 {
    margin-top: 5pt;
    font-size: 14.5pt;
    font-weight: 800;
    letter-spacing: -0.015em;
    color: #111418;
    line-height: 1.1;
  }
  .qr-head p {
    margin-top: 3pt;
    font-size: 7.2pt;
    line-height: 1.35;
    color: #424950;
  }
  .qr-frame {
    background: #ffffff;
    border: 1.4pt solid #14181d;
    border-radius: 9pt;
    padding: 7pt 9pt 6.5pt 9pt;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .qr-svg-wrap {
    width: 1.24in;
    height: 1.24in;
    display: block;
  }
  .qr-svg-wrap svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .qr-pill {
    margin-top: 5pt;
    padding: 3pt 9pt;
    border-radius: 99pt;
    background: #14181d;
    color: #ffffff;
    font-size: 6pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .qr-url {
    margin-top: 3.5pt;
    font-size: 6.8pt;
    font-weight: 800;
    color: #173c35;
  }
  .support-note {
    width: 100%;
    padding-top: 6pt;
    border-top: 0.75pt solid #dde1e5;
    font-size: 6.4pt;
    line-height: 1.38;
    color: #3f464d;
  }
  .support-note strong {
    color: #111418;
  }

  /* ================= BACK CARD ================= */
  .card-back {
    display: grid;
    grid-template-columns: 2.70in 3.30in;
  }
  .back-photo {
    position: relative;
    overflow: hidden;
    background: #111418;
  }
  .back-photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 62% center;
    display: block;
  }
  .back-photo-overlay {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      rgba(15, 18, 22, 0.62) 0%,
      rgba(15, 18, 22, 0.06) 36%,
      rgba(15, 18, 22, 0.12) 60%,
      rgba(15, 18, 22, 0.90) 100%
    );
    padding: 0.22in 0.20in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .photo-pill {
    align-self: flex-start;
    padding: 3.5pt 8pt;
    border-radius: 99pt;
    background: #14181d;
    border: 0.75pt solid #6c7782;
    color: #ffffff;
    font-size: 6pt;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .photo-caption h3 {
    font-size: 11.5pt;
    font-weight: 800;
    line-height: 1.15;
    color: #ffffff;
  }
  .photo-caption p {
    margin-top: 3.5pt;
    font-size: 6.9pt;
    line-height: 1.38;
    color: #f3eadc;
  }

  .back-offer {
    background: #ffffff;
    color: #111418;
    padding: 0.21in 0.24in 0.19in 0.24in;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .back-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6pt;
  }
  .back-brand {
    display: flex;
    align-items: center;
    gap: 6pt;
  }
  .back-cube {
    width: 0.27in;
    height: 0.27in;
    border-radius: 0.05in;
    overflow: hidden;
    flex-shrink: 0;
  }
  .back-cube img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .back-brand-name {
    font-size: 8pt;
    font-weight: 800;
    letter-spacing: 0.06em;
    color: #111418;
    line-height: 1.1;
  }
  .back-brand-tag {
    margin-top: 1pt;
    font-size: 4.7pt;
    font-weight: 700;
    letter-spacing: 0.13em;
    color: #5b6269;
    text-transform: uppercase;
  }
  .gift-tag {
    padding: 3pt 7pt;
    border-radius: 99pt;
    background: #fff2ec;
    border: 1pt solid #fa713f;
    color: #c23d0e;
    font-size: 5.7pt;
    font-weight: 800;
    letter-spacing: 0.11em;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .coupon-box {
    background: #14181d;
    color: #ffffff;
    border-radius: 8pt;
    padding: 12pt 14pt 11pt 14pt;
    position: relative;
    overflow: hidden;
  }
  .coupon-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3.5pt;
    background: linear-gradient(90deg, #fa713f 0%, #ffb067 100%);
  }
  .coupon-eyebrow {
    font-size: 5.8pt;
    font-weight: 800;
    letter-spacing: 0.15em;
    color: #ffb067;
    text-transform: uppercase;
  }
  .coupon-pct {
    margin-top: 3pt;
    font-size: 27pt;
    font-weight: 900;
    line-height: 0.98;
    letter-spacing: -0.02em;
    color: #fa713f;
  }
  .coupon-sub {
    margin-top: 3pt;
    font-size: 9pt;
    font-weight: 700;
    line-height: 1.24;
    color: #ffffff;
  }
  .coupon-ticket {
    margin-top: 8pt;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8pt;
    padding: 6pt 10pt;
    border-radius: 5pt;
    border: 1.1pt dashed #8c97a3;
    background: #1e242c;
  }
  .coupon-ticket-label {
    font-size: 5.8pt;
    font-weight: 800;
    letter-spacing: 0.11em;
    color: #d2dae2;
    text-transform: uppercase;
  }
  .coupon-code {
    font-size: 14.5pt;
    font-weight: 900;
    letter-spacing: 0.14em;
    color: #ffffff;
    font-family: "Consolas", "SFMono-Regular", Menlo, monospace;
  }
  .coupon-fine {
    margin-top: 6pt;
    font-size: 6.1pt;
    line-height: 1.36;
    color: #c5ced6;
  }
  .coupon-fine strong {
    color: #ffffff;
  }
  .care-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 9pt;
    padding-top: 7pt;
    border-top: 0.75pt solid #dde1e5;
  }
  .care-item h4 {
    font-size: 6pt;
    font-weight: 800;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: #173c35;
    margin-bottom: 2.5pt;
  }
  .care-item p {
    font-size: 6.3pt;
    line-height: 1.36;
    color: #3f464d;
  }
`;

const frontCardMarkup = `
  <div class="card card-front">
    <section class="front-left">
      <div class="top-accent"></div>
      <div class="brand-row">
        <div class="brand-cube"><img src="${cubeLogoDataUrl}" alt="Custom Build Studio" /></div>
        <div>
          <div class="brand-name">CUSTOM BUILD STUDIO</div>
          <div class="brand-loc">EDMONTON, ALBERTA · CANADA</div>
        </div>
      </div>

      <div class="front-body">
        <div class="eyebrow">HANDCRAFTED &amp; INSPECTED LOCALLY</div>
        <h1>Thank you for supporting a local studio.</h1>
        <p class="front-lead">
          Every piece is designed, 3D printed, inspected, and packed by hand right here in Edmonton. We truly appreciate your order and hope you love how it turned out!
        </p>
        <p class="front-sig">— Gary <span>· Custom Build Studio</span></p>
        <div class="services-box">
          <strong>Need a custom part or gift?</strong> We also offer local Edmonton FDM &amp; resin 3D printing, CAD design, and 3D scanning — one-off projects welcome.
        </div>
      </div>

      <div class="contact-bar">
        <span>custombuildstudio.ca</span>
        <span class="dot">•</span>
        <span>780-203-0081</span>
        <span class="dot">•</span>
        <span>custombuildstudio@gmail.com</span>
      </div>
    </section>

    <section class="front-right">
      <div class="qr-head">
        <div class="stars-badge"><span class="stars">★★★★★</span> 5.0 RATED STUDIO</div>
        <h2>Love your piece?</h2>
        <p>Scan to leave a quick 20-second review — photos of your piece in its new home are always welcome!</p>
      </div>

      <div class="qr-frame">
        <div class="qr-svg-wrap">${qrSvg}</div>
        <div class="qr-pill">SCAN WITH CAMERA</div>
        <div class="qr-url">custombuildstudio.ca/review</div>
      </div>

      <p class="support-note">
        <strong>Something damaged or not quite right?</strong><br />
        Text <strong>780-203-0081</strong> or email <strong>Custom Build Studio</strong> first — we'll make it right immediately.
      </p>
    </section>
  </div>
`;

const backCardMarkup = `
  <div class="card card-back">
    <section class="back-photo">
      <img src="${lampPhotoDataUrl}" alt="Custom Photo Lamp by Custom Build Studio" />
      <div class="back-photo-overlay">
        <div class="photo-pill">CUSTOM PHOTO LAMPS</div>
        <div class="photo-caption">
          <h3>Turn your favorite photo into a warm glowing lamp.</h3>
          <p>Custom 3D-printed lithophane lamps crafted in Edmonton — a memorable gift for birthdays, anniversaries &amp; holidays.</p>
        </div>
      </div>
    </section>

    <section class="back-offer">
      <div class="back-top">
        <div class="back-brand">
          <div class="back-cube"><img src="${cubeLogoDataUrl}" alt="Custom Build Studio" /></div>
          <div>
            <div class="back-brand-name">CUSTOM BUILD STUDIO</div>
            <div class="back-brand-tag">PRECISION · DESIGN · INNOVATION</div>
          </div>
        </div>
        <div class="gift-tag">A GIFT FOR YOU</div>
      </div>

      <div class="coupon-box">
        <div class="coupon-bar"></div>
        <div class="coupon-eyebrow">THANK YOU FOR YOUR ORDER · ENJOY</div>
        <div class="coupon-pct">10% OFF</div>
        <div class="coupon-sub">Your next Custom Photo Lamp or any studio order</div>
        <div class="coupon-ticket">
          <span class="coupon-ticket-label">USE CODE AT CHECKOUT</span>
          <span class="coupon-code">${COUPON_CODE}</span>
        </div>
        <p class="coupon-fine">
          Valid for 90 days at <strong>custombuildstudio.ca/shop</strong> · Works on personalized photo lamps, gifts &amp; décor.
        </p>
      </div>

      <div class="care-grid">
        <div class="care-item">
          <h4>Edmonton Local Pickup</h4>
          <p>Save on shipping with <strong>South Edmonton pickup</strong> by appointment — select Local Pickup in your cart.</p>
        </div>
        <div class="care-item">
          <h4>Quick Care Tips</h4>
          <p>Keep away from direct high heat and wipe gently with a soft, damp cloth. Handle small parts with care.</p>
        </div>
      </div>
    </section>
  </div>
`;

const wrapSingleCard = (markup) => `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: 6in 4in; margin: 0; }
  ${cardCss}
  body { width: 6in; height: 4in; overflow: hidden; }
</style>
</head>
<body>${markup}</body>
</html>`;

const wrapLetterSheet = (markup, label) => `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: 8.5in 11in; margin: 0; }
  ${cardCss}
  body {
    width: 8.5in;
    height: 11in;
    overflow: hidden;
    background: #ffffff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.72in;
    position: relative;
  }
  .sheet-header {
    position: absolute;
    top: 0.28in;
    left: 0;
    right: 0;
    text-align: center;
    font-size: 8.5pt;
    font-weight: 600;
    color: #5b6269;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .card-slot {
    position: relative;
    width: 6in;
    height: 4in;
    outline: 0.5pt solid #cfd5db;
  }
  .mark { position: absolute; background: #6b7280; }
  .tl-h { top: 0; left: -0.22in; width: 0.15in; height: 0.6pt; }
  .tl-v { top: -0.22in; left: 0; width: 0.6pt; height: 0.15in; }
  .tr-h { top: 0; right: -0.22in; width: 0.15in; height: 0.6pt; }
  .tr-v { top: -0.22in; right: 0; width: 0.6pt; height: 0.15in; }
  .bl-h { bottom: 0; left: -0.22in; width: 0.15in; height: 0.6pt; }
  .bl-v { bottom: -0.22in; left: 0; width: 0.6pt; height: 0.15in; }
  .br-h { bottom: 0; right: -0.22in; width: 0.15in; height: 0.6pt; }
  .br-v { bottom: -0.22in; right: 0; width: 0.6pt; height: 0.15in; }
</style>
</head>
<body>
  <div class="sheet-header">Custom Build Studio · ${label} · Print at 100% / Actual Size on Letter Cardstock</div>
  <div class="card-slot">
    <div class="mark tl-h"></div><div class="mark tl-v"></div>
    <div class="mark tr-h"></div><div class="mark tr-v"></div>
    <div class="mark bl-h"></div><div class="mark bl-v"></div>
    <div class="mark br-h"></div><div class="mark br-v"></div>
    ${markup}
  </div>
  <div class="card-slot">
    <div class="mark tl-h"></div><div class="mark tl-v"></div>
    <div class="mark tr-h"></div><div class="mark tr-v"></div>
    <div class="mark bl-h"></div><div class="mark bl-v"></div>
    <div class="mark br-h"></div><div class="mark br-v"></div>
    ${markup}
  </div>
</body>
</html>`;

try {
  // Single 6" x 4" cards — 100% pure vector PDF at scale: 1 + 300 DPI PNGs (576x384 CSS px * 3.125 = 1800x1200)
  const cardPage = await browser.newPage({
    viewport: { width: 576, height: 384 },
    deviceScaleFactor: 3.125,
  });

  await cardPage.setContent(wrapSingleCard(frontCardMarkup), { waitUntil: "load" });
  await cardPage.pdf({
    path: resolve(outDir, "review-card-front.pdf"),
    width: "6in",
    height: "4in",
    scale: 1,
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  await cardPage.screenshot({ path: resolve(outDir, "review-card-front.png"), type: "png" });

  await cardPage.setContent(wrapSingleCard(backCardMarkup), { waitUntil: "load" });
  await cardPage.pdf({
    path: resolve(outDir, "review-card-back.pdf"),
    width: "6in",
    height: "4in",
    scale: 1,
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  await cardPage.screenshot({ path: resolve(outDir, "review-card-back.png"), type: "png" });

  // US Letter 8.5" x 11" 2-up sheets — 100% pure vector PDF at scale: 1 (NO raster PNG embedding!)
  const sheetPage = await browser.newPage({
    viewport: { width: 816, height: 1056 },
    deviceScaleFactor: 3.125,
  });

  await sheetPage.setContent(wrapLetterSheet(frontCardMarkup, "Front Side (2 per page)"), { waitUntil: "load" });
  await sheetPage.pdf({
    path: resolve(outDir, "print-sheet-letter-front.pdf"),
    width: "8.5in",
    height: "11in",
    scale: 1,
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  await sheetPage.screenshot({ path: resolve(outDir, "print-sheet-letter-front.png"), type: "png" });

  await sheetPage.setContent(wrapLetterSheet(backCardMarkup, "Back Side (2 per page — Flip on Long Edge)"), { waitUntil: "load" });
  await sheetPage.pdf({
    path: resolve(outDir, "print-sheet-letter-back.pdf"),
    width: "8.5in",
    height: "11in",
    scale: 1,
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  await sheetPage.screenshot({ path: resolve(outDir, "print-sheet-letter-back.png"), type: "png" });
} finally {
  await browser.close();
}

console.log("Generated pure-vector print PDFs and 300 DPI PNGs in:", outDir);
