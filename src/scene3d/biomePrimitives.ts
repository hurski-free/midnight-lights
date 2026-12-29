import type { BiomeSample } from '../data/planetMap';
import type { TriFn } from './buildingPrimitives';

export function sampleGroundHeight(x: number, z: number, seed: number, sample: BiomeSample): number {
  const dist = Math.hypot(x, z);
  const flatRadius = 155;
  if (dist <= flatRadius) return 0;
  if (sample.nearWater && z > 75) return 0;

  const t = Math.min(1, (dist - flatRadius) / 360);
  const smooth = t * t * (3 - 2 * t);

  // Широкая региональная маска: открытая равнина/долина в 65-75% направлений и 1-2 гряды сбоку
  const macro =
    Math.sin(x * 0.0042 + seed * 1.9) * 0.55 +
    Math.cos(z * 0.0038 - seed * 1.3) * 0.45 +
    Math.sin((x - z) * 0.0031 + seed * 0.7) * 0.35;
  const hillMask = Math.max(0, Math.min(1, (macro - 0.12) / 0.85));

  const n1 = Math.sin(x * 0.011 + seed * 1.7) * Math.cos(z * 0.011 - seed * 1.1);
  const n2 = Math.sin(x * 0.024 - z * 0.021 + seed * 2.3) * 0.42;
  const detail = Math.max(0, (n1 + n2 + 0.85) * 0.55);

  const amp = sample.biome === 'desert' ? 14 : 22 + sample.mountainFactor * 28;
  return detail * hillMask * amp * smooth;
}

export function sampleMeshSurfaceY(x: number, z: number, seed: number, sample: BiomeSample): number {
  const span = 660;
  const cells = 112;
  const step = (span * 2) / cells;
  const ix = Math.max(0, Math.min(cells - 1, Math.floor((x + span) / step)));
  const iz = Math.max(0, Math.min(cells - 1, Math.floor((z + span) / step)));
  const x0 = -span + ix * step, x1 = x0 + step;
  const z0 = -span + iz * step, z1 = z0 + step;
  const u = Math.max(0, Math.min(1, (x - x0) / step));
  const v = Math.max(0, Math.min(1, (z - z0) / step));
  const y00 = sampleGroundHeight(x0, z0, seed, sample);
  const y11 = sampleGroundHeight(x1, z1, seed, sample);
  if (v >= u) {
    const y01 = sampleGroundHeight(x0, z1, seed, sample);
    return y00 + v * (y01 - y00) + u * (y11 - y01);
  }
  const y10 = sampleGroundHeight(x1, z0, seed, sample);
  return y00 + u * (y10 - y00) + v * (y11 - y10);
}

function isAridBiome(sample: BiomeSample): boolean {
  return sample.biome === 'desert' || sample.groundRgb.r > sample.groundRgb.g * 1.08;
}

function terrainColorAt(x: number, z: number, y: number, seed: number, sample: BiomeSample): number[] {
  const { r: gr, g: gg, b: gb } = sample.groundRgb;
  const macro = Math.sin(x * 0.018 + seed * 2.1) * Math.cos(z * 0.017 - seed * 1.4);
  const meso = Math.sin((x * 0.052 - z * 0.048) + seed * 3.7);
  const micro = Math.cos((x * 0.12 + z * 0.11) + seed * 1.9);
  const shift = macro * 0.038 + meso * 0.022 + micro * 0.01;
  const rockSlope = Math.min(1, Math.max(0, (y - 12) / 24));

  if (sample.biome === 'snow') {
    const shade = shift + Math.min(0.08, y * 0.0022);
    return new Array(
      Math.max(0.14, Math.min(0.46, gr + shade * 0.9)),
      Math.max(0.18, Math.min(0.46, gg + shade * 0.95)),
      Math.max(0.24, Math.min(0.48, gb + shade * 0.8))
    );
  }
  if (isAridBiome(sample)) {
    let r = gr + shift * 1.15;
    let g = gg + shift * 0.88;
    let b = gb + shift * 0.42;
    r = r * (1 - rockSlope * 0.35) + 0.27 * rockSlope * 0.35;
    g = g * (1 - rockSlope * 0.35) + 0.22 * rockSlope * 0.35;
    b = b * (1 - rockSlope * 0.35) + 0.17 * rockSlope * 0.35;
    return new Array(Math.max(0.12, Math.min(0.44, r)), Math.max(0.09, Math.min(0.38, g)), Math.max(0.04, Math.min(0.26, b)));
  }

  let r = gr * (1 + shift * 0.55) + shift * 0.35;
  let g = gg * (1 + shift * 0.65) + shift * 0.42;
  let b = gb * (1 + shift * 0.45) + shift * 0.22;
  r = r * (1 - rockSlope * 0.42) + 0.21 * rockSlope * 0.42;
  g = g * (1 - rockSlope * 0.42) + 0.21 * rockSlope * 0.42;
  b = b * (1 - rockSlope * 0.42) + 0.22 * rockSlope * 0.42;
  return new Array(Math.max(0.04, Math.min(0.43, r)), Math.max(0.04, Math.min(0.43, g)), Math.max(0.04, Math.min(0.43, b)));
}

function buildTerrainMesh(pushTri: TriFn, seed: number, sample: BiomeSample): void {
  const span = 660;
  const cells = 112;
  const step = (span * 2) / cells;
  for (let ix = 0; ix < cells; ix++) {
    const x0 = -span + ix * step, x1 = x0 + step;
    for (let iz = 0; iz < cells; iz++) {
      const z0 = -span + iz * step, z1 = z0 + step;
      const y00 = sampleGroundHeight(x0, z0, seed, sample), y10 = sampleGroundHeight(x1, z0, seed, sample);
      const y11 = sampleGroundHeight(x1, z1, seed, sample), y01 = sampleGroundHeight(x0, z1, seed, sample);
      const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
      const cy = (y00 + y10 + y11 + y01) * 0.25;
      const cA = terrainColorAt(cx - step * 0.2, cz - step * 0.2, cy, seed, sample);
      const cB = terrainColorAt(cx + step * 0.2, cz + step * 0.2, cy, seed, sample);
      pushTri(x0, y00, z0, x0, y01, z1, x1, y11, z1, cA[0], cA[1], cA[2]);
      pushTri(x0, y00, z0, x1, y11, z1, x1, y10, z0, cB[0], cB[1], cB[2]);
    }
  }
}

function addMountainRidge(
  pushTri: TriFn, cx: number, cz: number, rx: number, rz: number, h: number, seed: number, isSnow: boolean
): void {
  const sides = 7;
  const peakX = cx + Math.sin(seed * 3.1) * rx * 0.22, peakZ = cz + Math.cos(seed * 2.7) * rz * 0.22;
  const bR = isSnow ? 0.21 : 0.11, bG = isSnow ? 0.26 : 0.13, bB = isSnow ? 0.34 : 0.17;
  const pR = isSnow ? 0.36 : 0.24, pG = isSnow ? 0.40 : 0.26, pB = isSnow ? 0.46 : 0.30;
  const ringPts: number[][] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const jit = 0.76 + Math.abs(Math.sin(seed * 5.3 + i * 2.9)) * 0.44;
    ringPts.push(new Array(cx + Math.cos(a) * rx * jit, cz + Math.sin(a) * rz * jit));
  }
  for (let i = 0; i < sides; i++) {
    const p1 = ringPts[i], p2 = ringPts[(i + 1) % sides];
    const m1x = (p1[0] + peakX) * 0.5, m1z = (p1[1] + peakZ) * 0.5;
    const m2x = (p2[0] + peakX) * 0.5, m2z = (p2[1] + peakZ) * 0.5;
    const my = h * 0.56, sh = 0.85 + ((i % 3) * 0.11);
    pushTri(p1[0], 0, p1[1], p2[0], 0, p2[1], m2x, my, m2z, bR * sh, bG * sh, bB * sh);
    pushTri(p1[0], 0, p1[1], m2x, my, m2z, m1x, my, m1z, bR * sh, bG * sh, bB * sh);
    pushTri(m1x, my, m1z, m2x, my, m2z, peakX, h, peakZ, pR * sh, pG * sh, pB * sh);
  }
}

function addTreeOrDune(pushTri: TriFn, px: number, pz: number, rawY: number, idx: number, sample: BiomeSample): void {
  const baseY = Math.max(0, rawY - 0.35);
  if (isAridBiome(sample)) {
    if (idx % 3 === 0) {
      const h = 1.8 + (idx % 4) * 0.6;
      const w = 0.22;
      pushTri(px - w, baseY, pz + w, px + w, baseY, pz + w, px, baseY + h, pz, 0.14, 0.21, 0.10);
      pushTri(px + w, baseY, pz - w, px - w, baseY, pz - w, px, baseY + h, pz, 0.11, 0.17, 0.08);
      return;
    }
    const rx = 14 + (idx % 4) * 4, rz = 7 + (idx % 3) * 3, h = 2.0 + (idx % 3) * 0.9;
    pushTri(px - rx, baseY, pz, px, baseY, pz + rz, px + rx * 0.2, baseY + h, pz, 0.33, 0.26, 0.15);
    pushTri(px, baseY, pz + rz, px + rx, baseY, pz, px + rx * 0.2, baseY + h, pz, 0.28, 0.22, 0.12);
    pushTri(px + rx, baseY, pz, px, baseY, pz - rz, px + rx * 0.2, baseY + h, pz, 0.25, 0.19, 0.11);
    pushTri(px, baseY, pz - rz, px - rx, baseY, pz, px + rx * 0.2, baseY + h, pz, 0.30, 0.24, 0.14);
    return;
  }
  const biome = sample.biome;
  const scale = 0.9 + (idx % 5) * 0.25;
  const tw = 0.26 * scale, th = 1.6 * scale;
  pushTri(px - tw, baseY, pz + tw, px + tw, baseY, pz + tw, px, baseY + th, pz, 0.16, 0.10, 0.06);
  pushTri(px + tw, baseY, pz - tw, px - tw, baseY, pz - tw, px, baseY + th, pz, 0.13, 0.08, 0.05);
  addTreeCrown(pushTri, px, pz, baseY, scale, idx, biome);
}

function addTreeCrown(
  pushTri: TriFn, px: number, pz: number, baseY: number, scale: number, idx: number, biome: BiomeSample['biome']
): void {
  const isPine = biome === 'snow' || idx % 2 === 0;
  const treeH = (isPine ? 7.7 : 4.9) * scale;
  const crownR = (isPine ? 2.0 : 2.3) * scale;
  const sy = baseY + 0.25;
  const ty = sy + 0.004;
  pushTri(px - crownR * 0.7, sy, pz, px + crownR * 0.7, sy, pz, px, ty, pz, 0.02, 0.03, 0.06, 0.25, treeH);
  pushTri(px, sy, pz - crownR * 0.7, px, sy, pz + crownR * 0.7, px, ty, pz, 0.02, 0.03, 0.06, 0.25, treeH);

  const gTint = ((idx % 7) - 3) * 0.015;
  const autumn = biome !== 'snow' && idx % 9 === 0;
  if (isPine) {
    for (let tier = 0; tier < 3; tier++) {
      const y0 = baseY + (1.0 + tier * 1.8) * scale, y1 = y0 + 3.1 * scale, r = (2.1 - tier * 0.45) * scale;
      const cr = biome === 'snow' ? 0.14 : 0.05 + gTint * 0.5;
      const cg = biome === 'snow' ? 0.22 + gTint : 0.17 + gTint;
      const cb = biome === 'snow' ? 0.24 : 0.07;
      pushTri(px - r, y0, pz, px, y0, pz + r, px, y1, pz, cr * 1.12, cg * 1.12, cb);
      pushTri(px, y0, pz + r, px + r, y0, pz, px, y1, pz, cr * 0.92, cg * 0.92, cb);
      pushTri(px + r, y0, pz, px, y0, pz - r, px, y1, pz, cr * 0.80, cg * 0.80, cb);
      pushTri(px, y0, pz - r, px - r, y0, pz, px, y1, pz, cr, cg, cb);
    }
  } else {
    const y0 = baseY + 1.2 * scale, yMid = baseY + 3.1 * scale, yTop = baseY + 4.9 * scale, r = 2.4 * scale;
    const cr = autumn ? 0.28 + gTint : 0.09 + gTint, cg = autumn ? 0.18 + gTint : 0.21 + gTint, cb = 0.06;
    const pts = new Array(new Array(px - r, pz), new Array(px, pz + r), new Array(px + r, pz), new Array(px, pz - r));
    for (let s = 0; s < 4; s++) {
      const a = pts[s], b = pts[(s + 1) % 4];
      pushTri(px, y0, pz, b[0], yMid, b[1], a[0], yMid, a[1], cr * 0.85, cg * 0.85, cb);
      pushTri(a[0], yMid, a[1], b[0], yMid, b[1], px, yTop, pz, cr * 1.1, cg * 1.1, cb);
    }
  }
}

export function buildBiomeSurroundings(pushTri: TriFn, seed: number, sample: BiomeSample): void {
  buildTerrainMesh(pushTri, seed, sample);
  if (sample.mountainFactor > 0.25) {
    const ridgeCenterA = (seed * 1.37) % (Math.PI * 2);
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + Math.sin(seed + i) * 0.1;
      const ringR = 505 + Math.cos(seed * 1.7 + i * 2.3) * 45;
      const px = Math.cos(ang) * ringR;
      const pz = Math.sin(ang) * ringR;
      if (sample.nearWater && pz > 80) continue;

      // Размещаем хребет только в секторе возвышенности, оставляя 2/3 горизонта открытой равниной
      const angDiff = Math.atan2(Math.sin(ang - ridgeCenterA), Math.cos(ang - ridgeCenterA));
      const sectorWeight = Math.max(0, Math.cos(angDiff * 1.15));
      if (sectorWeight < 0.28) continue;

      const h = (38 + Math.abs(Math.sin(seed + i * 3.7)) * 64) * sample.mountainFactor * sectorWeight;
      const spread = 72 + (i % 4) * 22;
      addMountainRidge(pushTri, px, pz, spread, spread * 0.85, h, seed + i * 17, sample.biome === 'snow');
    }
  }
  const propCount = sample.biome === 'forest' ? 220 : 150;
  for (let i = 0; i < propCount; i++) {
    let h1 = Math.imul((seed + 11) ^ (i * 374761393), 1274126177);
    h1 = ((h1 ^ (h1 >>> 15)) >>> 0) / 4294967296;
    let h2 = Math.imul((seed + 53) ^ (i * 668265263), 2654435761);
    h2 = ((h2 ^ (h2 >>> 15)) >>> 0) / 4294967296;
    const ang = h1 * Math.PI * 2, dist = 235 + h2 * 185;
    const px = Math.cos(ang) * dist, pz = Math.sin(ang) * dist;
    if (sample.nearWater && pz > 65) continue;
    if (sample.mountainFactor > 0.3 && Math.hypot(px, pz) > 395) continue;
    addTreeOrDune(pushTri, px, pz, sampleGroundHeight(px, pz, seed, sample), i, sample);
  }
}
