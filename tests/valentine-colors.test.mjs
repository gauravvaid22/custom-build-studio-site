import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const products = JSON.parse(fs.readFileSync(path.join(ROOT, "commerce/products.json"), "utf8"));
const collections = JSON.parse(fs.readFileSync(path.join(ROOT, "commerce/collections.json"), "utf8"));

const ALLOWED_OVERTURE_HEXES = new Set([
  "#222426", // Overture Matte Black
  "#232425", // Legacy Matte Black alias
  "#eae4d7", // Overture Matte Warm Ivory / Bone White
  "#b91c1c", // Overture Matte Crimson Red
  "#f0c4cc", // Overture Matte Blush Pink
  "#ebc8ce", // Legacy Blush Pink alias
  "#8fa88e", // Overture Matte Botanical Sage
  "#a7bea8", // Legacy Botanical Sage alias
  "#5a6b4a", // Legacy Olive Moss on evergreen book planter
  "#c8b090", // Overture Matte Warm Sand
  "#c2b9d6", // Legacy Soft Lilac on evergreen name planter
]);

const VALENTINE_CUSTOMIZABLE_IDS = [
  "nobody-valentine-couple",
  "nobody-loves-embrace",
  "nobody-bloom-bud-vase",
  "heart-instax-photo-gift-box",
  "sweet-rose-ring-box",
  "sunae-woven-stash-table-lamp",
  "mailys-woven-table-lamp",
  "horizon-edc-charging-tray",
  "bloom-frame-magnetic-photo",
  "heart-bookend-bud-vase",
  "heart-shadow-box-lamp",
  "amoline-heart-tray-polaroid",
  "rose-garden-photo-holder",
  "love-letters-photo-holder",
  "rosy-heart-wine-holder",
  "sweetheart-desk-proposal-box",
  "ripple-heart-gift-box",
  "ripple-heart-ring-box",
  "amare-heart-phone-stand",
  "bloom-glow-tealight-holder",
  "tulip-bud-vial-case",
  "rose-bloom-vial-case",
];

test("every customizable Valentine 2027 product includes Overture Matte Black and 1:1 unique swatch-to-photo mapping", () => {
  const valCol = collections.find(c => c.id === "valentines-gifts");
  assert.ok(valCol, "valentines-gifts collection must exist");

  for (const id of VALENTINE_CUSTOMIZABLE_IDS) {
    const product = products.find(p => p.id === id);
    assert.ok(product, `Missing Valentine product ${id}`);
    assert.ok(Array.isArray(product.colorOptions) && product.colorOptions.length >= 2, `${id} must define at least 2 Overture Matte colorOptions`);

    // 1. Must include at least one Overture Matte Black (#222426 / #232425) primary or accent option
    const hasMatteBlack = product.colorOptions.some(opt => {
      const h = (opt.hex || "").toLowerCase();
      const a = (opt.accentHex || "").toLowerCase();
      return h === "#222426" || h === "#232425" || a === "#222426" || a === "#232425" || /matte black/i.test(opt.spoolName);
    });
    assert.ok(hasMatteBlack, `${id} must include an Overture Matte Black or Matte Black accent option`);

    // 2. Every swatch must use approved Overture Matte hexes, reference Overture in spoolName, and map 1:1 to a unique existing imageIndex!
    const seenIndices = new Set();
    for (const opt of product.colorOptions) {
      assert.match(opt.spoolName, /Overture Matte/i, `${id} swatch "${opt.label}" spoolName "${opt.spoolName}" must specify Overture Matte filament`);
      assert.ok(ALLOWED_OVERTURE_HEXES.has(opt.hex.toLowerCase()), `${id} swatch "${opt.label}" uses non-standard hex ${opt.hex}`);
      if (opt.accentHex) {
        assert.ok(ALLOWED_OVERTURE_HEXES.has(opt.accentHex.toLowerCase()), `${id} swatch "${opt.label}" uses non-standard accentHex ${opt.accentHex}`);
      }
      assert.equal(typeof opt.imageIndex, "number", `${id} swatch "${opt.label}" is missing numeric imageIndex`);
      assert.ok(
        opt.imageIndex >= 0 && opt.imageIndex < product.images.length,
        `${id} swatch "${opt.label}" imageIndex ${opt.imageIndex} out of range (images=${product.images.length})`,
      );
      assert.ok(
        !seenIndices.has(opt.imageIndex),
        `${id} has duplicate imageIndex ${opt.imageIndex} shared across multiple colour swatches ("${opt.label}")`,
      );
      seenIndices.add(opt.imageIndex);

      const img = product.images[opt.imageIndex];
      const diskSrc = path.join(ROOT, "public", img.src);
      const diskThumb = path.join(ROOT, "public", img.thumb);
      assert.ok(fs.existsSync(diskSrc), `Missing 1200w image on disk for ${id} "${opt.label}": ${img.src}`);
      assert.ok(fs.existsSync(diskThumb), `Missing 480w thumb on disk for ${id} "${opt.label}": ${img.thumb}`);
    }
  }
});

test("gallery generator never references shape-drifted legacy AI artifacts", () => {
  const script = fs.readFileSync(path.join(ROOT, "scripts/generate-overture-color-galleries.mjs"), "utf8");
  const bannedArtifacts = [
    "mailys_matte_black_base",
    "mailys_sand_base",
    "heart_bookend_crimson_shelf",
    "heart_bookend_blush_nook",
    "bloom_frame_warm_kitchen",
    "bloom_frame_matte_black",
  ];
  for (const name of bannedArtifacts) {
    assert.ok(!script.includes(name), `Banned shape-mismatched artifact "${name}" must not be referenced in generate-overture-color-galleries.mjs`);
  }
});
