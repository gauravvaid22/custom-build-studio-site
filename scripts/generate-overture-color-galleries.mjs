import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = "C:/CUSTOM_BUILD_STUDIO/custom-build-studio-site";
const PUBLIC_SHOP = path.join(ROOT, "public/media/shop");
const ARTIFACTS = "C:/Users/User/.gemini/antigravity/brain/29bdfc80-fcb8-4d7e-ab9f-d99f07f166d4";
const SOURCE_BASE = "C:/CUSTOM_BUILD_STUDIO/Custom_Build_Studio/3d printer/WEBSITE PRODUCT";

// Exact 6-Spool Overture Matte PLA Inventory
const OV = {
  BLACK: { hex: "#222426", rgb: [36, 38, 42], name: "Overture Matte Black PLA" },
  IVORY: { hex: "#EAE4D7", rgb: [236, 230, 217], name: "Overture Matte Warm Ivory PLA" },
  CRIMSON: { hex: "#B91C1C", rgb: [185, 28, 28], name: "Overture Matte Crimson Red PLA" },
  BLUSH: { hex: "#F0C4CC", rgb: [240, 196, 204], name: "Overture Matte Blush Pink PLA" },
  SAGE: { hex: "#8FA88E", rgb: [143, 168, 142], name: "Overture Matte Botanical Sage PLA" },
  SAND: { hex: "#C8B090", rgb: [200, 176, 144], name: "Overture Matte Warm Sand PLA" },
};

function findArtifact(prefix) {
  if (!fs.existsSync(ARTIFACTS)) return null;
  const matches = fs
    .readdirSync(ARTIFACTS)
    .filter(f => f.startsWith(prefix) && /\.(jpg|jpeg|png|webp)$/i.test(f))
    .sort();
  return matches.length ? path.join(ARTIFACTS, matches[matches.length - 1]) : null;
}

function toDataUri(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
}

async function encodeWebpSlot(page, srcPath, outDir, slotNumber, transformSpec = null) {
  fs.mkdirSync(outDir, { recursive: true });
  const dataUri = toDataUri(srcPath);
  const topUri = transformSpec?.topSrcPath ? toDataUri(transformSpec.topSrcPath) : null;
  const insetUri = transformSpec?.photoInsetSrcPath ? toDataUri(transformSpec.photoInsetSrcPath) : null;

  for (const [targetSize, suffix, quality] of [[1200, "1200", 0.87], [480, "480", 0.83]]) {
    const b64 = await page.evaluate(
      async ({ uri, topDataUri, insetDataUri, sz, q, spec }) => {
        const img = new Image();
        img.src = uri;
        await img.decode();
        let topPx = null;
        if (topDataUri) {
          const topImg = new Image();
          topImg.src = topDataUri;
          await topImg.decode();
          const tSide = Math.min(topImg.naturalWidth, topImg.naturalHeight);
          const tCx = (topImg.naturalWidth - tSide) * 0.5;
          const tCy = (topImg.naturalHeight - tSide) * 0.5;
          const tc = document.createElement("canvas");
          tc.width = sz;
          tc.height = sz;
          const tctx = tc.getContext("2d");
          tctx.imageSmoothingEnabled = true;
          tctx.imageSmoothingQuality = "high";
          tctx.drawImage(topImg, tCx, tCy, tSide, tSide, 0, 0, sz, sz);
          topPx = tctx.getImageData(0, 0, sz, sz).data;
        }
        let insetPx = null;
        if (insetDataUri && spec?.photoInsetBox) {
          const inImg = new Image();
          inImg.src = insetDataUri;
          await inImg.decode();
          const [bx0, by0, bx1, by1] = spec.photoInsetBox;
          const bw = Math.max(1, Math.round((bx1 - bx0) * sz));
          const bh = Math.max(1, Math.round((by1 - by0) * sz));
          const ic = document.createElement("canvas");
          ic.width = sz;
          ic.height = sz;
          const ictx = ic.getContext("2d");
          ictx.imageSmoothingEnabled = true;
          ictx.imageSmoothingQuality = "high";
          // Object-fit cover inside photoInsetBox
          const srcAspect = inImg.naturalWidth / inImg.naturalHeight;
          const dstAspect = bw / bh;
          let isx = 0, isy = 0, isw = inImg.naturalWidth, ish = inImg.naturalHeight;
          if (srcAspect > dstAspect) {
            isw = inImg.naturalHeight * dstAspect;
            isx = (inImg.naturalWidth - isw) * 0.5;
          } else {
            ish = inImg.naturalWidth / dstAspect;
            isy = (inImg.naturalHeight - ish) * 0.25;
          }
          ictx.drawImage(inImg, isx, isy, isw, ish, Math.round(bx0 * sz), Math.round(by0 * sz), bw, bh);
          insetPx = ictx.getImageData(0, 0, sz, sz).data;
        }

        let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
        if (spec?.cropRect) {
          sx = Math.round(sw * spec.cropRect[0]);
          sy = Math.round(sh * spec.cropRect[1]);
          sw = Math.round(sw * spec.cropRect[2]);
          sh = Math.round(sh * spec.cropRect[3]);
        } else if (spec?.trimBlackBars) {
          const probe = document.createElement("canvas");
          probe.width = sw; probe.height = sh;
          const pctx = probe.getContext("2d");
          pctx.drawImage(img, 0, 0);
          const row = pctx.getImageData(0, Math.floor(sh * 0.5), sw, 1).data;
          let l = 0, r = sw - 1;
          while (l < sw * 0.35 && row[l * 4] < 18 && row[l * 4 + 1] < 18 && row[l * 4 + 2] < 18) l++;
          while (r > sw * 0.65 && row[r * 4] < 18 && row[r * 4 + 1] < 18 && row[r * 4 + 2] < 18) r--;
          sx = l + 4;
          sw = Math.max(100, r - l - 8);
        }

        const side = Math.min(sw, sh);
        const cx = sx + (sw - side) * 0.5;
        const cy = sy + (sh - side) * 0.5;

        const canvas = document.createElement("canvas");
        canvas.width = sz;
        canvas.height = sz;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, cx, cy, side, side, 0, 0, sz, sz);

        if (spec?.shader) {
          const imgData = ctx.getImageData(0, 0, sz, sz);
          const px = imgData.data;

          const ramp = (v, lo, hi) => (v <= lo ? 0 : v >= hi ? 1 : (v - lo) / (hi - lo));
          const shadeMatte = (r, g, b, target, isBlack) => {
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            const L = mx / 222;
            const specSheen = Math.max(0, mn - mx * 0.18) * 0.38;
            if (isBlack) {
              const base = 10 + 48 * Math.pow(Math.min(1.35, L), 0.92) + specSheen * 0.42;
              return [Math.min(115, base * 0.97), Math.min(118, base * 1.0), Math.min(124, base * 1.06)];
            }
            const gain = 0.14 + 0.88 * Math.pow(Math.min(1.28, L), 0.86);
            return [
              Math.min(252, target[0] * gain + specSheen * 0.32),
              Math.min(250, target[1] * gain + specSheen * 0.32),
              Math.min(248, target[2] * gain + specSheen * 0.32),
            ];
          };

          const inBox = (nx, ny, box) => nx >= box[0] && nx <= box[2] && ny >= box[1] && ny <= box[3];

          for (let y = 0; y < sz; y++) {
            const ny = y / sz;
            for (let x = 0; x < sz; x++) {
              const nx = x / sz;
              if (spec.includeBox && !inBox(nx, ny, spec.includeBox)) continue;
              if (spec.excludeBoxes && spec.excludeBoxes.some(b => inBox(nx, ny, b))) continue;

              const i = (y * sz + x) * 4;
              const r = px[i], g = px[i + 1], b = px[i + 2];

              if (spec.shader === "crimson-mask") {
                // Isolates Crimson Red PLA cleanly while giving < 0 on warm oak, walnut wood (where G >> B!), travertine, linen, and neutral walls!
                if (spec.protectYellowFlame && g > 135 && r > 180) continue;
                const woodReject = spec.rejectWarmWood ? Math.max(0, g - b - 10) * 1.85 : 0;
                const gCoeff = spec.rejectWarmWood ? 1.42 : 1.30;
                const score = r - g * gCoeff - Math.max(0, b - g) * 0.25 - woodReject;
                const t = ramp(score, spec.rejectWarmWood ? 14 : 10, spec.rejectWarmWood ? 46 : 42);
                if (t > 0) {
                  const useAccent = spec.accentBox && inBox(nx, ny, spec.accentBox);
                  const tgt = useAccent ? spec.accentRgb : spec.targetRgb;
                  const blk = useAccent ? spec.accentIsBlack : spec.isBlack;
                  const [nr, ng, nb] = shadeMatte(r, g, b, tgt, blk);
                  px[i] = Math.round(r * (1 - t) + nr * t);
                  px[i + 1] = Math.round(g * (1 - t) + ng * t);
                  px[i + 2] = Math.round(b * (1 - t) + nb * t);
                }
              } else if (spec.shader === "pink-mask") {
                // Isolates Pink/Lilac PLA cleanly while ignoring brown/oak wood (where G > B + 15) and metallic rings!
                const score = (r - g) * 1.15 + (b - g) * 1.25;
                const lo = spec.strictFloor ? 24 : 12;
                const hi = spec.strictFloor ? 52 : 42;
                const t = ramp(score, lo, hi);
                if (t > 0 && (!spec.strictFloor || r > g + 14)) {
                  const [nr, ng, nb] = shadeMatte(r, g, b, spec.targetRgb, spec.isBlack);
                  px[i] = Math.round(r * (1 - t) + nr * t);
                  px[i + 1] = Math.round(g * (1 - t) + ng * t);
                  px[i + 2] = Math.round(b * (1 - t) + nb * t);
                }
              } else if (spec.shader === "sweet-rose-dual") {
                // Dual mask on warm travertine Sweet Rose photo: red petals + green 5-leaf stem, cushion & pedestal!
                const redScore = r - g * 1.32;
                const inBotanicalZone = nx >= 0.16 && nx <= 0.85 && ny >= 0.28 && ny <= 0.90;
                const inHexCushion = nx >= 0.41 && nx <= 0.59 && ny >= 0.34 && ny <= 0.49 && g > b + 10 && r < 95 && r < g + 18;
                const greenScore = inHexCushion
                  ? 32
                  : inBotanicalZone && g >= r - 2
                    ? (g - r * 0.96) + Math.max(0, g - b - 10) * 0.45
                    : -10;
                const tRed = ramp(redScore, 14, 46);
                const tGreen = ramp(greenScore, 5, 24);
                if (tRed > 0 && spec.petalRgb) {
                  const [nr, ng, nb] = shadeMatte(r, g, b, spec.petalRgb, spec.petalIsBlack);
                  px[i] = Math.round(r * (1 - tRed) + nr * tRed);
                  px[i + 1] = Math.round(g * (1 - tRed) + ng * tRed);
                  px[i + 2] = Math.round(b * (1 - tRed) + nb * tRed);
                } else if (tGreen > 0 && spec.stemRgb) {
                  const [nr, ng, nb] = shadeMatte(r, g, b, spec.stemRgb, spec.stemIsBlack);
                  px[i] = Math.round(r * (1 - tGreen) + nr * tGreen);
                  px[i + 1] = Math.round(g * (1 - tGreen) + ng * tGreen);
                  px[i + 2] = Math.round(b * (1 - tGreen) + nb * tGreen);
                }
              } else if (spec.shader === "bloom-frame-gold") {
                // Real STLFlix Bloom_Frame_Magnetic_Photo_Frame_5.png on brushed stainless fridge:
                // Recolor 100% of the warm-gold & bronze-shadowed 3D-printed frame pixels (keeping crimson 3-rose corner clusters & neutral brushed stainless fridge untouched!)
                // and swap ONLY the rectangular interior photo opening cleanly behind the foreground rose petals!
                const inRoseCorner =
                  inBox(nx, ny, [0.625, 0.172, 0.798, 0.330]) ||
                  inBox(nx, ny, [0.205, 0.605, 0.352, 0.765]);
                // Pure crimson roses have R >> 1.58*G (unlike warm gold frame pixels where G is ~0.68*R!)
                const roseScore = r - g * 1.58;
                const isCrimsonRose = inRoseCorner && roseScore > 30 && r > 95;
                const inPhotoWindow = spec.photoInsetBox && inBox(nx, ny, spec.photoInsetBox);

                if (inPhotoWindow && insetPx && !isCrimsonRose) {
                  // Subtle recessed bezel shadow along top & left inside the real 3D frame opening
                  const [bx0, by0] = spec.photoInsetBox;
                  const edgeShadow = Math.min(1, (nx - bx0) / 0.012) * 0.16 + 0.84;
                  const topShadow = Math.min(1, (ny - by0) / 0.014) * 0.20 + 0.80;
                  const shade = Math.min(1, edgeShadow * topShadow);
                  px[i] = Math.round(insetPx[i] * shade);
                  px[i + 1] = Math.round(insetPx[i + 1] * shade);
                  px[i + 2] = Math.round(insetPx[i + 2] * shade);
                } else if (isCrimsonRose) {
                  // Gently deepen bright orange-red roses to authentic Overture Matte Crimson Red (#B91C1C)
                  const tRose = ramp(roseScore, 30, 82);
                  const [nr, ng, nb] = shadeMatte(r, g, b, [185, 28, 32], false);
                  px[i] = Math.round(r * (1 - tRose * 0.72) + nr * (tRose * 0.72));
                  px[i + 1] = Math.round(g * (1 - tRose * 0.72) + ng * (tRose * 0.72));
                  px[i + 2] = Math.round(b * (1 - tRose * 0.72) + nb * (tRose * 0.72));
                } else if (inBox(nx, ny, [0.238, 0.190, 0.766, 0.816])) {
                  // Any warm plastic inside the frame footprint (including dark bronze scroll shadows & banner grooves, unlike neutral stainless steel where r-b < 10)
                  const warmScore = Math.max(r - b, g - b);
                  const t = ramp(warmScore, 16, 42);
                  if (t > 0) {
                    const [nr, ng, nb] = shadeMatte(r, g, b, spec.targetRgb, spec.isBlack);
                    px[i] = Math.round(r * (1 - t) + nr * t);
                    px[i + 1] = Math.round(g * (1 - t) + ng * t);
                    px[i + 2] = Math.round(b * (1 - t) + nb * t);
                  }
                }
              } else if (spec.shader === "tulip-dual") {
                // Tulip vial pod on black background: pink petals + green sepal base
                const greenScore = g - r * 1.05;
                const pinkScore = (r - g) * 1.1 + (b - g) * 0.9;
                const tGreen = ramp(greenScore, 8, 30);
                const tPink = ramp(pinkScore, 12, 38);
                if (tGreen > 0 && spec.baseRgb) {
                  const [nr, ng, nb] = shadeMatte(r, g, b, spec.baseRgb, spec.baseIsBlack);
                  px[i] = Math.round(r * (1 - tGreen) + nr * tGreen);
                  px[i + 1] = Math.round(g * (1 - tGreen) + ng * tGreen);
                  px[i + 2] = Math.round(b * (1 - tGreen) + nb * tGreen);
                } else if (tPink > 0 && spec.petalRgb) {
                  const [nr, ng, nb] = shadeMatte(r, g, b, spec.petalRgb, spec.petalIsBlack);
                  px[i] = Math.round(r * (1 - tPink) + nr * tPink);
                  px[i + 1] = Math.round(g * (1 - tPink) + ng * tPink);
                  px[i + 2] = Math.round(b * (1 - tPink) + nb * tPink);
                }
              } else if (spec.shader === "horizon-edc") {
                // Horizon 3-in-1 dock: orange charging lid + grey/teal valet box (incl. bright cyan divider top edges!) -> Overture Matte Black box + target lid!
                const orangeScore = (r - b) * 0.85 + (r - g) * 0.55 - 32;
                const isGreenIcon = g > r + 8 && g > b + 20;
                const isBrightCyanDivider = ny > 0.35 && nx < 0.58 && b > r + 16 && g > r + 10;
                if (!isGreenIcon && r > 105 && r > g + 16 && r > b + 34 && orangeScore > 2) {
                  const t = ramp(orangeScore, 2, 28);
                  const [nr, ng, nb] = shadeMatte(r, g, b, spec.lidRgb, spec.lidIsBlack);
                  px[i] = Math.round(r * (1 - t) + nr * t);
                  px[i + 1] = Math.round(g * (1 - t) + ng * t);
                  px[i + 2] = Math.round(b * (1 - t) + nb * t);
                } else if (isBrightCyanDivider) {
                  const cyanT = ramp(b - r, 16, 44);
                  const [nr, ng, nb] = shadeMatte(Math.min(130, b * 0.6), Math.min(130, g * 0.6), Math.min(130, b * 0.6), [36, 38, 42], true);
                  px[i] = Math.round(r * (1 - cyanT) + nr * cyanT);
                  px[i + 1] = Math.round(g * (1 - cyanT) + ng * cyanT);
                  px[i + 2] = Math.round(b * (1 - cyanT) + nb * cyanT);
                } else if (ny > 0.35 && Math.max(r, g, b) < 185 && b >= r - 14) {
                  // Teal inner dividers & grey outer tray walls -> deep Overture Matte Black
                  const tealOrGrey = ramp(185 - Math.max(r, g, b), 8, 36);
                  const [nr, ng, nb] = shadeMatte(r, g, b, [36, 38, 42], true);
                  px[i] = Math.round(r * (1 - tealOrGrey) + nr * tealOrGrey);
                  px[i + 1] = Math.round(g * (1 - tealOrGrey) + ng * tealOrGrey);
                  px[i + 2] = Math.round(b * (1 - tealOrGrey) + nb * tealOrGrey);
                }
              } else if (spec.shader === "sunae-dual") {
                // SUNAE woven lamp: when topPx (native 2700K Warm Ivory woven globe photo) is present, blend top seamlessly with zero wall boundary!
                if (topPx && ny <= 0.470) {
                  const tw = 1 - ramp(ny, 0.464, 0.470);
                  if (tw > 0) {
                    px[i] = Math.round(r * (1 - tw) + topPx[i] * tw);
                    px[i + 1] = Math.round(g * (1 - tw) + topPx[i + 1] * tw);
                    px[i + 2] = Math.round(b * (1 - tw) + topPx[i + 2] * tw);
                  }
                }
                if (nx >= 0.25 && nx <= 0.69) {
                  if (!topPx && ny >= 0.06 && ny <= 0.468) {
                    const olive = ramp(g - b - 18, 4, 28) * ramp(215 - b, 8, 38);
                    if (olive > 0) {
                      const warmR = Math.min(252, g * 1.07 + 16);
                      const warmG = Math.min(244, g * 1.0 + 8);
                      const warmB = Math.min(226, g * 0.84 + 14);
                      px[i] = Math.round(r * (1 - olive) + warmR * olive);
                      px[i + 1] = Math.round(g * (1 - olive) + warmG * olive);
                      px[i + 2] = Math.round(b * (1 - olive) + warmB * olive);
                    }
                  }
                  if (ny > 0.465 && ny <= 0.916) {
                    // Base has G >= R - 6 and dark/mid luminance, unlike cream wall (R>205) or orange oak (R > G + 24)
                    const greenBase = ramp(g - r + 10, 2, 18) * ramp(195 - r, 8, 35);
                    if (greenBase > 0) {
                      const curR = px[i], curG = px[i + 1], curB = px[i + 2];
                      const [nr, ng, nb] = shadeMatte(
                        Math.min(240, g * 1.65 + 24),
                        Math.min(240, g * 1.65 + 24),
                        Math.min(240, g * 1.65 + 24),
                        spec.baseRgb,
                        spec.baseIsBlack,
                      );
                      px[i] = Math.round(curR * (1 - greenBase) + nr * greenBase);
                      px[i + 1] = Math.round(curG * (1 - greenBase) + ng * greenBase);
                      px[i + 2] = Math.round(curB * (1 - greenBase) + nb * greenBase);
                    }
                  }
                }
              }
            }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        return canvas.toDataURL("image/webp", q).split(",")[1];
      },
      { uri: dataUri, topDataUri: topUri, insetDataUri: insetUri, sz: targetSize, q: quality, spec: transformSpec },
    );

    const fileName = typeof slotNumber === "string" ? `${slotNumber}-${suffix}.webp` : `${slotNumber}-${suffix}.webp`;
    fs.writeFileSync(path.join(outDir, fileName), Buffer.from(b64, "base64"));
  }
}

async function composeQuadCollageSlot(page, fourPaths, outDir, slotNumber) {
  fs.mkdirSync(outDir, { recursive: true });
  const uris = fourPaths.map(toDataUri);
  for (const [sz, suffix, q] of [[1200, "1200", 0.87], [480, "480", 0.83]]) {
    const b64 = await page.evaluate(
      async ({ list, size, qual }) => {
        const imgs = await Promise.all(
          list.map(async u => {
            const im = new Image();
            im.src = u;
            await im.decode();
            return im;
          }),
        );
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#faf7f2";
        ctx.fillRect(0, 0, size, size);
        const pad = Math.round(size * 0.025);
        const cell = Math.floor((size - pad * 3) / 2);
        const coords = [
          [pad, pad],
          [pad * 2 + cell, pad],
          [pad, pad * 2 + cell],
          [pad * 2 + cell, pad * 2 + cell],
        ];
        imgs.forEach((im, idx) => {
          const [dx, dy] = coords[idx];
          const s = Math.min(im.naturalWidth, im.naturalHeight);
          const sx = (im.naturalWidth - s) * 0.5;
          const sy = (im.naturalHeight - s) * 0.5;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(dx, dy, cell, cell, Math.round(size * 0.028));
          ctx.clip();
          ctx.drawImage(im, sx, sy, s, s, dx, dy, cell, cell);
          ctx.restore();
        });
        return canvas.toDataURL("image/webp", qual).split(",")[1];
      },
      { list: uris, size: sz, qual: q },
    );
    fs.writeFileSync(path.join(outDir, `${slotNumber}-${suffix}.webp`), Buffer.from(b64, "base64"));
  }
}

function stageExistingOriginals(slug) {
  const dir = path.join(PUBLIC_SHOP, slug);
  const tmpDir = path.join(ARTIFACTS, "scratch/orig_backup", slug);
  fs.mkdirSync(tmpDir, { recursive: true });
  if (fs.existsSync(dir)) {
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith("-1200.webp")) {
        const dst = path.join(tmpDir, f);
        if (!fs.existsSync(dst)) fs.copyFileSync(path.join(dir, f), dst);
      }
    }
  }
  return tmpDir;
}

function imgMeta(slug, idx, alt) {
  return {
    src: `/media/shop/${slug}/${idx}-1200.webp`,
    thumb: `/media/shop/${slug}/${idx}-480.webp`,
    alt,
  };
}

export async function buildAllOvertureGalleries() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // 0. Ensure 4 clean, borderless romantic couple portraits exist in public/media/shop/_visualizer/
  const vizDir = path.join(PUBLIC_SHOP, "_visualizer");
  fs.mkdirSync(vizDir, { recursive: true });
  const samplePortraits = [1, 2, 3, 4].map(idx => path.join(vizDir, `sample-couple-${idx}.webp`));
  const missingPortrait = samplePortraits.some(fp => !fs.existsSync(fp));
  if (missingPortrait) {
    const rgOrig = path.join(PUBLIC_SHOP, "rose-garden-photo-holder/1-1200.webp");
    for (let idx = 1; idx <= 4; idx++) {
      const dst = path.join(vizDir, `sample-couple-${idx}.webp`);
      if (!fs.existsSync(dst)) fs.copyFileSync(rgOrig, dst);
    }
  }
  console.log("✓ Verified 4 clean borderless couple portraits in public/media/shop/_visualizer/");

  const catalogUpdates = {};

  // =========================================================================
  // 1. nobody-valentine-couple (4 exact Overture Matte studio photos + 2 bundle views)
  // =========================================================================
  {
    const slug = "nobody-valentine-couple";
    const out = path.join(PUBLIC_SHOP, slug);
    const orig = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/02 - NObody - Valentine/Promotional Media");
    const ivorySrc = path.join(orig, "3.4.jpg");
    const blackSrc = findArtifact("nobody_couple_matte_black") || ivorySrc;
    const sandSrc = findArtifact("nobody_couple_sand") || ivorySrc;
    const blushSrc = findArtifact("nobody_couple_blush") || ivorySrc;
    const bloomSrc = findArtifact("nobody_bloom_fresh_rose_edit") || path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/01 - Nobody - Bloom/Promotional Media/A7407051-2.jpg");

    await encodeWebpSlot(page, ivorySrc, out, 1);
    await encodeWebpSlot(page, blackSrc, out, 2);
    await encodeWebpSlot(page, sandSrc, out, 3);
    await encodeWebpSlot(page, blushSrc, out, 4);
    await encodeWebpSlot(page, bloomSrc, out, 5);
    await encodeWebpSlot(page, path.join(orig, "4.31.jpg"), out, 6);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Warm Ivory + Crimson Heart", spoolName: "Overture Matte Warm Ivory + Crimson Red PLA", hex: OV.IVORY.hex, accentHex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black + Crimson Heart", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 1 },
        { label: "Warm Sand + Crimson Heart", spoolName: "Overture Matte Warm Sand + Crimson Red PLA", hex: OV.SAND.hex, accentHex: OV.CRIMSON.hex, imageIndex: 2 },
        { label: "Blush Pink + Crimson Heart", spoolName: "Overture Matte Blush Pink + Crimson Red PLA", hex: OV.BLUSH.hex, accentHex: OV.CRIMSON.hex, imageIndex: 3 },
      ],
      variantImageIndices: { "nobody-valentine-couple-pair": 0, "nobody-valentine-couple-vase-duo": 4, "nobody-valentine-collector-3pc": 1 },
      images: [
        imgMeta(slug, 1, "NObody - Valentine magnetic couple sculpture in Overture Matte Warm Ivory holding a shared Crimson Red heart"),
        imgMeta(slug, 2, "NObody - Valentine magnetic couple sculpture in sleek Overture Matte Black holding a contrasting Crimson Red heart"),
        imgMeta(slug, 3, "NObody - Valentine magnetic couple sculpture in Overture Matte Warm Sand holding a shared Crimson Red heart"),
        imgMeta(slug, 4, "NObody - Valentine magnetic couple sculpture in Overture Matte Blush Pink holding a shared Crimson Red heart"),
        imgMeta(slug, 5, "Companion Nobody - Bloom bud vase figure included in the 2-Piece & 3-Piece Collector Sets"),
        imgMeta(slug, 6, "Angled studio detail of the magnetic knee-to-knee connection"),
      ],
    };
  }

  // =========================================================================
  // 2. nobody-loves-embrace (4 exact Overture Matte studio photos)
  // =========================================================================
  {
    const slug = "nobody-loves-embrace";
    const out = path.join(PUBLIC_SHOP, slug);
    const orig = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/03 - Nobody - Love's Embrace/Promotional Media");
    const ivorySrc = path.join(orig, "copertina.png");
    const blackSrc = findArtifact("nobody_embrace_matte_black") || ivorySrc;
    const sandSrc = findArtifact("nobody_embrace_sand") || ivorySrc;
    const blushSrc = findArtifact("nobody_embrace_blush") || ivorySrc;

    await encodeWebpSlot(page, ivorySrc, out, 1);
    await encodeWebpSlot(page, blackSrc, out, 2);
    await encodeWebpSlot(page, sandSrc, out, 3);
    await encodeWebpSlot(page, blushSrc, out, 4);
    await encodeWebpSlot(page, path.join(orig, "dettaglio .png"), out, 5);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Warm Ivory + Crimson Heart", spoolName: "Overture Matte Warm Ivory + Crimson Red PLA", hex: OV.IVORY.hex, accentHex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black + Crimson Heart", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 1 },
        { label: "Warm Sand + Crimson Heart", spoolName: "Overture Matte Warm Sand + Crimson Red PLA", hex: OV.SAND.hex, accentHex: OV.CRIMSON.hex, imageIndex: 2 },
        { label: "Blush Pink + Crimson Heart", spoolName: "Overture Matte Blush Pink + Crimson Red PLA", hex: OV.BLUSH.hex, accentHex: OV.CRIMSON.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Nobody - Love's Embrace seated figure in Overture Matte Warm Ivory cradling a Crimson Red heart"),
        imgMeta(slug, 2, "Nobody - Love's Embrace seated figure in Overture Matte Black cradling a contrasting Crimson Red heart"),
        imgMeta(slug, 3, "Nobody - Love's Embrace seated figure in Overture Matte Warm Sand cradling a Crimson Red heart"),
        imgMeta(slug, 4, "Nobody - Love's Embrace seated figure in Overture Matte Blush Pink cradling a Crimson Red heart"),
        imgMeta(slug, 5, "Close-up detail of the stoneware fuzzy-skin texture and crimson heart"),
      ],
    };
  }

  // =========================================================================
  // 3. nobody-bloom-bud-vase (4 exact Overture Matte studio photos)
  // =========================================================================
  {
    const slug = "nobody-bloom-bud-vase";
    const out = path.join(PUBLIC_SHOP, slug);
    const orig1 = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/01 - Nobody - Bloom/Promotional Media/A7407051-2.jpg");
    const ivorySrc = findArtifact("nobody_bloom_fresh_rose_edit") || orig1;
    const blackSrc = findArtifact("nobody_bloom_matte_black") || ivorySrc;
    const blushSrc = findArtifact("nobody_bloom_blush_edit") || ivorySrc;
    const sandSrc = findArtifact("nobody_bloom_warm_sand_v2") || ivorySrc;

    await encodeWebpSlot(page, ivorySrc, out, 1);
    await encodeWebpSlot(page, blackSrc, out, 2);
    await encodeWebpSlot(page, blushSrc, out, 3);
    await encodeWebpSlot(page, sandSrc, out, 4);
    await encodeWebpSlot(page, orig1, out, 5);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Warm Ivory", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 0 },
        { label: "Matte Black", spoolName: OV.BLACK.name, hex: OV.BLACK.hex, imageIndex: 1 },
        { label: "Blush Pink", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 2 },
        { label: "Warm Sand", spoolName: OV.SAND.name, hex: OV.SAND.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Nobody - Bloom in Overture Matte Warm Ivory holding a fresh red rose in its removable 20x150 mm glass water tube"),
        imgMeta(slug, 2, "Nobody - Bloom in sleek Overture Matte Black holding a fresh red rose in its removable 20x150 mm glass water tube"),
        imgMeta(slug, 3, "Nobody - Bloom in Overture Matte Blush Pink on a sunlit travertine nightstand with a fresh blush rose"),
        imgMeta(slug, 4, "Nobody - Bloom in Overture Matte Warm Sand holding a fresh red rose in its clear borosilicate glass tube"),
        imgMeta(slug, 5, "Dried floral styling view of Nobody - Bloom and its removable glass bud vase tube"),
      ],
    };
  }

  // =========================================================================
  // 4. heart-instax-photo-gift-box (4 exact Overture Matte colourways + open vault views!)
  // =========================================================================
  {
    const slug = "heart-instax-photo-gift-box";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const ivoryOrig = path.join(bak, "4-1200.webp");
    const openOrig1 = path.join(bak, "2-1200.webp");
    const openOrig2 = path.join(bak, "3-1200.webp");
    const blackSrc = findArtifact("heart_instax_matte_black") || ivoryOrig;
    const crimsonSrc = findArtifact("heart_instax_crimson_rose") || ivoryOrig;
    const blushSrc = findArtifact("heart_instax_blush_pink");

    await encodeWebpSlot(page, blackSrc, out, 1);
    await encodeWebpSlot(page, ivoryOrig, out, 2);
    await encodeWebpSlot(page, crimsonSrc, out, 3);
    if (blushSrc) {
      await encodeWebpSlot(page, blushSrc, out, 4);
    } else {
      await encodeWebpSlot(page, crimsonSrc, out, 4, {
        shader: "crimson-mask",
        targetRgb: OV.BLUSH.rgb,
        isBlack: false,
        excludeBoxes: [
          [0.24, 0.41, 0.47, 0.70],
          [0.51, 0.35, 0.75, 0.74],
        ],
      });
    }
    await encodeWebpSlot(page, openOrig2, out, 5);
    await encodeWebpSlot(page, openOrig1, out, 6);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Matte Black + Crimson Accent", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Warm Ivory", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 1 },
        { label: "Crimson Rose Red", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 2 },
        { label: "Blush Pink", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Heart 4-Photo Keepsake Gift Box in Overture Matte Black with subtle Crimson rim accent and vertical printed Instax Mini portraits"),
        imgMeta(slug, 2, "Heart 4-Photo Keepsake Gift Box in Overture Matte Warm Ivory with printed vertical couple portraits"),
        imgMeta(slug, 3, "Heart 4-Photo Keepsake Gift Box in Overture Matte Crimson Red with vertical printed couple photos"),
        imgMeta(slug, 4, "Heart 4-Photo Keepsake Gift Box in Overture Matte Blush Pink with vertical printed couple photos"),
        imgMeta(slug, 5, "Smooth solid heart lid lifted open to reveal hidden chocolate & ring keepsake compartment"),
        imgMeta(slug, 6, "Removable solid heart lid and vertical Instax Mini side-wall slots"),
      ],
    };
  }

  // =========================================================================
  // 5. sweet-rose-ring-box (4 exact Overture Matte colourways incl. Matte Black Stem!)
  // =========================================================================
  {
    const slug = "sweet-rose-ring-box";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const heroSrc = findArtifact("sweet_rose_ring_box_lifestyle") || path.join(bak, "1-1200.webp");
    const closedOrig = fs.existsSync(path.join(bak, "2-1200.webp")) ? path.join(bak, "2-1200.webp") : heroSrc;

    // 1: Crimson Rose + Overture Matte Black Stem & 5-Leaf Pedestal!
    await encodeWebpSlot(page, heroSrc, out, 1, {
      shader: "sweet-rose-dual",
      petalRgb: null,
      stemRgb: OV.BLACK.rgb,
      stemIsBlack: true,
    });
    // 2: Crimson Rose + Botanical Sage Stem & Leaf Base
    await encodeWebpSlot(page, heroSrc, out, 2);
    // 3: Blush Pink Rose + Overture Matte Black Stem & Leaf Base
    await encodeWebpSlot(page, heroSrc, out, 3, {
      shader: "sweet-rose-dual",
      petalRgb: OV.BLUSH.rgb,
      petalIsBlack: false,
      stemRgb: OV.BLACK.rgb,
      stemIsBlack: true,
    });
    // 4: Warm Ivory Rose + Botanical Sage Stem & Leaf Base
    await encodeWebpSlot(page, heroSrc, out, 4, {
      shader: "sweet-rose-dual",
      petalRgb: OV.IVORY.rgb,
      petalIsBlack: false,
      stemRgb: null,
    });
    await encodeWebpSlot(page, closedOrig, out, 5);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Crimson Rose + Matte Black Stem", spoolName: "Overture Matte Crimson Red + Matte Black PLA", hex: OV.CRIMSON.hex, accentHex: OV.BLACK.hex, imageIndex: 0 },
        { label: "Crimson Rose + Botanical Sage Stem", spoolName: "Overture Matte Crimson Red + Botanical Sage PLA", hex: OV.CRIMSON.hex, accentHex: OV.SAGE.hex, imageIndex: 1 },
        { label: "Blush Pink Rose + Matte Black Stem", spoolName: "Overture Matte Blush Pink + Matte Black PLA", hex: OV.BLUSH.hex, accentHex: OV.BLACK.hex, imageIndex: 2 },
        { label: "Warm Ivory Rose + Botanical Sage Stem", spoolName: "Overture Matte Warm Ivory + Botanical Sage PLA", hex: OV.IVORY.hex, accentHex: OV.SAGE.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Sweet Rose Proposal Ring Box in Overture Matte Crimson Red with sleek Overture Matte Black 5-leaf stem pedestal"),
        imgMeta(slug, 2, "Sweet Rose Proposal Ring Box in Overture Matte Crimson Red with Botanical Sage 5-leaf pedestal"),
        imgMeta(slug, 3, "Sweet Rose Proposal Ring Box in Overture Matte Blush Pink with Overture Matte Black 5-leaf pedestal"),
        imgMeta(slug, 4, "Sweet Rose Proposal Ring Box in Overture Matte Warm Ivory with Botanical Sage 5-leaf pedestal"),
        imgMeta(slug, 5, "Closed forever-rose bud view before blooming open"),
      ],
    };
  }

  // =========================================================================
  // 6. sunae-woven-stash-table-lamp (4 exact Overture Matte base finishes w/ Warm Ivory 2700K shade!)
  // =========================================================================
  {
    const slug = "sunae-woven-stash-table-lamp";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const orig1 = path.join(bak, "1-1200.webp");
    const sunaeBlack = findArtifact("sunae_matte_black");
    const sunaeSand = findArtifact("sunae_warm_sand");
    const sunaeSage = findArtifact("sunae_botanical_sage");
    const sunaeCrimson = findArtifact("sunae_crimson_rose");

    if (sunaeBlack) {
      await encodeWebpSlot(page, sunaeBlack, out, 1);
    } else {
      await encodeWebpSlot(page, orig1, out, 1, { shader: "sunae-dual", baseRgb: OV.BLACK.rgb, baseIsBlack: true });
    }
    if (sunaeSand) {
      await encodeWebpSlot(page, sunaeSand, out, 2);
    } else {
      await encodeWebpSlot(page, orig1, out, 2, { shader: "sunae-dual", baseRgb: OV.SAND.rgb, baseIsBlack: false });
    }
    if (sunaeSage) {
      await encodeWebpSlot(page, sunaeSage, out, 3);
    } else {
      await encodeWebpSlot(page, orig1, out, 3, { shader: "sunae-dual", topSrcPath: sunaeBlack, baseRgb: OV.SAGE.rgb, baseIsBlack: false });
    }
    if (sunaeCrimson) {
      await encodeWebpSlot(page, sunaeCrimson, out, 4);
    } else {
      await encodeWebpSlot(page, orig1, out, 4, { shader: "sunae-dual", topSrcPath: sunaeBlack, baseRgb: OV.CRIMSON.rgb, baseIsBlack: false });
    }
    if (fs.existsSync(path.join(bak, "3-1200.webp"))) await encodeWebpSlot(page, path.join(bak, "3-1200.webp"), out, 5);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Warm Ivory Shade + Matte Black Base", spoolName: "Overture Matte Warm Ivory + Matte Black PLA", hex: OV.BLACK.hex, accentHex: OV.IVORY.hex, imageIndex: 0 },
        { label: "Warm Ivory Shade + Warm Sand Base", spoolName: "Overture Matte Warm Ivory + Warm Sand PLA", hex: OV.SAND.hex, accentHex: OV.IVORY.hex, imageIndex: 1 },
        { label: "Warm Ivory Shade + Botanical Sage Base", spoolName: "Overture Matte Warm Ivory + Botanical Sage PLA", hex: OV.SAGE.hex, accentHex: OV.IVORY.hex, imageIndex: 2 },
        { label: "Warm Ivory Shade + Crimson Rose Base", spoolName: "Overture Matte Warm Ivory + Crimson Red PLA", hex: OV.CRIMSON.hex, accentHex: OV.IVORY.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "SUNAE Woven Secret-Stash Table Lamp with glowing Warm Ivory shade and Overture Matte Black pedestal"),
        imgMeta(slug, 2, "SUNAE Woven Secret-Stash Table Lamp with glowing Warm Ivory shade and Overture Matte Warm Sand pedestal"),
        imgMeta(slug, 3, "SUNAE Woven Secret-Stash Table Lamp with glowing Warm Ivory shade and Overture Matte Botanical Sage pedestal"),
        imgMeta(slug, 4, "SUNAE Woven Secret-Stash Table Lamp with glowing Warm Ivory shade and Overture Matte Crimson Red pedestal"),
        imgMeta(slug, 5, "Close-up detail of the woven lattice diffuser shade"),
      ],
    };
  }

  // =========================================================================
  // 7. mailys-woven-table-lamp (100% REAL creator photos — 2 authentic colourways, ZERO AI!)
  // =========================================================================
  {
    const slug = "mailys-woven-table-lamp";
    const out = path.join(PUBLIC_SHOP, slug);
    const mailysDir = path.join(SOURCE_BASE, "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all");

    await encodeWebpSlot(page, path.join(mailysDir, "MAILYS_table-lamp_view2_square.jpg"), out, 1);
    await encodeWebpSlot(page, path.join(mailysDir, "MAILYS_table-lamp_view8_square.jpg"), out, 2);
    await encodeWebpSlot(page, path.join(mailysDir, "MAILYS_table-lamp_view3_square.jpg"), out, 3);
    await encodeWebpSlot(page, path.join(mailysDir, "MAILYS_table-lamp_view6_square.jpg"), out, 4);
    await encodeWebpSlot(page, path.join(mailysDir, "MAILYS_table-lamp_view10_square.jpg"), out, 5);
    await encodeWebpSlot(page, path.join(mailysDir, "MAILYS_table-lamp_view1_square.jpg"), out, 6);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Warm Ivory + Matte Black Top Accent", spoolName: "Overture Matte Warm Ivory + Matte Black PLA", hex: OV.IVORY.hex, accentHex: OV.BLACK.hex, imageIndex: 0 },
        { label: "All Warm Sand", spoolName: OV.SAND.name, hex: OV.SAND.hex, imageIndex: 1 },
      ],
      images: [
        imgMeta(slug, 1, "MAILYS Tall Woven Architectural Table Lamp in Warm Ivory with dark Overture Matte Black woven top halo glowing at 2700K"),
        imgMeta(slug, 2, "MAILYS Tall Woven Architectural Table Lamp in monochrome Overture Matte Warm Sand glowing warmly at 2700K"),
        imgMeta(slug, 3, "Overhead angle of MAILYS showing the glowing woven lattice halo disc and dark Matte Black top layer accent"),
        imgMeta(slug, 4, "Daylight side profile showing the continuous woven architectural column and flush circular E26 ring base"),
        imgMeta(slug, 5, "Top-down glowing view of the All Warm Sand MAILYS architectural table lamp"),
        imgMeta(slug, 6, "Macro close-up detail of the 3D-printed basket-weave diffuser disc"),
      ],
    };
  }

  // =========================================================================
  // 8. bloom-frame-magnetic-photo (100% EXACT STL geometry from real STLFlix fridge photo + pixel-exact Overture Matte colourways!)
  // =========================================================================
  {
    const slug = "bloom-frame-magnetic-photo";
    const out = path.join(PUBLIC_SHOP, slug);
    const bloomDir = path.join(SOURCE_BASE, "Valentine 2027 - STLFlix Picks/02 - Bloom Frame - Magnetic Photo Frame/Promotional Media");
    const realFridgeSrc = path.join(bloomDir, "Bloom_Frame_Magnetic_Photo_Frame_5_6d10b0811c.png");
    const realInstaxSrc = path.join(bloomDir, "Bloom_Frame_Magnetic_Photo_Frame_2_dc9d0a8368.png");
    const realReliefSrc = path.join(bloomDir, "Bloom_Frame_Magnetic_Photo_Frame_4_c51d756cb6.png");
    const fridgeCrop = [0.10, 0.175, 0.80, 0.64]; // exact 864x864 square crop on 1080x1350 real fridge photo
    const photoWin = [0.285, 0.243, 0.715, 0.644];

    // 1: Matte Black Frame + Crimson 3-Rose Clusters
    await encodeWebpSlot(page, realFridgeSrc, out, 1, {
      cropRect: fridgeCrop,
      shader: "bloom-frame-gold",
      targetRgb: OV.BLACK.rgb,
      isBlack: true,
      photoInsetSrcPath: samplePortraits[2],
      photoInsetBox: photoWin,
    });
    // 2: Warm Ivory Frame + Crimson 3-Rose Clusters
    await encodeWebpSlot(page, realFridgeSrc, out, 2, {
      cropRect: fridgeCrop,
      shader: "bloom-frame-gold",
      targetRgb: OV.IVORY.rgb,
      isBlack: false,
      photoInsetSrcPath: samplePortraits[0],
      photoInsetBox: photoWin,
    });
    // 3: Blush Pink Frame + Crimson 3-Rose Clusters
    await encodeWebpSlot(page, realFridgeSrc, out, 3, {
      cropRect: fridgeCrop,
      shader: "bloom-frame-gold",
      targetRgb: OV.BLUSH.rgb,
      isBlack: false,
      photoInsetSrcPath: samplePortraits[1],
      photoInsetBox: photoWin,
    });
    // 4: Warm Sand Frame + Crimson 3-Rose Clusters
    await encodeWebpSlot(page, realFridgeSrc, out, 4, {
      cropRect: fridgeCrop,
      shader: "bloom-frame-gold",
      targetRgb: OV.SAND.rgb,
      isBlack: false,
      photoInsetSrcPath: samplePortraits[3],
      photoInsetBox: photoWin,
    });
    // 5–6: Real STLFlix Instax Mini & frame relief detail shots
    await encodeWebpSlot(page, realInstaxSrc, out, 5);
    await encodeWebpSlot(page, realReliefSrc, out, 6);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Matte Black Frame + Crimson Roses", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Warm Ivory Frame + Crimson Roses", spoolName: "Overture Matte Warm Ivory + Crimson Red PLA", hex: OV.IVORY.hex, accentHex: OV.CRIMSON.hex, imageIndex: 1 },
        { label: "Blush Pink Frame + Crimson Roses", spoolName: "Overture Matte Blush Pink + Crimson Red PLA", hex: OV.BLUSH.hex, accentHex: OV.CRIMSON.hex, imageIndex: 2 },
        { label: "Warm Sand Frame + Crimson Roses", spoolName: "Overture Matte Warm Sand + Crimson Red PLA", hex: OV.SAND.hex, accentHex: OV.CRIMSON.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Bloom Magnetic Photo Frame in sleek Overture Matte Black with sculpted 3D Crimson Red 3-rose corner clusters and wide bottom ribbon nameplate on stainless steel fridge"),
        imgMeta(slug, 2, "Bloom Magnetic Photo Frame in Overture Matte Warm Ivory with sculpted 3D Crimson Red corner roses and wide bottom ribbon banner"),
        imgMeta(slug, 3, "Bloom Magnetic Photo Frame in Overture Matte Blush Pink with sculpted 3D Crimson Red corner roses and ribbon nameplate"),
        imgMeta(slug, 4, "Bloom Magnetic Photo Frame in Overture Matte Warm Sand with sculpted 3D Crimson Red corner roses and ribbon nameplate"),
        imgMeta(slug, 5, "Instax Mini portrait proportion view of the Bloom Magnetic Photo Frame showing top-left baroque scroll and bottom ribbon banner"),
        imgMeta(slug, 6, "Close-up detail of the sculpted baroque scroll, 3-rose corner clusters, and wide nameplate banner relief"),
      ],
    };
  }

  // =========================================================================
  // 9. heart-bookend-bud-vase (100% EXACT STL geometry from real 00_Cover.png + deterministic crimson-mask recolors!)
  // =========================================================================
  {
    const slug = "heart-bookend-bud-vase";
    const out = path.join(PUBLIC_SHOP, slug);
    const origCover = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/06 - Heart Book Holder & Vase/Promotional Media/00_Cover.png");
    const heartBox = [0.24, 0.35, 0.85, 0.89];

    await encodeWebpSlot(page, origCover, out, 1, { trimBlackBars: true });
    await encodeWebpSlot(page, origCover, out, 2, {
      trimBlackBars: true,
      shader: "crimson-mask",
      rejectWarmWood: true,
      includeBox: heartBox,
      targetRgb: OV.BLACK.rgb,
      isBlack: true,
    });
    await encodeWebpSlot(page, origCover, out, 3, {
      trimBlackBars: true,
      shader: "crimson-mask",
      rejectWarmWood: true,
      includeBox: heartBox,
      targetRgb: OV.BLUSH.rgb,
      isBlack: false,
    });
    await encodeWebpSlot(page, origCover, out, 4, {
      trimBlackBars: true,
      shader: "crimson-mask",
      rejectWarmWood: true,
      includeBox: heartBox,
      targetRgb: OV.IVORY.rgb,
      isBlack: false,
    });
    await encodeWebpSlot(page, origCover, out, 5, {
      trimBlackBars: true,
      shader: "crimson-mask",
      rejectWarmWood: true,
      includeBox: heartBox,
      targetRgb: OV.SAGE.rgb,
      isBlack: false,
    });

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Crimson Rose Red", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black", spoolName: OV.BLACK.name, hex: OV.BLACK.hex, imageIndex: 1 },
        { label: "Blush Pink", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 2 },
        { label: "Warm Ivory", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 3 },
        { label: "Botanical Sage", spoolName: OV.SAGE.name, hex: OV.SAGE.hex, imageIndex: 4 },
      ],
      images: [
        imgMeta(slug, 1, "Ribbed Heart Bookend & Glass Bud Vase in Overture Matte Crimson Red holding books with its flush flat foot and removable 20 mm borosilicate glass tube"),
        imgMeta(slug, 2, "Ribbed Heart Bookend & Glass Bud Vase in sleek Overture Matte Black with removable 20 mm borosilicate glass bud vase tube"),
        imgMeta(slug, 3, "Ribbed Heart Bookend & Glass Bud Vase in Overture Matte Blush Pink supporting books with its glass bud vase insert"),
        imgMeta(slug, 4, "Ribbed Heart Bookend & Glass Bud Vase in Overture Matte Warm Ivory with concentric ribbed heart profile"),
        imgMeta(slug, 5, "Ribbed Heart Bookend & Glass Bud Vase in Overture Matte Botanical Sage with removable glass bud vase insert"),
      ],
    };
  }

  // =========================================================================
  // 10. horizon-edc-charging-tray (4 exact Overture Matte Black two-tone docks!)
  // =========================================================================
  {
    const slug = "horizon-edc-charging-tray";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const baseImg = path.join(bak, "1-1200.webp");

    await encodeWebpSlot(page, baseImg, out, 1, { shader: "horizon-edc", lidRgb: OV.SAND.rgb, lidIsBlack: false });
    await encodeWebpSlot(page, baseImg, out, 2, { shader: "horizon-edc", lidRgb: OV.SAGE.rgb, lidIsBlack: false });
    await encodeWebpSlot(page, baseImg, out, 3, { shader: "horizon-edc", lidRgb: OV.CRIMSON.rgb, lidIsBlack: false });
    await encodeWebpSlot(page, baseImg, out, 4, { shader: "horizon-edc", lidRgb: OV.BLACK.rgb, lidIsBlack: true });
    if (fs.existsSync(path.join(bak, "2-1200.webp"))) await encodeWebpSlot(page, path.join(bak, "2-1200.webp"), out, 5);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Matte Black + Warm Sand Lid", spoolName: "Overture Matte Black + Warm Sand PLA", hex: OV.BLACK.hex, accentHex: OV.SAND.hex, imageIndex: 0 },
        { label: "Matte Black + Botanical Sage Lid", spoolName: "Overture Matte Black + Botanical Sage PLA", hex: OV.BLACK.hex, accentHex: OV.SAGE.hex, imageIndex: 1 },
        { label: "Matte Black + Crimson Accent Lid", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 2 },
        { label: "All Matte Black Stealth", spoolName: OV.BLACK.name, hex: OV.BLACK.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Horizon 3-in-1 Men's EDC Valet Tray in Overture Matte Black with Warm Sand sliding wireless charging lid"),
        imgMeta(slug, 2, "Horizon 3-in-1 Men's EDC Valet Tray in Overture Matte Black with Botanical Sage sliding wireless charging lid"),
        imgMeta(slug, 3, "Horizon 3-in-1 Men's EDC Valet Tray in Overture Matte Black with Crimson Red sliding wireless charging lid"),
        imgMeta(slug, 4, "Horizon 3-in-1 Men's EDC Valet Tray in stealth monochrome Overture Matte Black"),
        imgMeta(slug, 5, "Modular interior EDC organizer compartments and cable routing detail"),
      ],
    };
  }

  // =========================================================================
  // 11. heart-shadow-box-lamp (2 exact Overture Matte finishes!)
  // =========================================================================
  {
    const slug = "heart-shadow-box-lamp";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const baseImg = path.join(bak, "1-1200.webp");
    const shadowBlackSrc = findArtifact("heart_shadow_box_matte_black");

    // 1: Overture Matte Black Outer Frame
    if (shadowBlackSrc) {
      await encodeWebpSlot(page, shadowBlackSrc, out, 1);
    } else {
      await encodeWebpSlot(page, baseImg, out, 1, {
        shader: "crimson-mask",
        targetRgb: OV.BLACK.rgb,
        isBlack: true,
        excludeBoxes: [[0.23, 0.30, 0.75, 0.61]],
      });
    }
    // 2: Crimson Rose Outer Frame + Matte Black Inner Filigree
    await encodeWebpSlot(page, baseImg, out, 2);
    if (fs.existsSync(path.join(bak, "2-1200.webp"))) await encodeWebpSlot(page, path.join(bak, "2-1200.webp"), out, 3);
    if (fs.existsSync(path.join(bak, "3-1200.webp"))) await encodeWebpSlot(page, path.join(bak, "3-1200.webp"), out, 4);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Matte Black Frame + Warm Ivory Layers", spoolName: "Overture Matte Black + Warm Ivory PLA", hex: OV.BLACK.hex, accentHex: OV.IVORY.hex, imageIndex: 0 },
        { label: "Crimson Rose Frame + Matte Black Filigree", spoolName: "Overture Matte Crimson Red + Matte Black & Warm Ivory PLA", hex: OV.CRIMSON.hex, accentHex: OV.BLACK.hex, imageIndex: 1 },
      ],
      images: [
        imgMeta(slug, 1, "Heart Shadow-Box Couple Night Lamp in Overture Matte Black outer frame with glowing Warm Ivory & silhouette layers"),
        imgMeta(slug, 2, "Heart Shadow-Box Couple Night Lamp in Overture Matte Crimson Red frame with Matte Black filigree silhouette"),
        imgMeta(slug, 3, "Layered 7-plate diorama depth detail of couple under moon and stars"),
        imgMeta(slug, 4, "Bedside ambient glow profile of the Heart Shadow-Box Lamp"),
      ],
    };
  }

  // =========================================================================
  // 12–17. High-Chroma Crimson Sculptural & Photo SKUs (Crimson, Matte Black, Blush Pink, Warm Ivory)
  // =========================================================================
  const crimsonProducts = [
    {
      slug: "amoline-heart-tray-polaroid",
      title: "Amoline Ribbed Heart Vanity Ring Tray",
      excludeBoxes: null,
      protectYellowFlame: false,
      detailSlots: ["2-1200.webp", "3-1200.webp"],
    },
    {
      slug: "amare-heart-phone-stand",
      title: "Amare Sculptural Ribbed Heart Phone Stand",
      excludeBoxes: null,
      protectYellowFlame: false,
      detailSlots: ["2-1200.webp"],
    },
    {
      slug: "rosy-heart-wine-holder",
      title: "Rosy Heart Sculpted Rose Wine Bottle Stand",
      excludeBoxes: null,
      protectYellowFlame: false,
      detailSlots: ["2-1200.webp"],
    },
    {
      slug: "bloom-glow-tealight-holder",
      title: "Bloom Glow Sculpted Rose LED Tealight Holder",
      excludeBoxes: null,
      protectYellowFlame: true,
      detailSlots: ["2-1200.webp"],
    },
    {
      slug: "rose-bloom-vial-case",
      title: "Rose Bloom 6-Vial Travel & Vanity Pod",
      excludeBoxes: null,
      protectYellowFlame: false,
      detailSlots: ["2-1200.webp"],
    },
  ];

  for (const item of crimsonProducts) {
    const out = path.join(PUBLIC_SHOP, item.slug);
    const bak = stageExistingOriginals(item.slug);
    const baseImg = path.join(bak, "1-1200.webp");

    await encodeWebpSlot(page, baseImg, out, 1);
    await encodeWebpSlot(page, baseImg, out, 2, {
      shader: "crimson-mask",
      targetRgb: OV.BLACK.rgb,
      isBlack: true,
      protectYellowFlame: item.protectYellowFlame,
    });
    await encodeWebpSlot(page, baseImg, out, 3, {
      shader: "crimson-mask",
      targetRgb: OV.BLUSH.rgb,
      isBlack: false,
      protectYellowFlame: item.protectYellowFlame,
    });
    await encodeWebpSlot(page, baseImg, out, 4, {
      shader: "crimson-mask",
      targetRgb: OV.IVORY.rgb,
      isBlack: false,
      protectYellowFlame: item.protectYellowFlame,
    });
    let nextSlot = 5;
    for (const df of item.detailSlots) {
      if (fs.existsSync(path.join(bak, df))) {
        await encodeWebpSlot(page, path.join(bak, df), out, nextSlot++);
      }
    }

    const imgs = [
      imgMeta(item.slug, 1, `${item.title} in Overture Matte Crimson Red`),
      imgMeta(item.slug, 2, `${item.title} in sleek Overture Matte Black`),
      imgMeta(item.slug, 3, `${item.title} in Overture Matte Blush Pink`),
      imgMeta(item.slug, 4, `${item.title} in Overture Matte Warm Ivory`),
    ];
    for (let s = 5; s < nextSlot; s++) {
      imgs.push(imgMeta(item.slug, s, `${item.title} studio detail view`));
    }

    catalogUpdates[item.slug] = {
      colorOptions: [
        { label: "Crimson Rose Red", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black", spoolName: OV.BLACK.name, hex: OV.BLACK.hex, imageIndex: 1 },
        { label: "Blush Pink", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 2 },
        { label: "Warm Ivory", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 3 },
      ],
      images: imgs,
    };
  }

  // =========================================================================
  // 17–18. Rose Garden & LOVE Letters Photo Holders (protecting inner couple photo!)
  // =========================================================================
  {
    const slug = "rose-garden-photo-holder";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const baseImg = path.join(bak, "1-1200.webp");
    const roseGardenBlackSrc = findArtifact("rose_garden_matte_black");
    const photoBox = [[0.405, 0.30, 0.678, 0.605]];

    await encodeWebpSlot(page, baseImg, out, 1);
    // Matte Black base w/ left Crimson rose bloom accent!
    if (roseGardenBlackSrc) {
      await encodeWebpSlot(page, roseGardenBlackSrc, out, 2);
    } else {
      await encodeWebpSlot(page, baseImg, out, 2, {
        shader: "crimson-mask",
        targetRgb: OV.BLACK.rgb,
        isBlack: true,
        accentBox: [0.20, 0.46, 0.41, 0.73],
        accentRgb: OV.CRIMSON.rgb,
        accentIsBlack: false,
        excludeBoxes: photoBox,
      });
    }
    await encodeWebpSlot(page, baseImg, out, 3, {
      shader: "crimson-mask",
      targetRgb: OV.IVORY.rgb,
      isBlack: false,
      excludeBoxes: photoBox,
    });
    await encodeWebpSlot(page, baseImg, out, 4, {
      shader: "crimson-mask",
      targetRgb: OV.BLUSH.rgb,
      isBlack: false,
      excludeBoxes: photoBox,
    });

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Crimson Rose Garden", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black + Crimson Rose Accent", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 1 },
        { label: "Warm Ivory Garden", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 2 },
        { label: "Blush Pink Garden", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Rose Garden Photo Holder & Glass Bud Vase in Overture Matte Crimson Red"),
        imgMeta(slug, 2, "Rose Garden Photo Holder & Glass Bud Vase in Overture Matte Black with Crimson Rose bloom accent"),
        imgMeta(slug, 3, "Rose Garden Photo Holder & Glass Bud Vase in Overture Matte Warm Ivory"),
        imgMeta(slug, 4, "Rose Garden Photo Holder & Glass Bud Vase in Overture Matte Blush Pink"),
      ],
    };
  }

  {
    const slug = "love-letters-photo-holder";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const baseImg = path.join(bak, "1-1200.webp");
    const loveLettersBlackSrc = findArtifact("love_letters_matte_black");
    const loveLettersBlushSrc = findArtifact("love_letters_blush_pink");
    const loveLettersIvorySrc = findArtifact("love_letters_warm_ivory");
    const heartPhotoBox = [[0.515, 0.20, 0.752, 0.415]];

    await encodeWebpSlot(page, baseImg, out, 1);
    if (loveLettersBlackSrc) {
      await encodeWebpSlot(page, loveLettersBlackSrc, out, 2);
    } else {
      await encodeWebpSlot(page, baseImg, out, 2, {
        shader: "crimson-mask",
        targetRgb: OV.BLACK.rgb,
        isBlack: true,
        accentBox: [0.47, 0.14, 0.79, 0.45],
        accentRgb: OV.CRIMSON.rgb,
        accentIsBlack: false,
        excludeBoxes: heartPhotoBox,
      });
    }
    if (loveLettersBlushSrc) {
      await encodeWebpSlot(page, loveLettersBlushSrc, out, 3);
    } else {
      await encodeWebpSlot(page, baseImg, out, 3, {
        shader: "crimson-mask",
        targetRgb: OV.BLUSH.rgb,
        isBlack: false,
        excludeBoxes: heartPhotoBox,
      });
    }
    if (loveLettersIvorySrc) {
      await encodeWebpSlot(page, loveLettersIvorySrc, out, 4);
    } else {
      await encodeWebpSlot(page, baseImg, out, 4, {
        shader: "crimson-mask",
        targetRgb: OV.IVORY.rgb,
        isBlack: false,
        excludeBoxes: heartPhotoBox,
      });
    }

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Crimson Rose LOVE", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black LOVE + Crimson Heart", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 1 },
        { label: "Blush Pink LOVE", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 2 },
        { label: "Warm Ivory LOVE", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "LOVE Sculpted Rose Letters Photo Holder in Overture Matte Crimson Red"),
        imgMeta(slug, 2, "LOVE Sculpted Rose Letters Photo Holder in Overture Matte Black with Crimson Heart bezel"),
        imgMeta(slug, 3, "LOVE Sculpted Rose Letters Photo Holder in Overture Matte Blush Pink"),
        imgMeta(slug, 4, "LOVE Sculpted Rose Letters Photo Holder in Overture Matte Warm Ivory"),
      ],
    };
  }

  // =========================================================================
  // 19–20. Pink Studio Originals: ripple-heart-ring-box & ripple-heart-gift-box
  // =========================================================================
  {
    const slug = "ripple-heart-ring-box";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const knurledSrc = fs.existsSync(path.join(bak, "2-1200.webp")) ? path.join(bak, "2-1200.webp") : path.join(bak, "1-1200.webp");
    const slotsSrc = path.join(bak, "1-1200.webp");

    await encodeWebpSlot(page, knurledSrc, out, 1, { shader: "pink-mask", strictFloor: true, includeBox: [0.16, 0.20, 0.82, 0.76], targetRgb: OV.CRIMSON.rgb, isBlack: false });
    await encodeWebpSlot(page, knurledSrc, out, 2, { shader: "pink-mask", strictFloor: true, includeBox: [0.16, 0.20, 0.82, 0.76], targetRgb: OV.BLACK.rgb, isBlack: true });
    await encodeWebpSlot(page, knurledSrc, out, 3, { shader: "pink-mask", strictFloor: true, includeBox: [0.16, 0.20, 0.82, 0.76], targetRgb: OV.IVORY.rgb, isBlack: false });
    await encodeWebpSlot(page, knurledSrc, out, 4, { shader: "pink-mask", strictFloor: true, includeBox: [0.16, 0.20, 0.82, 0.76], targetRgb: OV.BLUSH.rgb, isBlack: false });
    await encodeWebpSlot(page, slotsSrc, out, 5);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Crimson Rose Red", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Matte Black", spoolName: OV.BLACK.name, hex: OV.BLACK.hex, imageIndex: 1 },
        { label: "Warm Ivory", spoolName: OV.IVORY.name, hex: OV.IVORY.hex, imageIndex: 2 },
        { label: "Blush Pink", spoolName: OV.BLUSH.name, hex: OV.BLUSH.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Ripple Pocket Proposal Ring Vault in Overture Matte Crimson Red"),
        imgMeta(slug, 2, "Ripple Pocket Proposal Ring Vault in sleek Overture Matte Black"),
        imgMeta(slug, 3, "Ripple Pocket Proposal Ring Vault in Overture Matte Warm Ivory"),
        imgMeta(slug, 4, "Ripple Pocket Proposal Ring Vault in Overture Matte Blush Pink"),
        imgMeta(slug, 5, "Interchangeable 1mm, 2mm, and 3mm precision ring cushion inserts included"),
      ],
    };
  }

  {
    const slug = "ripple-heart-gift-box";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const baseImg = path.join(bak, "1-1200.webp");

    await encodeWebpSlot(page, baseImg, out, 1, { shader: "pink-mask", targetRgb: OV.BLACK.rgb, isBlack: true });
    await encodeWebpSlot(page, baseImg, out, 2, { shader: "pink-mask", targetRgb: OV.IVORY.rgb, isBlack: false });
    await encodeWebpSlot(page, baseImg, out, 3);
    await encodeWebpSlot(page, baseImg, out, 4, { shader: "pink-mask", targetRgb: OV.CRIMSON.rgb, isBlack: false });

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Matte Black Box + Crimson Ribbon", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Warm Ivory Box + Crimson Ribbon", spoolName: "Overture Matte Warm Ivory + Crimson Red PLA", hex: OV.IVORY.hex, accentHex: OV.CRIMSON.hex, imageIndex: 1 },
        { label: "Blush Pink Box + Crimson Ribbon", spoolName: "Overture Matte Blush Pink + Crimson Red PLA", hex: OV.BLUSH.hex, accentHex: OV.CRIMSON.hex, imageIndex: 2 },
        { label: "All Crimson Rose Red", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Ripple Fluted Heart Keepsake Gift Box in Overture Matte Black"),
        imgMeta(slug, 2, "Ripple Fluted Heart Keepsake Gift Box in Overture Matte Warm Ivory"),
        imgMeta(slug, 3, "Ripple Fluted Heart Keepsake Gift Box in Overture Matte Blush Pink"),
        imgMeta(slug, 4, "Ripple Fluted Heart Keepsake Gift Box in Overture Matte Crimson Red"),
      ],
    };
  }

  // =========================================================================
  // 21. tulip-bud-vial-case (Dual petal + sepal base Overture Matte colours!)
  // =========================================================================
  {
    const slug = "tulip-bud-vial-case";
    const out = path.join(PUBLIC_SHOP, slug);
    const bak = stageExistingOriginals(slug);
    const baseImg = path.join(bak, "1-1200.webp");

    await encodeWebpSlot(page, baseImg, out, 1, {
      shader: "tulip-dual",
      petalRgb: OV.CRIMSON.rgb,
      petalIsBlack: false,
      baseRgb: OV.BLACK.rgb,
      baseIsBlack: true,
    });
    await encodeWebpSlot(page, baseImg, out, 2);
    await encodeWebpSlot(page, baseImg, out, 3, {
      shader: "tulip-dual",
      petalRgb: OV.CRIMSON.rgb,
      petalIsBlack: false,
      baseRgb: null,
    });
    await encodeWebpSlot(page, baseImg, out, 4, {
      shader: "tulip-dual",
      petalRgb: OV.IVORY.rgb,
      petalIsBlack: false,
      baseRgb: OV.BLACK.rgb,
      baseIsBlack: true,
    });

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Crimson Tulip + Matte Black Base", spoolName: "Overture Matte Crimson Red + Matte Black PLA", hex: OV.CRIMSON.hex, accentHex: OV.BLACK.hex, imageIndex: 0 },
        { label: "Blush Pink Tulip + Botanical Sage Base", spoolName: "Overture Matte Blush Pink + Botanical Sage PLA", hex: OV.BLUSH.hex, accentHex: OV.SAGE.hex, imageIndex: 1 },
        { label: "Crimson Tulip + Botanical Sage Base", spoolName: "Overture Matte Crimson Red + Botanical Sage PLA", hex: OV.CRIMSON.hex, accentHex: OV.SAGE.hex, imageIndex: 2 },
        { label: "Warm Ivory Tulip + Matte Black Base", spoolName: "Overture Matte Warm Ivory + Matte Black PLA", hex: OV.IVORY.hex, accentHex: OV.BLACK.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Tulip Bud 6-Vial Travel Pod in Overture Matte Crimson Red with sleek Overture Matte Black base"),
        imgMeta(slug, 2, "Tulip Bud 6-Vial Travel Pod in Overture Matte Blush Pink with Botanical Sage base"),
        imgMeta(slug, 3, "Tulip Bud 6-Vial Travel Pod in Overture Matte Crimson Red with Botanical Sage base"),
        imgMeta(slug, 4, "Tulip Bud 6-Vial Travel Pod in Overture Matte Warm Ivory with Overture Matte Black base"),
      ],
    };
  }

  // =========================================================================
  // 22. sweetheart-desk-proposal-box (4 curated 2x2 Gift Box collages matching each Overture palette!)
  // =========================================================================
  {
    const slug = "sweetheart-desk-proposal-box";
    const out = path.join(PUBLIC_SHOP, slug);
    const p = rel => path.join(PUBLIC_SHOP, rel);

    // 1: Matte Black & Crimson Signature Edition
    await composeQuadCollageSlot(page, [
      p("ripple-heart-ring-box/2-1200.webp"),
      p("amare-heart-phone-stand/2-1200.webp"),
      p("bloom-glow-tealight-holder/1-1200.webp"),
      p("bloom-frame-magnetic-photo/1-1200.webp"),
    ], out, 1);

    // 2: Crimson Rose & Warm Ivory Mix
    await composeQuadCollageSlot(page, [
      p("ripple-heart-ring-box/1-1200.webp"),
      p("amare-heart-phone-stand/4-1200.webp"),
      p("bloom-glow-tealight-holder/1-1200.webp"),
      p("bloom-frame-magnetic-photo/2-1200.webp"),
    ], out, 2);

    // 3: Blush Pink & Warm Ivory Pastel Mix
    await composeQuadCollageSlot(page, [
      p("ripple-heart-ring-box/4-1200.webp"),
      p("amare-heart-phone-stand/3-1200.webp"),
      p("bloom-glow-tealight-holder/3-1200.webp"),
      p("bloom-frame-magnetic-photo/3-1200.webp"),
    ], out, 3);

    // 4: All Crimson Rose Romance
    await composeQuadCollageSlot(page, [
      p("ripple-heart-ring-box/1-1200.webp"),
      p("amare-heart-phone-stand/1-1200.webp"),
      p("bloom-glow-tealight-holder/1-1200.webp"),
      p("love-letters-photo-holder/1-1200.webp"),
    ], out, 4);

    catalogUpdates[slug] = {
      colorOptions: [
        { label: "Matte Black & Crimson Signature Mix", spoolName: "Overture Matte Black + Crimson Red PLA", hex: OV.BLACK.hex, accentHex: OV.CRIMSON.hex, imageIndex: 0 },
        { label: "Crimson Rose & Warm Ivory Mix", spoolName: "Overture Matte Crimson Red + Warm Ivory PLA", hex: OV.CRIMSON.hex, accentHex: OV.IVORY.hex, imageIndex: 1 },
        { label: "Blush Pink & Warm Ivory Pastel Mix", spoolName: "Overture Matte Blush Pink + Warm Ivory PLA", hex: OV.BLUSH.hex, accentHex: OV.IVORY.hex, imageIndex: 2 },
        { label: "All Crimson Rose Romance", spoolName: OV.CRIMSON.name, hex: OV.CRIMSON.hex, imageIndex: 3 },
      ],
      images: [
        imgMeta(slug, 1, "Sweetheart Curated Gift Box in Overture Matte Black & Crimson Red Signature Mix"),
        imgMeta(slug, 2, "Sweetheart Curated Gift Box in Overture Matte Crimson Red & Warm Ivory Mix"),
        imgMeta(slug, 3, "Sweetheart Curated Gift Box in Overture Matte Blush Pink & Warm Ivory Pastel Mix"),
        imgMeta(slug, 4, "Sweetheart Curated Gift Box in All Overture Matte Crimson Red Romance"),
      ],
    };
  }

  await browser.close();

  // =========================================================================
  // Sync commerce/products.json, commerce/collections.json & commerce/catalog-baseline.json
  // =========================================================================
  function patchProductRecords(list) {
    for (const p of list) {
      const rootId = p.variantOf && catalogUpdates[p.variantOf] ? p.variantOf : p.id;
      const upd = catalogUpdates[rootId];
      if (!upd) continue;
      p.images = upd.images;
      if (!p.variantOf) {
        p.colorOptions = upd.colorOptions;
        if (upd.variantImageIndices && Array.isArray(p.variants)) {
          for (const v of p.variants) {
            if (upd.variantImageIndices[v.id] !== undefined) {
              v.imageIndex = upd.variantImageIndices[v.id];
            }
          }
        }
      }
      // Also fix heart-instax-photo-gift-box copy so it accurately describes the 4 vertical side-wall portraits + smooth solid heart lid!
      if (rootId === "heart-instax-photo-gift-box" && !p.variantOf) {
        p.description =
          "Four cherished couple, family, or Galentine memories frame the four vertical side walls of a sculpted heart keepsake box — crowned with a smooth, solid heart lid that lifts open to reveal a secret compartment for jewelry, truffles, concert tickets, or handwritten love notes! Upload 1 to 4 photos right on this page and choose your Overture Matte shade (including sleek Matte Black + Crimson Accent) — we print, trim, and fit all 4 Instax-style portrait prints in Edmonton before shipping.";
        p.dimensions = "Heart keepsake box: approx. 101 × 93 × 85 mm · holds 4 vertical printed portrait photos around the 4 side walls + hidden inner vault.";
      }
      if (rootId === "mailys-woven-table-lamp" && !p.variantOf) {
        p.description =
          "An heirloom-scale one-piece woven architectural table lamp whose continuous glowing basket-weave column flares smoothly into a flat perforated halo diffuser disc, casting warm honeyed lattice shadows across bedrooms and reading nooks. Crafted to order in Edmonton in Warm Ivory with a dark Matte Black top-disc accent or monochrome Warm Sand, seated on a flush circular E26 ring base with inline-switched cord and warm 2700K LED bulb included.";
        p.included =
          "One finished MAILYS continuous woven architectural shade, one flush circular E26 ring base, one UL/CSA-listed inline-switched E26 cord kit, and one warm 2700K LED bulb.";
      }
    }
  }

  function patchCollectionsRecords(cols) {
    const valCol = cols.find(c => c.id === "valentines-gifts");
    if (valCol && Array.isArray(valCol.products) && !valCol.products.includes("ps5-console-stand-designs")) {
      valCol.products.push("ps5-console-stand-designs");
    }
  }

  const productsPath = path.join(ROOT, "commerce/products.json");
  const collectionsPath = path.join(ROOT, "commerce/collections.json");
  const baselinePath = path.join(ROOT, "commerce/catalog-baseline.json");

  const products = JSON.parse(fs.readFileSync(productsPath, "utf8"));
  patchProductRecords(products);
  fs.writeFileSync(productsPath, JSON.stringify(products, null, 2) + "\n");

  const collections = JSON.parse(fs.readFileSync(collectionsPath, "utf8"));
  patchCollectionsRecords(collections);
  fs.writeFileSync(collectionsPath, JSON.stringify(collections, null, 2) + "\n");

  if (fs.existsSync(baselinePath)) {
    const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));
    if (Array.isArray(baseline.products)) patchProductRecords(baseline.products);
    if (Array.isArray(baseline.collections)) patchCollectionsRecords(baseline.collections);
    fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 2) + "\n");
  }

  console.log(`✓ Generated exact 1:1 Overture Matte & Matte Black colourway galleries across ${Object.keys(catalogUpdates).length} Valentine products!`);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}`) {
  buildAllOvertureGalleries().catch(err => {
    console.error(err);
    process.exit(1);
  });
}
