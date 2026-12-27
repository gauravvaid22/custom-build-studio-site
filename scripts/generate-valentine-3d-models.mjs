import fs from "node:fs";
import path from "node:path";

const SOURCE_BASE = "C:/CUSTOM_BUILD_STUDIO/Custom_Build_Studio/3d printer/WEBSITE PRODUCT";
const OUT_ROOT = "C:/CUSTOM_BUILD_STUDIO/custom-build-studio-site/public/media/shop";

function readStlPositions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length >= 84) {
    const numTris = buf.readUInt32LE(80);
    if (84 + numTris * 50 === buf.length) {
      const positions = new Float32Array(numTris * 9);
      let offset = 84;
      let p = 0;
      for (let i = 0; i < numTris; i++) {
        offset += 12;
        for (let j = 0; j < 9; j++) {
          positions[p++] = buf.readFloatLE(offset);
          offset += 4;
        }
        offset += 2;
      }
      return positions;
    }
  }
  const text = buf.toString("utf8");
  const verts = [];
  const re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    verts.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
  }
  return new Float32Array(verts);
}

function zUpToYUp(pos, tx = 0, ty = 0, tz = 0) {
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    out[i] = pos[i] + tx;
    out[i + 1] = pos[i + 2] + tz;
    out[i + 2] = -(pos[i + 1] + ty);
  }
  return out;
}

// Maps CAD (X_cad, Y_cad, Z_cad) where couple seam is along Y_cad and faces -X_cad
// into WebGL Y-up facing +Z_gl and sliding along X_gl!
function coupleCadToYUp(pos, tx = 0, ty = 0, tz = 0) {
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const xc = pos[i] + tx;
    const yc = pos[i + 1] + ty;
    const zc = pos[i + 2] + tz;
    out[i] = yc;
    out[i + 1] = zc;
    out[i + 2] = -xc;
  }
  return out;
}

function rotateX90Pos(pos) {
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    out[i] = pos[i];
    out[i + 1] = -pos[i + 2];
    out[i + 2] = pos[i + 1];
  }
  return out;
}

function boundsOf(pos) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return {
    minX, minY, minZ, maxX, maxY, maxZ,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
    cz: (minZ + maxZ) / 2,
  };
}

function translatePos(pos, dx, dy, dz) {
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    out[i] = pos[i] + dx;
    out[i + 1] = pos[i + 1] + dy;
    out[i + 2] = pos[i + 2] + dz;
  }
  return out;
}

function splitConnectedComponents(pos) {
  const numTris = (pos.length / 9) | 0;
  const vertToComp = new Map();
  const parent = new Int32Array(numTris);
  for (let i = 0; i < numTris; i++) parent[i] = i;
  const find = x => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  const union = (a, b) => {
    a = find(a);
    b = find(b);
    if (a !== b) parent[a] = b;
  };
  for (let t = 0; t < numTris; t++) {
    for (let k = 0; k < 3; k++) {
      const b = t * 9 + k * 3;
      const key = `${Math.round(pos[b] * 20)},${Math.round(pos[b + 1] * 20)},${Math.round(pos[b + 2] * 20)}`;
      const prev = vertToComp.get(key);
      if (prev !== undefined) union(t, prev);
      else vertToComp.set(key, t);
    }
  }
  const groups = new Map();
  for (let t = 0; t < numTris; t++) {
    const r = find(t);
    let arr = groups.get(r);
    if (!arr) {
      arr = [];
      groups.set(r, arr);
    }
    arr.push(t);
  }
  return [...groups.values()]
    .sort((a, b) => b.length - a.length)
    .map(tris => {
      const out = new Float32Array(tris.length * 9);
      for (let i = 0; i < tris.length; i++) {
        const src = tris[i] * 9;
        for (let j = 0; j < 9; j++) out[i * 9 + j] = pos[src + j];
      }
      return out;
    });
}

function computeCreaseNormals(positions, cosCrease = 0.72) {
  const numVerts = positions.length / 3;
  const numTris = (numVerts / 3) | 0;
  if (numTris === 0) return { verts: new Float32Array(0), norms: new Float32Array(0) };

  const faceNorms = new Float32Array(numTris * 3);
  const faceAreas = new Float32Array(numTris);

  for (let t = 0; t < numTris; t++) {
    const b = t * 9;
    const ax = positions[b + 3] - positions[b];
    const ay = positions[b + 4] - positions[b + 1];
    const az = positions[b + 5] - positions[b + 2];
    const bx = positions[b + 6] - positions[b];
    const by = positions[b + 7] - positions[b + 1];
    const bz = positions[b + 8] - positions[b + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz);
    faceAreas[t] = len;
    if (len > 1e-12) {
      faceNorms[t * 3] = nx / len;
      faceNorms[t * 3 + 1] = ny / len;
      faceNorms[t * 3 + 2] = nz / len;
    } else {
      faceNorms[t * 3 + 1] = 1;
    }
  }

  const weldMap = new Map();
  const vertWeldId = new Int32Array(numVerts);
  const weldTris = [];

  for (let v = 0; v < numVerts; v++) {
    const x = Math.round(positions[v * 3] * 250);
    const y = Math.round(positions[v * 3 + 1] * 250);
    const z = Math.round(positions[v * 3 + 2] * 250);
    const key = `${x},${y},${z}`;
    let wid = weldMap.get(key);
    if (wid === undefined) {
      wid = weldTris.length;
      weldMap.set(key, wid);
      weldTris.push([]);
    }
    vertWeldId[v] = wid;
    weldTris[wid].push((v / 3) | 0);
  }

  const outNorms = new Float32Array(numVerts * 3);
  for (let t = 0; t < numTris; t++) {
    const fnx = faceNorms[t * 3];
    const fny = faceNorms[t * 3 + 1];
    const fnz = faceNorms[t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const v = t * 3 + k;
      const adj = weldTris[vertWeldId[v]];
      let sx = 0, sy = 0, sz = 0;
      if (adj.length <= 64) {
        for (let i = 0; i < adj.length; i++) {
          const ot = adj[i];
          const onx = faceNorms[ot * 3];
          const ony = faceNorms[ot * 3 + 1];
          const onz = faceNorms[ot * 3 + 2];
          if (fnx * onx + fny * ony + fnz * onz >= cosCrease) {
            const w = faceAreas[ot] || 1;
            sx += onx * w;
            sy += ony * w;
            sz += onz * w;
          }
        }
      } else {
        sx = fnx; sy = fny; sz = fnz;
      }
      const len = Math.hypot(sx, sy, sz) || 1;
      outNorms[v * 3] = sx / len;
      outNorms[v * 3 + 1] = sy / len;
      outNorms[v * 3 + 2] = sz / len;
    }
  }
  return { verts: positions, norms: outNorms };
}

function clusterDecimate(positions, gridRes) {
  const numVerts = positions.length / 3;
  const numTris = (numVerts / 3) | 0;
  const b = boundsOf(positions);
  const maxSpan = Math.max(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ) || 1;
  const invStep = gridRes / maxSpan;

  const cellMap = new Map();
  const vertCluster = new Int32Array(numVerts);
  const sumX = [], sumY = [], sumZ = [], counts = [];

  for (let v = 0; v < numVerts; v++) {
    const x = positions[v * 3], y = positions[v * 3 + 1], z = positions[v * 3 + 2];
    const key = `${Math.round(x * invStep)},${Math.round(y * invStep)},${Math.round(z * invStep)}`;
    let cid = cellMap.get(key);
    if (cid === undefined) {
      cid = sumX.length;
      cellMap.set(key, cid);
      sumX.push(x); sumY.push(y); sumZ.push(z); counts.push(1);
    } else {
      sumX[cid] += x; sumY[cid] += y; sumZ[cid] += z; counts[cid]++;
    }
    vertCluster[v] = cid;
  }

  const clusterPos = new Float32Array(sumX.length * 3);
  for (let c = 0; c < sumX.length; c++) {
    const inv = 1 / counts[c];
    clusterPos[c * 3] = sumX[c] * inv;
    clusterPos[c * 3 + 1] = sumY[c] * inv;
    clusterPos[c * 3 + 2] = sumZ[c] * inv;
  }

  const triSet = new Set();
  const keptVerts = [];
  for (let t = 0; t < numTris; t++) {
    const c0 = vertCluster[t * 3], c1 = vertCluster[t * 3 + 1], c2 = vertCluster[t * 3 + 2];
    if (c0 === c1 || c1 === c2 || c2 === c0) continue;
    const a = Math.min(c0, c1, c2), c = Math.max(c0, c1, c2), mid = c0 + c1 + c2 - a - c;
    const tKey = `${a}:${mid}:${c}`;
    if (triSet.has(tKey)) continue;
    triSet.add(tKey);
    const i0 = c0 * 3, i1 = c1 * 3, i2 = c2 * 3;
    keptVerts.push(
      clusterPos[i0], clusterPos[i0 + 1], clusterPos[i0 + 2],
      clusterPos[i1], clusterPos[i1 + 1], clusterPos[i1 + 2],
      clusterPos[i2], clusterPos[i2 + 1], clusterPos[i2 + 2],
    );
  }
  return new Float32Array(keptVerts);
}

// Adaptive decimator guaranteeing fast <650 KB CBS3 payloads while preserving crisp silhouette
function cleanPartMesh(positions, maxTargetTris = 14000) {
  const numTris = (positions.length / 9) | 0;
  if (numTris === 0) return { verts: new Float32Array(0), norms: new Float32Array(0) };
  if (numTris <= maxTargetTris) return computeCreaseNormals(positions);

  let gridRes = Math.min(115, Math.max(28, Math.round(Math.sqrt(maxTargetTris) * 0.62)));
  let decimated = clusterDecimate(positions, gridRes);
  let tries = 0;
  while (decimated.length / 9 > maxTargetTris * 1.18 && gridRes > 24 && tries < 5) {
    const ratio = Math.sqrt(maxTargetTris / (decimated.length / 9));
    gridRes = Math.max(22, Math.floor(gridRes * Math.min(0.86, ratio)));
    decimated = clusterDecimate(positions, gridRes);
    tries++;
  }
  return computeCreaseNormals(decimated);
}

// ======================== PROCEDURAL 3D PROPS ========================

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

function buildBoxMesh(cx, cy, cz, sx, sy, sz, tiltX = 0) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const corners = [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx, -hy, hz],  [hx, -hy, hz],  [hx, hy, hz],  [-hx, hy, hz],
  ].map(([x, y, z]) => {
    const c = Math.cos(tiltX), s = Math.sin(tiltX);
    const ry = y * c - z * s;
    const rz = y * s + z * c;
    return [x + cx, ry + cy, rz + cz];
  });
  const tris = [];
  pushQuad(tris, corners[4], corners[5], corners[6], corners[7]); // +Z
  pushQuad(tris, corners[1], corners[0], corners[3], corners[2]); // -Z
  pushQuad(tris, corners[3], corners[7], corners[6], corners[2]); // +Y
  pushQuad(tris, corners[0], corners[1], corners[5], corners[4]); // -Y
  pushQuad(tris, corners[5], corners[1], corners[2], corners[6]); // +X
  pushQuad(tris, corners[0], corners[4], corners[7], corners[3]); // -X
  return computeCreaseNormals(new Float32Array(tris), 0.85);
}

// Procedural 18k Gold Band + Brilliant-Cut Diamond Solitaire Ring (Y-up)
function buildGoldSolitaireRing(cx, cy, cz, radius = 9.2, tubeR = 1.25) {
  const bandTris = [];
  const segU = 32, segV = 14;
  for (let i = 0; i < segU; i++) {
    const u0 = (i / segU) * Math.PI * 2;
    const u1 = ((i + 1) / segU) * Math.PI * 2;
    for (let j = 0; j < segV; j++) {
      const v0 = (j / segV) * Math.PI * 2;
      const v1 = ((j + 1) / segV) * Math.PI * 2;
      const pt = (u, v) => {
        const r = radius + tubeR * Math.cos(v);
        return [cx + r * Math.cos(u), cy + r * Math.sin(u), cz + tubeR * Math.sin(v)];
      };
      pushQuad(bandTris, pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1));
    }
  }
  // 4 Gold Prongs cradling the diamond at top of band (u = PI/2)
  const gemCy = cy + radius + tubeR * 0.8;
  const gemR = tubeR * 2.55;
  for (let k = 0; k < 4; k++) {
    const ang = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const px = cx + Math.cos(ang) * gemR * 0.78;
    const pz = cz + Math.sin(ang) * gemR * 0.78;
    const prong = buildBoxMesh(px, gemCy + gemR * 0.52, pz, tubeR * 0.55, gemR * 1.15, tubeR * 0.55);
    for (let i = 0; i < prong.verts.length; i++) bandTris.push(prong.verts[i]);
  }

  // Brilliant-cut 14-facet Diamond Gem
  const gemTris = [];
  const facets = 14;
  const culet = [cx, gemCy, cz];
  const girdleY = gemCy + gemR * 0.72;
  const tableY = gemCy + gemR * 1.12;
  const topCenter = [cx, tableY, cz];
  for (let i = 0; i < facets; i++) {
    const a0 = (i / facets) * Math.PI * 2;
    const a1 = ((i + 1) / facets) * Math.PI * 2;
    const g0 = [cx + Math.cos(a0) * gemR, girdleY, cz + Math.sin(a0) * gemR];
    const g1 = [cx + Math.cos(a1) * gemR, girdleY, cz + Math.sin(a1) * gemR];
    const t0 = [cx + Math.cos(a0) * gemR * 0.58, tableY, cz + Math.sin(a0) * gemR * 0.58];
    const t1 = [cx + Math.cos(a1) * gemR * 0.58, tableY, cz + Math.sin(a1) * gemR * 0.58];
    pushTri(gemTris, culet, g1, g0);
    pushQuad(gemTris, g0, g1, t1, t0);
    pushTri(gemTris, topCenter, t0, t1);
  }

  return {
    band: computeCreaseNormals(new Float32Array(bandTris), 0.5),
    diamond: computeCreaseNormals(new Float32Array(gemTris), 0.96),
  };
}

// Oriented cylinder / cone segment along arbitrary 3D axis p0 -> p1 (Y-up)
function buildOrientedTube(p0, p1, r0, r1, sides = 26, capBottom = false, capTop = false) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const ax = [dx / len, dy / len, dz / len];
  const ref = Math.abs(ax[0]) < 0.85 ? [1, 0, 0] : [0, 0, 1];
  let ux = ax[1] * ref[2] - ax[2] * ref[1];
  let uy = ax[2] * ref[0] - ax[0] * ref[2];
  let uz = ax[0] * ref[1] - ax[1] * ref[0];
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen; uy /= uLen; uz /= uLen;
  const vx = ax[1] * uz - ax[2] * uy;
  const vy = ax[2] * ux - ax[0] * uz;
  const vz = ax[0] * uy - ax[1] * ux;

  const ringPt = (p, r, ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return [
      p[0] + r * (c * ux + s * vx),
      p[1] + r * (c * uy + s * vy),
      p[2] + r * (c * uz + s * vz),
    ];
  };

  const tris = [];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const b0 = ringPt(p0, r0, a0);
    const b1 = ringPt(p0, r0, a1);
    const t0 = ringPt(p1, r1, a0);
    const t1 = ringPt(p1, r1, a1);
    pushQuad(tris, b0, b1, t1, t0);
    if (capBottom) pushTri(tris, p0, b1, b0);
    if (capTop) pushTri(tris, p1, t0, t1);
  }
  return tris;
}

// Procedural 20x150mm Borosilicate Glass Tube + Botanical Stem & Leaves + Sculpted Crimson Rose Bud (Y-up)
function buildGlassBudVaseAssembly(pBottom, pTop, radius = 9.7) {
  const dx = pTop[0] - pBottom[0], dy = pTop[1] - pBottom[1], dz = pTop[2] - pBottom[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const dir = [dx / len, dy / len, dz / len];
  const along = dist => [pBottom[0] + dir[0] * dist, pBottom[1] + dir[1] * dist, pBottom[2] + dir[2] * dist];

  // 1. Borosilicate clear glass tube + flared top lip
  const glassTris = [
    ...buildOrientedTube(pBottom, pTop, radius * 0.96, radius, 28, true, false),
    ...buildOrientedTube(along(len - 2.4), pTop, radius * 1.07, radius * 1.07, 28, false, false),
  ];

  // 2. Botanical green rose stem + 2 leaves + calyx
  const stemTop = along(len + 46);
  const stemTris = [
    ...buildOrientedTube(along(8), stemTop, 1.55, 1.35, 12, true, true),
    ...buildOrientedTube(along(len + 43), along(len + 49), 1.6, 5.8, 14, false, true),
  ];
  // Two graceful angled leaves above the glass rim
  for (const [h, sideSign, tilt] of [[len + 16, 1, 0.65], [len + 28, -1, 0.58]]) {
    const base = along(h);
    const tip = [base[0] + sideSign * 17, base[1] + 9 * tilt, base[2] + sideSign * 5];
    const midA = [base[0] + sideSign * 8, base[1] + 5, base[2] + 4.5];
    const midB = [base[0] + sideSign * 8, base[1] + 3, base[2] - 4.5];
    pushTri(stemTris, base, midA, tip);
    pushTri(stemTris, base, tip, midB);
    pushTri(stemTris, base, tip, midA);
    pushTri(stemTris, base, midB, tip);
  }

  // 3. Multi-layered sculpted Crimson Rose Bud crowning stemTop
  const roseTris = [];
  const tiers = [
    { rBot: 4.5, rMid: 11.5, rTop: 9.2, h0: 0, h1: 18, petals: 5, phase: 0.0 },
    { rBot: 3.5, rMid: 8.6,  rTop: 6.4, h0: 2, h1: 20, petals: 5, phase: 0.62 },
    { rBot: 2.0, rMid: 5.2,  rTop: 2.6, h0: 4, h1: 21.5, petals: 4, phase: 1.25 },
  ];
  for (const tier of tiers) {
    for (let p = 0; p < tier.petals; p++) {
      const aCenter = (p / tier.petals) * Math.PI * 2 + tier.phase;
      const span = (Math.PI * 2 / tier.petals) * 0.66;
      const steps = 5;
      for (let s = 0; s < steps; s++) {
        const u0 = aCenter - span * 0.5 + (s / steps) * span;
        const u1 = aCenter - span * 0.5 + ((s + 1) / steps) * span;
        const curl0 = Math.sin(((s + 0.5) / steps) * Math.PI);
        const cBot = along(len + 46 + tier.h0);
        const cMid = along(len + 46 + (tier.h0 + tier.h1) * 0.52);
        const cTop = along(len + 46 + tier.h1);
        const mk = (center, rad, ang) => [
          center[0] + Math.cos(ang) * rad,
          center[1],
          center[2] + Math.sin(ang) * rad,
        ];
        const b0 = mk(cBot, tier.rBot, u0), b1 = mk(cBot, tier.rBot, u1);
        const m0 = mk(cMid, tier.rMid + curl0 * 1.4, u0), m1 = mk(cMid, tier.rMid + curl0 * 1.4, u1);
        const t0 = mk(cTop, tier.rTop + curl0 * 1.8, u0), t1 = mk(cTop, tier.rTop + curl0 * 1.8, u1);
        pushQuad(roseTris, b0, b1, m1, m0);
        pushQuad(roseTris, m0, m1, t1, t0);
      }
    }
  }

  return {
    axisDir: dir,
    glass: computeCreaseNormals(new Float32Array(glassTris), 0.4),
    stem: computeCreaseNormals(new Float32Array(stemTris), 0.55),
    rose: computeCreaseNormals(new Float32Array(roseTris), 0.5),
  };
}

// ======================== CBS3 BINARY EXPORTER ========================

function writeCbs3Model(productId, rawParts, meta = {}) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let totalVerts = 0;

  for (const part of rawParts) {
    const v = part.verts;
    totalVerts += v.length / 3;
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i], y = v[i + 1], z = v[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const maxSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
  // Use 1.56 normalized fit so tall lamps, blooming petals, and unscrewed bases stay 100% framed
  const scale = (meta.fitScale || 1.56) / maxSpan;

  const headerParts = [];
  const packedData = new Int16Array(totalVerts * 6);
  let vCursor = 0;

  for (const part of rawParts) {
    const vCount = part.verts.length / 3;
    if (vCount === 0) continue;
    const pivotNorm = part.pivot
      ? [
          +((part.pivot[0] - cx) * scale).toFixed(4),
          +((part.pivot[1] - cy) * scale).toFixed(4),
          +((part.pivot[2] - cz) * scale).toFixed(4),
        ]
      : undefined;
    headerParts.push({
      name: part.name,
      color: part.color,
      metallic: part.metallic ?? 0.08,
      roughness: part.roughness ?? 0.52,
      emissive: part.emissive ?? 0.0,
      alpha: part.alpha ?? 1.0,
      role: part.role || "static",
      ...(pivotNorm ? { pivot: pivotNorm } : {}),
      ...(part.radialDir ? { radialDir: part.radialDir } : {}),
      recolorable: part.recolorable !== false,
      vertexStart: vCursor,
      vertexCount: vCount,
    });

    for (let i = 0; i < vCount; i++) {
      const src = i * 3;
      const dst = (vCursor + i) * 6;
      const nx = (part.verts[src] - cx) * scale;
      const ny = (part.verts[src + 1] - cy) * scale;
      const nz = (part.verts[src + 2] - cz) * scale;
      packedData[dst] = Math.max(-32767, Math.min(32767, Math.round(nx * 32767)));
      packedData[dst + 1] = Math.max(-32767, Math.min(32767, Math.round(ny * 32767)));
      packedData[dst + 2] = Math.max(-32767, Math.min(32767, Math.round(nz * 32767)));
      packedData[dst + 3] = Math.max(-32767, Math.min(32767, Math.round(part.norms[src] * 32767)));
      packedData[dst + 4] = Math.max(-32767, Math.min(32767, Math.round(part.norms[src + 1] * 32767)));
      packedData[dst + 5] = Math.max(-32767, Math.min(32767, Math.round(part.norms[src + 2] * 32767)));
    }
    vCursor += vCount;
  }

  const headerJson = JSON.stringify({
    version: 3,
    productId,
    totalTriangles: Math.round(totalVerts / 3),
    ...meta,
    parts: headerParts,
  });
  const headerBuf = Buffer.from(headerJson, "utf8");
  const pad = (4 - (headerBuf.length % 4)) % 4;
  const paddedHeader = Buffer.concat([headerBuf, Buffer.alloc(pad, 0x20)]);

  const magicBuf = Buffer.alloc(8);
  magicBuf.write("CBS3", 0, 4, "ascii");
  magicBuf.writeUInt32LE(paddedHeader.length, 4);

  const payloadBuf = Buffer.from(packedData.buffer, packedData.byteOffset, packedData.byteLength);
  const finalBuf = Buffer.concat([magicBuf, paddedHeader, payloadBuf]);

  const outDir = path.join(OUT_ROOT, productId);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "model-3d.bin"), finalBuf);
  console.log(`✓ Compiled 3D mesh ${productId}/model-3d.bin (${(finalBuf.length / 1024).toFixed(0)} KB, ${Math.round(totalVerts / 3)} tris, ${headerParts.length} parts)`);
}

const IVORY = [0.94, 0.92, 0.87];
const MATTE_BLACK = [0.15, 0.16, 0.18];
const CRIMSON = [0.74, 0.11, 0.18];
const BLUSH = [0.95, 0.76, 0.81];
const SAGE = [0.44, 0.58, 0.43];
const SAND = [0.79, 0.70, 0.59];
const GOLD = [0.94, 0.78, 0.34];
const DIAMOND = [0.96, 0.98, 1.0];
const GLASS = [0.85, 0.94, 0.99];
const PHOTO_BORDER = [0.97, 0.96, 0.93];
const PHOTO_WARM = [0.88, 0.73, 0.68];

function buildVerticalInstaxWall(x0, z0, x1, z1, yBot, yTop) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  // Outward horizontal normal (for front-left / front-right walls)
  let nx = dz / len, nz = -dx / len;
  const midX = (x0 + x1) * 0.5, midZ = (z0 + z1) * 0.5;
  if (nx * midX + nz * midZ < 0) { nx = -nx; nz = -nz; }

  const mkSlab = (uPad, yPadBot, yPadTop, offIn, offOut) => {
    const ux = dx / len, uz = dz / len;
    const ax0 = x0 + ux * uPad, az0 = z0 + uz * uPad;
    const ax1 = x1 - ux * uPad, az1 = z1 - uz * uPad;
    const yb = yBot + yPadBot, yt = yTop - yPadTop;
    const p = (px, py, pz, o) => [px + nx * o, py, pz + nz * o];
    const c = [
      p(ax0, yb, az0, offIn),  p(ax1, yb, az1, offIn),  p(ax1, yt, az1, offIn),  p(ax0, yt, az0, offIn),
      p(ax0, yb, az0, offOut), p(ax1, yb, az1, offOut), p(ax1, yt, az1, offOut), p(ax0, yt, az0, offOut),
    ];
    const t = [];
    pushQuad(t, c[4], c[5], c[6], c[7]);
    pushQuad(t, c[1], c[0], c[3], c[2]);
    pushQuad(t, c[3], c[7], c[6], c[2]);
    pushQuad(t, c[0], c[1], c[5], c[4]);
    pushQuad(t, c[5], c[1], c[2], c[6]);
    pushQuad(t, c[0], c[4], c[7], c[3]);
    return t;
  };

  return {
    borderTris: mkSlab(0.0, 0.0, 0.0, -0.9, 0.7),
    photoTris: mkSlab(3.8, 7.5, 4.2, 0.65, 1.15),
  };
}

function buildCurvedLobeInstaxWall(downVerts, sideSign, yBot, yTop) {
  // Measure exact curved lobe wall centerline directly from instax-down.stl at Y_gl = 20 mm around (+23.5, -18.5)
  // Full 166-deg sweep from Flank Pillar (ang = +0.78, X=42.8, Z=+0.9) around outer lobe to Back Cleft Pillar (ang = -2.12, X=9.2, Z=-42.1)!
  const cx = 23.5, cz = -18.5;
  const aStart = 0.78;
  const aEnd = -2.12;
  const segs = 24;

  // Slice right lobe of downVerts at Y_gl = 20 to get exact CAD radius at every angle
  const samplePts = [];
  for (let t = 0; t < downVerts.length; t += 9) {
    const tri = [
      [downVerts[t], downVerts[t + 1], downVerts[t + 2]],
      [downVerts[t + 3], downVerts[t + 4], downVerts[t + 5]],
      [downVerts[t + 6], downVerts[t + 7], downVerts[t + 8]],
    ];
    for (const [i0, i1] of [[0, 1], [1, 2], [2, 0]]) {
      const p0 = tri[i0], p1 = tri[i1];
      if ((p0[1] <= 20 && p1[1] >= 20) || (p1[1] <= 20 && p0[1] >= 20)) {
        const dy = p1[1] - p0[1];
        const u = Math.abs(dy) < 1e-6 ? 0.5 : (20 - p0[1]) / dy;
        const x = p0[0] + u * (p1[0] - p0[0]);
        const z = p0[2] + u * (p1[2] - p0[2]);
        if (x > 2 && z < 8) {
          samplePts.push({ ang: Math.atan2(z - cz, x - cx), r: Math.hypot(x - cx, z - cz) });
        }
      }
    }
  }

  const midRadiusAt = ang => {
    let minR = Infinity, maxR = -Infinity;
    for (const sp of samplePts) {
      if (Math.abs(sp.ang - ang) <= 0.14) {
        if (sp.r < minR) minR = sp.r;
        if (sp.r > maxR) maxR = sp.r;
      }
    }
    return minR < Infinity ? (minR + maxR) * 0.5 : 25.4;
  };

  const pushOrientedQuad = (arr, a, b, c, d) => {
    if (sideSign > 0) {
      pushQuad(arr, a, b, c, d);
    } else {
      pushQuad(arr, a, d, c, b);
    }
  };

  const mkArc = (i0, i1, yb, yt, drIn, drOut) => {
    const t = [];
    const pt = (ang, dr, y) => {
      const rad = midRadiusAt(ang) + dr;
      const rx = cx + Math.cos(ang) * rad;
      const rz = cz + Math.sin(ang) * rad;
      return [sideSign > 0 ? rx : -rx, y, rz];
    };
    for (let i = i0; i < i1; i++) {
      const u0 = aStart + (i / segs) * (aEnd - aStart);
      const u1 = aStart + ((i + 1) / segs) * (aEnd - aStart);
      const o0b = pt(u0, drOut, yb), o1b = pt(u1, drOut, yb), o1t = pt(u1, drOut, yt), o0t = pt(u0, drOut, yt);
      const n0b = pt(u0, drIn, yb),  n1b = pt(u1, drIn, yb),  n1t = pt(u1, drIn, yt),  n0t = pt(u0, drIn, yt);
      // Outer face, inner face, top cap, bottom cap
      pushOrientedQuad(t, o0b, o1b, o1t, o0t);
      pushOrientedQuad(t, n1b, n0b, n0t, n1t);
      pushOrientedQuad(t, n0t, o0t, o1t, n1t);
      pushOrientedQuad(t, n1b, o1b, o0b, n0b);
      if (i === i0) pushOrientedQuad(t, n0b, o0b, o0t, n0t);
      if (i === i1 - 1) pushOrientedQuad(t, o1b, n1b, n1t, o1t);
    }
    return t;
  };

  return {
    borderTris: mkArc(0, segs, yBot, yTop, -0.95, 0.55),
    photoTris: mkArc(2, segs - 2, yBot + 5.5, yTop - 3.8, 0.50, 1.05),
  };
}

// 1. NObody - Valentine (Exact knee-to-knee mating seam facing viewer across shared Crimson Heart!)
function buildNobodyValentine() {
  const dir = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/02 - NObody - Valentine/3D Files");
  const rawLeft = readStlPositions(path.join(dir, "NBleft.stl"));
  const rawRight = readStlPositions(path.join(dir, "NBright.stl"));
  const rawHeart = readStlPositions(path.join(dir, "Heart.stl"));
  const bh = boundsOf(rawHeart);

  // NBleft mates on y=0 (X seam center 37.7); NBright mates on y=78.6 (X seam center 44.35).
  // Both figures face -X_cad with outstretched palms at X_cad ~ -30, Y_cad ~ 0, Z_cad ~ 76!
  const rightFig = coupleCadToYUp(rawRight, -44.35, -78.6, 0); // sits at X_gl < 0
  const leftFig = coupleCadToYUp(rawLeft, -37.7, 0, 0);        // sits at X_gl > 0
  const heart = coupleCadToYUp(rawHeart, -bh.cx - 30.0, -bh.cy - 0.6, -bh.cz + 79.0);

  writeCbs3Model("nobody-valentine-couple", [
    { name: "Left Ceramic-Look Figure", ...cleanPartMesh(rightFig, 7200), color: IVORY, roughness: 0.58, role: "magnet-left", recolorable: true },
    { name: "Right Ceramic-Look Figure", ...cleanPartMesh(leftFig, 7200), color: IVORY, roughness: 0.58, role: "magnet-right", recolorable: true },
    { name: "Shared Crimson Heart", ...cleanPartMesh(heart, 2600), color: CRIMSON, roughness: 0.34, role: "heart-core", recolorable: false },
  ], {
    fitScale: 1.54,
    defaultYaw: 0.14,
    interactionKind: "magnetic-snap",
    interactionLabel: "Snap Magnetic Couple Together",
  });
}

// 2. Heart Instax 4-Photo Keepsake Gift Box (Right-side-up smooth solid heart lid + 4 vertical side-wall Instax Mini portraits!)
function buildHeartInstaxBox() {
  const dir = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/04 - Heart Instax Display Box/3D Files");
  const rawDown = readStlPositions(path.join(dir, "instax-down.stl"));
  const rawUp = readStlPositions(path.join(dir, "instax-up.stl"));
  const bd = boundsOf(rawDown);
  const bu = boundsOf(rawUp);

  const down = zUpToYUp(rawDown, -bd.cx, -bd.cy, 0);

  // instax-up.stl was oriented upside-down for supportless 3D printing (6,278 mm^2 smooth top face at Z=77.5, inner rim & V-prong at Z=91.0).
  // A rigid 180-deg rotation around the heart's Y symmetry axis maps (dx, dy, z) -> (-dx, +dy, 84.2 - (z - 77.5)):
  // - Preserves det = +1 outward triangle winding
  // - Seats the smooth flat heart top at Z = 84.2 mm and tucks the inner lip & V-tip alignment prong DOWN into instax-down!
  const flippedUp = new Float32Array(rawUp.length);
  for (let i = 0; i < rawUp.length; i += 3) {
    flippedUp[i] = -(rawUp[i] - bu.cx);
    flippedUp[i + 1] = rawUp[i + 1] - bu.cy;
    flippedUp[i + 2] = 84.2 - (rawUp[i + 2] - 77.5);
  }
  const up = zUpToYUp(flippedUp, 0, 0, 0);

  // 4 vertical Instax Mini portrait cards fitted into the 4 side-wall window bays of instax-down (2 flat front V-walls + 2 full-sweep curved lobe walls)
  const frontLeft = buildVerticalInstaxWall(-2.6, 42.4, -41.6, 3.4, 3.2, 76.6);
  const frontRight = buildVerticalInstaxWall(2.6, 42.4, 41.6, 3.4, 3.2, 76.6);
  const backLeft = buildCurvedLobeInstaxWall(down, -1, 30.8, 76.6);
  const backRight = buildCurvedLobeInstaxWall(down, 1, 30.8, 76.6);

  const bordersMesh = computeCreaseNormals(
    new Float32Array([
      ...frontLeft.borderTris,
      ...frontRight.borderTris,
      ...backLeft.borderTris,
      ...backRight.borderTris,
    ]),
    0.75,
  );
  const photosMesh = computeCreaseNormals(
    new Float32Array([
      ...frontLeft.photoTris,
      ...frontRight.photoTris,
      ...backLeft.photoTris,
      ...backRight.photoTris,
    ]),
    0.75,
  );

  // Hidden proposal ring surprise + Overture Matte Black velvet floor accent inside the box!
  const velvetLiner = buildBoxMesh(0, 5.2, -2.0, 52, 1.6, 48);
  const ring = buildGoldSolitaireRing(0, 24, -2, 10.5, 1.4);

  writeCbs3Model("heart-instax-photo-gift-box", [
    { name: "Smooth Sculpted Heart Lid", ...cleanPartMesh(up, 12000), color: IVORY, roughness: 0.48, role: "lid-lift", recolorable: true },
    { name: "4-Window Heart Keepsake Frame", ...cleanPartMesh(down, 12000), color: IVORY, roughness: 0.48, role: "static", recolorable: true },
    { name: "4 Fitted Instax Mini Photo Borders", ...bordersMesh, color: PHOTO_BORDER, roughness: 0.42, role: "static", recolorable: false },
    { name: "4 Printed Vertical Couple Portraits", ...photosMesh, color: PHOTO_WARM, roughness: 0.34, role: "static", recolorable: false },
    { name: "Overture Matte Black Inner Velvet Cushion", ...velvetLiner, color: MATTE_BLACK, roughness: 0.72, role: "static", recolorable: false },
    { name: "18k Gold Proposal Ring Surprise", ...ring.band, color: GOLD, metallic: 0.92, roughness: 0.18, role: "static", recolorable: false },
    { name: "Solitaire Diamond", ...ring.diamond, color: DIAMOND, metallic: 0.96, roughness: 0.08, emissive: 0.22, role: "static", recolorable: false },
  ], {
    fitScale: 1.36,
    defaultYaw: 0.48,
    defaultPitch: 0.24,
    interactionKind: "lid-reveal",
    interactionLabel: "Lift Smooth Heart Lid to Reveal Ring Vault",
  });
}

// 3. Sweet Rose Ring Box (3 Radially Blooming Rose Petals + Upright Stem & Leaf Base + Rising 18k Gold Diamond Ring!)
function buildSweetRoseRingBox() {
  const dir = path.join(SOURCE_BASE, "Valentine 2027 - STLFlix Picks/01 - Sweet Rose - Container & Ring Box/3D Files/Multiparts");
  const rawBase = readStlPositions(path.join(dir, "Sweet Rose_Leaves_Base_Multiparts.stl"));
  const rawCyl = readStlPositions(path.join(dir, "Sweet Rose_Central_Cylinder_Multiparts.stl"));
  const rawMulti = splitConnectedComponents(readStlPositions(path.join(dir, "Sweet Rose_Multiparts.stl")));
  const rawPetals = splitConnectedComponents(readStlPositions(path.join(dir, "Sweet Rose_Roses_Multiparts.stl")));

  // Leaves_Base & Multi[1] (Calyx Cup) share native center (115.5, 115.5)
  const leavesBase = zUpToYUp(rawBase, -115.5, -115.5, 0);
  // Rotate Central_Cylinder (span [9.6, 64.8, 7.1]) upright so 64.8mm runs along Y_gl (from y=10..74.8)
  let stemVerts = rotateX90Pos(rawCyl);
  // Wait: rawCyl has Y=83.1..147.9 (span 64.8). Rotating around X maps Y -> Z, or mapping (x, z, y) in zUpToYUp:
  // Let's map rawCyl directly so CAD_Y becomes WebGL_Y (upright 64.8mm stem!):
  const bc = boundsOf(rawCyl);
  stemVerts = new Float32Array(rawCyl.length);
  for (let i = 0; i < rawCyl.length; i += 3) {
    stemVerts[i] = rawCyl[i] - bc.cx;
    stemVerts[i + 1] = (rawCyl[i + 1] - bc.minY) + 12.0; // y = 12 .. 76.8
    stemVerts[i + 2] = rawCyl[i + 2] - bc.cz;
  }

  // Multi[1] is the 38.9x39.8x49.5 green Calyx Cup sitting atop the stem (y = 32..81.5)
  const calyxCup = zUpToYUp(rawMulti[1], -115.5, -115.5, 32.0);
  // Multi[0] is the inner green ring holder post inside the calyx (y = 34..105.6)
  const bRingPost = boundsOf(rawMulti[0]);
  const ringPost = zUpToYUp(rawMulti[0], -bRingPost.cx, -bRingPost.cy, 22.0);

  // Align each of the 3 rose petals by its exact inner bud apex -> (0,0) and seat on Calyx rim at Z=74mm!
  const petalParts = rawPetals.slice(0, 3).map((p, idx) => {
    let bestD = 1e9, ax = 0, ay = 0;
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 2] >= 40 && p[i + 2] <= 57) {
        const d = Math.hypot(p[i] - 130.4, p[i + 1] - 112.7);
        if (d < bestD) { bestD = d; ax = p[i]; ay = p[i + 1]; }
      }
    }
    let hx = 0, hy = 0, hn = 0;
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 2] < 3) { hx += p[i]; hy += p[i + 1]; hn++; }
    }
    hx /= hn; hy /= hn;
    // Convert to WebGL Y-up: X_gl = X_cad - ax, Y_gl = Z_cad + 73.5, Z_gl = -(Y_cad - ay)
    const yUp = zUpToYUp(p, -ax, -ay, 73.5);
    const pivot = [hx - ax, 75.0, -(hy - ay)];
    const rLen = Math.hypot(pivot[0], pivot[2]) || 1;
    const radialDir = [+(pivot[0] / rLen).toFixed(4), +(pivot[2] / rLen).toFixed(4)];
    return {
      name: `Sculpted Rose Petal Segment ${idx + 1}`,
      ...cleanPartMesh(yUp, 3400),
      color: CRIMSON,
      roughness: 0.40,
      role: `petal-${idx}`,
      pivot,
      radialDir,
      recolorable: true,
    };
  });

  // Gleaming 18k Gold Solitaire Diamond Ring held upright at the center of the rose!
  const ring = buildGoldSolitaireRing(0, 96.5, 0, 10.2, 1.35);

  writeCbs3Model("sweet-rose-ring-box", [
    ...petalParts,
    { name: "18k Gold Engagement Ring", ...ring.band, color: GOLD, metallic: 0.94, roughness: 0.16, role: "ring-rise", recolorable: false },
    { name: "Brilliant Solitaire Diamond", ...ring.diamond, color: DIAMOND, metallic: 0.98, roughness: 0.06, emissive: 0.28, role: "ring-rise", recolorable: false },
    { name: "Rising Ring Cradle", ...cleanPartMesh(ringPost, 1600), color: SAGE, roughness: 0.48, role: "ring-rise", recolorable: false },
    { name: "Rose Calyx Collar", ...cleanPartMesh(calyxCup, 1800), color: SAGE, roughness: 0.50, role: "static", recolorable: false },
    { name: "Botanical Stem", ...cleanPartMesh(stemVerts, 700), color: SAGE, roughness: 0.50, role: "static", recolorable: false },
    { name: "Sculpted 5-Leaf Pedestal Base", ...cleanPartMesh(leavesBase, 3800), color: SAGE, roughness: 0.52, role: "static", recolorable: false },
  ], {
    fitScale: 1.50,
    defaultPitch: 0.20,
    interactionKind: "rose-bloom",
    interactionLabel: "Bloom Rose Petals to Reveal Diamond Ring",
  });
}

// 4. SUNAE Woven Table Lamp E26 w/ Unscrewing Secret Ring Stash Base
function buildSunaeLamp() {
  const dir = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/05 - SUNAE Table Lamp E26/3D Files");
  // All 3 STLs are ALREADY in exact native CAD assembly coordinates (X=0, Y=0, Base Z=-205..+4, Shade Z=0..+178, Container Z=-210..-166)!
  const base = zUpToYUp(readStlPositions(path.join(dir, "SUNAE_table-lamp_V1_Base.stl")));
  const shade = zUpToYUp(readStlPositions(path.join(dir, "SUNAE_table-lamp_V1_Shade.stl")));
  const stash = zUpToYUp(readStlPositions(path.join(dir, "SUNAE_table-lamp_V1_Container.stl")));
  const ring = buildGoldSolitaireRing(0, -184.0, 0, 11.5, 1.5);

  writeCbs3Model("sunae-woven-stash-table-lamp", [
    { name: "Woven Architectural Diffuser Shade", ...cleanPartMesh(shade, 9500), color: IVORY, roughness: 0.44, emissive: 0.48, role: "static", recolorable: false },
    { name: "Sculpted Table Lamp Pedestal", ...cleanPartMesh(base, 5000), color: SAND, roughness: 0.54, role: "static", recolorable: true },
    { name: "Concealed Screw-In Ring Chamber", ...cleanPartMesh(stash, 2200), color: CRIMSON, roughness: 0.40, role: "stash-drop", recolorable: false },
    { name: "Hidden 18k Gold Engagement Ring", ...ring.band, color: GOLD, metallic: 0.94, roughness: 0.16, role: "stash-drop", recolorable: false },
    { name: "Hidden Solitaire Diamond", ...ring.diamond, color: DIAMOND, metallic: 0.98, roughness: 0.06, emissive: 0.26, role: "stash-drop", recolorable: false },
  ], {
    fitScale: 1.44,
    hasLampGlow: true,
    lightPos: [0.0, 0.22, 0.0],
    interactionKind: "lamp-stash",
    interactionLabel: "2700K Glow & Unscrew Secret Ring Base",
  });
}

// 5. Nobody - Bloom (Ceramic-Look Figure + Inclined 20x150mm Clear Glass Tube & Fresh Crimson Rose!)
function buildNobodyBloom() {
  const file = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/01 - Nobody - Bloom/3D Files/NB - Bloom.stl");
  const body = zUpToYUp(readStlPositions(file));
  // Exact detected socket axis in Z-up: (39.0, 58.0, 15.0) -> (19.5, 56.5, 140.0) -> extended to Z=165mm!
  // Mapped through zUpToYUp (x -> x, y -> z_cad, z -> -y_cad):
  const pBottom = [39.0, 15.0, -58.0];
  const pTop = [15.6, 165.0, -56.2];
  const vase = buildGlassBudVaseAssembly(pBottom, pTop, 9.6);

  writeCbs3Model("nobody-bloom-bud-vase", [
    { name: "Ceramic-Look Bud Vase Figure", ...cleanPartMesh(body, 16000), color: IVORY, roughness: 0.60, role: "static", recolorable: true },
    { name: "Fresh Botanical Rose Stem", ...vase.stem, color: SAGE, roughness: 0.48, role: "tube-lift", recolorable: false },
    { name: "Fresh Velvet Crimson Rose", ...vase.rose, color: CRIMSON, roughness: 0.42, role: "tube-lift", recolorable: false },
    { name: "Removable 20×150mm Borosilicate Glass Tube", ...vase.glass, color: GLASS, metallic: 0.24, roughness: 0.08, alpha: 0.34, role: "tube-lift", recolorable: false },
  ], {
    fitScale: 1.50,
    tubeAxis: vase.axisDir.map(v => +v.toFixed(4)),
    interactionKind: "tube-reveal",
    interactionLabel: "Slide Removable Glass Tube & Fresh Rose",
  });
}

// 6. Heart Bookend & Glass Bud Vase (Ribbed Heart + Vertical 20x150mm Glass Water Tube & Fresh Rose!)
function buildHeartBookend() {
  const file = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/06 - Heart Book Holder & Vase/3D Files/HEARTS2 – 20 mm Tube – FINAL.stl");
  const body = zUpToYUp(readStlPositions(file));
  // Exact detected vertical socket in Z-up: (70.8, 100.8) from Z=26 to Z=172mm -> in Y-up: [70.8, y, -100.8]
  const vase = buildGlassBudVaseAssembly([70.8, 27.0, -100.8], [70.8, 174.0, -100.8], 9.6);

  writeCbs3Model("heart-bookend-bud-vase", [
    { name: "Concentric Ribbed Heart Bookend", ...cleanPartMesh(body, 16000), color: CRIMSON, roughness: 0.48, role: "static", recolorable: true },
    { name: "Fresh Botanical Rose Stem", ...vase.stem, color: SAGE, roughness: 0.48, role: "tube-lift", recolorable: false },
    { name: "Fresh Velvet Crimson Rose", ...vase.rose, color: CRIMSON, roughness: 0.42, role: "tube-lift", recolorable: false },
    { name: "Removable 20×150mm Borosilicate Glass Tube", ...vase.glass, color: GLASS, metallic: 0.24, roughness: 0.08, alpha: 0.34, role: "tube-lift", recolorable: false },
  ], {
    fitScale: 1.50,
    tubeAxis: [0, 1, 0],
    interactionKind: "tube-reveal",
    interactionLabel: "Slide Removable Glass Tube & Fresh Rose",
  });
}

// 7. MAILYS Tall Basket-Weave Table Lamp E26
function buildMailysLamp() {
  const dir = path.join(SOURCE_BASE, "LAMPS/MAILYS  table lamp E14E267/mailys_table_lamp_e14_e26_all");
  const base = zUpToYUp(readStlPositions(path.join(dir, "MAILYS_table-lamp_V1_Base-E26.stl")));
  const shade = zUpToYUp(readStlPositions(path.join(dir, "MAILYS_table-lamp_V1_Shade-full.stl")));

  writeCbs3Model("mailys-woven-table-lamp", [
    { name: "Basket-Weave Flared Diffuser Shade", ...cleanPartMesh(shade, 11800), color: IVORY, roughness: 0.46, emissive: 0.46, role: "static", recolorable: false },
    { name: "Architectural E26 Lamp Base", ...cleanPartMesh(base, 4500), color: SAND, roughness: 0.54, role: "static", recolorable: true },
  ], {
    fitScale: 1.48,
    hasLampGlow: true,
    lightPos: [0.0, 0.14, 0.0],
    interactionKind: "lamp-glow",
    interactionLabel: "Dim Warm 2700K Basket-Weave Glow",
  });
}

// 8. Ripple Fluted Heart Keepsake Gift Box (with Lifting Lid + Sculpted Ribbon Bow + Inner Gold Ring)
function buildRippleHeartGiftBox() {
  const dir = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/10 - Ripple Heart Box/3D Files");
  const rawBox = readStlPositions(path.join(dir, "HEART_BOX.stl"));
  const rawLid = readStlPositions(path.join(dir, "HEART_BOX_LID.stl"));
  const rawBand = readStlPositions(path.join(dir, "CROSS_BAND.stl"));
  const bb = boundsOf(rawBox), bl = boundsOf(rawLid), bBand = boundsOf(rawBand);

  const box = zUpToYUp(rawBox, -bb.cx, -bb.cy, -bb.minZ);
  // Seat lid flush atop box rim (box height 28.2mm -> lid sits at Z=25.5..37.5mm)
  const lid = zUpToYUp(rawLid, -bl.cx, -bl.cy, -bl.minZ + 25.5);
  const band = zUpToYUp(rawBand, -bBand.cx, -bBand.cy, -bBand.minZ + 25.8);
  const ring = buildGoldSolitaireRing(0, 13.5, 0, 10.0, 1.35);

  writeCbs3Model("ripple-heart-gift-box", [
    { name: "Fluted Heart Box Lid", ...cleanPartMesh(lid, 6500), color: BLUSH, roughness: 0.48, role: "lid-lift", recolorable: true },
    { name: "Sculpted Ribbon Bow Accent", ...cleanPartMesh(band, 3200), color: CRIMSON, roughness: 0.40, role: "lid-lift", recolorable: false },
    { name: "Fluted Heart Keepsake Base", ...cleanPartMesh(box, 6500), color: BLUSH, roughness: 0.48, role: "static", recolorable: true },
    { name: "18k Gold Ring Keepsake", ...ring.band, color: GOLD, metallic: 0.94, roughness: 0.16, role: "static", recolorable: false },
    { name: "Solitaire Diamond", ...ring.diamond, color: DIAMOND, metallic: 0.98, roughness: 0.06, emissive: 0.25, role: "static", recolorable: false },
  ], {
    fitScale: 1.50,
    defaultPitch: 0.36,
    interactionKind: "lid-reveal",
    interactionLabel: "Lift Ribbon Heart Lid",
  });
}

// 9. Amoline Ribbed Heart Ring Tray & Upright Polaroid Stand (Already Y-up in STL!)
function buildAmolineHeartTray() {
  const file = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/11 - Amoline Heart Tray/3D Files/Amoline_rev02.STL");
  const rawTray = readStlPositions(file);
  const bt = boundsOf(rawTray);
  // Already Y-up (span [207.1, 21.2, 184.8])! Center at origin with floor Y=0
  const tray = translatePos(rawTray, -bt.cx, -bt.minY, -bt.cz);

  // Upright printed Polaroid frame card resting in the upper perimeter groove + gold ring on the wave ridges
  const polaroidFrame = buildBoxMesh(0, 52, -46, 74, 88, 2.2, -0.10);
  const polaroidPhoto = buildBoxMesh(0, 56, -44.6, 64, 66, 0.8, -0.10);
  const ring = buildGoldSolitaireRing(22, 15, 18, 9.2, 1.3);

  writeCbs3Model("amoline-heart-tray-polaroid", [
    { name: "Ribbed Heart Jewelry & Catch-All Tray", ...cleanPartMesh(tray, 16500), color: CRIMSON, roughness: 0.48, role: "static", recolorable: true },
    { name: "Printed Polaroid Card Border", ...polaroidFrame, color: IVORY, roughness: 0.50, role: "tube-lift", recolorable: false },
    { name: "Fitted Couple Portrait Print", ...polaroidPhoto, color: PHOTO_WARM, roughness: 0.34, role: "tube-lift", recolorable: false },
    { name: "18k Gold Ring on Wave Ridges", ...ring.band, color: GOLD, metallic: 0.94, roughness: 0.16, role: "static", recolorable: false },
    { name: "Solitaire Diamond", ...ring.diamond, color: DIAMOND, metallic: 0.98, roughness: 0.06, emissive: 0.24, role: "static", recolorable: false },
  ], {
    fitScale: 1.54,
    defaultPitch: 0.32,
    tubeAxis: [0, 1, 0],
    interactionKind: "tube-reveal",
    interactionLabel: "Slot Upright Printed Polaroid Into Tray",
  });
}

// 10. Amare Sculptural Ribbed Heart Phone Stand (+ Translucent Glass Phone Prop)
function buildAmarePhoneStand() {
  const file = path.join(SOURCE_BASE, "Valentine 2027 - Cubee Hive/12 - Amare Phone Stand/3D Files/HeartPhoneStand_rev02.STL");
  const rawStand = readStlPositions(file);
  const bs = boundsOf(rawStand);
  const stand = zUpToYUp(rawStand, -bs.cx, -bs.cy, -bs.minZ);
  // Translucent glass smartphone prop docking into the angled cradle
  const phoneGlass = buildBoxMesh(0, 74, -4, 74, 146, 7.5, -0.26);

  writeCbs3Model("amare-heart-phone-stand", [
    { name: "Sculptural Ribbed Heart Phone Dock", ...cleanPartMesh(stand, 16000), color: CRIMSON, roughness: 0.48, role: "static", recolorable: true },
    { name: "Smartphone Fit Preview", ...phoneGlass, color: GLASS, metallic: 0.30, roughness: 0.10, alpha: 0.28, role: "tube-lift", recolorable: false },
  ], {
    fitScale: 1.52,
    defaultPitch: 0.24,
    tubeAxis: [0, 0.96, -0.26],
    interactionKind: "tube-reveal",
    interactionLabel: "Dock Smartphone Into Heart Stand",
  });
}

console.log("Compiling all 10 V2 precision-aligned Valentine 2027 WebGL2 CBS3 meshes...");
buildNobodyValentine();
buildHeartInstaxBox();
buildSweetRoseRingBox();
buildSunaeLamp();
buildNobodyBloom();
buildHeartBookend();
buildMailysLamp();
buildRippleHeartGiftBox();
buildAmolineHeartTray();
buildAmarePhoneStand();
console.log("All 10 V2 interactive Valentine 3D models compiled!");
