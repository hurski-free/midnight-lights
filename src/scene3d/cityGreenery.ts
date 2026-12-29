import type { BiomeSample } from '../data/planetMap';
import type { TriFn } from './buildingPrimitives';
import type { CityContext } from './cityContext';

function makeRng(seed: number): () => number {
  let s = ((seed ^ 0x9e3779b9) * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isSpotClear(ctx: CityContext, x: number, z: number, radius: number): boolean {
  if (z + radius > ctx.getCoastZ(x) - 2.2) return false;

  for (const lp of ctx.launchPads) {
    if (Math.hypot(x - lp.x, z - lp.z) < radius + 4.8) return false;
  }

  for (const p of ctx.plazas) {
    if (p.shape === 'circle') {
      if (Math.hypot(x - p.cx, z - p.cz) < Math.max(p.rx, p.rz) + radius + 0.6) return false;
    } else if (
      Math.abs(x - p.cx) < p.rx + radius + 0.6 &&
      Math.abs(z - p.cz) < p.rz + radius + 0.6
    ) {
      return false;
    }
  }

  for (const seg of ctx.roads) {
    if (ctx.pointToSegDist(x, z, seg) < seg.halfW + radius + 0.55) return false;
  }

  for (const b of ctx.buildings) {
    const dx = x - b.cx;
    const dz = z - b.cz;
    if (dx * dx + dz * dz > (b.boundR + radius + 0.8) ** 2) continue;
    const lx = dx * b.cos + dz * b.sin;
    const lz = -dx * b.sin + dz * b.cos;
    if (Math.abs(lx) < b.wx + radius + 0.45 && Math.abs(lz) < b.wz + radius + 0.45) {
      return false;
    }
  }

  return true;
}

function drawFoliagePuff(
  pushTri: TriFn,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  cr: number,
  cg: number,
  cb: number
): void {
  const segs = 8;
  const yBot = cy - ry * 0.65;
  const yLow = cy - ry * 0.15;
  const yHigh = cy + ry * 0.52;
  const yTop = cy + ry;

  for (let i = 0; i < segs; i++) {
    const a1 = (i / segs) * Math.PI * 2;
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const c2 = Math.cos(a2);
    const s2 = Math.sin(a2);

    const lx1 = cx + c1 * rx * 0.88;
    const lz1 = cz + s1 * rz * 0.88;
    const lx2 = cx + c2 * rx * 0.88;
    const lz2 = cz + s2 * rz * 0.88;

    const hx1 = cx + c1 * rx * 0.62;
    const hz1 = cz + s1 * rz * 0.62;
    const hx2 = cx + c2 * rx * 0.62;
    const hz2 = cz + s2 * rz * 0.62;

    const sideShade = 0.86 + 0.14 * c1;
    // Нижний пояс
    pushTri(cx, yBot, cz, lx2, yLow, lz2, lx1, yLow, lz1, cr * 0.68, cg * 0.68, cb * 0.68);
    // Средний округлый пояс
    pushTri(lx1, yLow, lz1, lx2, yLow, lz2, hx2, yHigh, hz2, cr * sideShade, cg * sideShade, cb * sideShade);
    pushTri(lx1, yLow, lz1, hx2, yHigh, hz2, hx1, yHigh, hz1, cr * sideShade, cg * sideShade, cb * sideShade);
    // Скруглённая макушка
    pushTri(hx1, yHigh, hz1, hx2, yHigh, hz2, cx, yTop, cz, cr * 1.12, cg * 1.12, cb * 1.12);
  }
}

function drawBush(
  pushTri: TriFn,
  px: number,
  pz: number,
  baseY: number,
  r: number,
  h: number,
  tint: number,
  sample: BiomeSample,
  variant = 0
): void {
  const isDesert = sample.biome === 'desert';
  const isSnow = sample.biome === 'snow';
  const cr = isSnow ? 0.16 + tint * 0.4 : isDesert ? 0.21 + tint : 0.08 + tint;
  const cg = isSnow ? 0.24 + tint * 0.5 : isDesert ? 0.24 + tint : 0.22 + tint * 1.2;
  const cb = isSnow ? 0.26 : isDesert ? 0.10 : 0.07;

  // Центральная пышная шапка куста
  drawFoliagePuff(
    pushTri,
    px,
    baseY + h * 0.48,
    pz,
    r * 0.72,
    h * 0.52,
    r * 0.72,
    cr,
    cg,
    cb
  );

  // 3 боковых перекрывающихся побега для естественной асимметричной кроны
  const lobeCount = 3;
  const baseAng = (variant * 1.91) % (Math.PI * 2);
  for (let i = 0; i < lobeCount; i++) {
    const a = baseAng + (i / lobeCount) * Math.PI * 2 + 0.35;
    const dist = r * 0.44;
    const lx = px + Math.cos(a) * dist;
    const lz = pz + Math.sin(a) * dist;
    const lr = r * (0.52 + (i % 2) * 0.08);
    const lh = h * (0.40 + ((i + variant) % 2) * 0.07);
    const shade = 0.92 + (i % 3) * 0.06;
    drawFoliagePuff(
      pushTri,
      lx,
      baseY + lh * 0.85,
      lz,
      lr,
      lh,
      lr,
      cr * shade,
      cg * shade,
      cb * shade
    );
  }

  if (baseY <= 0.15) {
    const sy = 0.215;
    const ty = sy + 0.002;
    pushTri(px - r * 0.8, sy, pz, px + r * 0.8, sy, pz, px, ty, pz, 0.02, 0.03, 0.06, 0.25, h);
    pushTri(px, sy, pz - r * 0.8, px, sy, pz + r * 0.8, px, ty, pz, 0.02, 0.03, 0.06, 0.25, h);
  }
}

function drawSmallStreetTree(
  pushTri: TriFn,
  px: number,
  pz: number,
  baseY: number,
  scale: number,
  variant: number,
  sample: BiomeSample
): void {
  if (sample.biome === 'desert') {
    const h = (1.5 + (variant % 3) * 0.45) * scale;
    const w = 0.18 * scale;
    pushTri(px - w, baseY, pz + w, px + w, baseY, pz + w, px, baseY + h, pz, 0.14, 0.22, 0.10);
    pushTri(px + w, baseY, pz - w, px - w, baseY, pz - w, px, baseY + h, pz, 0.11, 0.18, 0.08);
    return;
  }

  const tw = 0.16 * scale;
  const th = 1.25 * scale;
  pushTri(px - tw, baseY, pz + tw, px + tw, baseY, pz + tw, px, baseY + th, pz, 0.18, 0.11, 0.06);
  pushTri(px + tw, baseY, pz - tw, px - tw, baseY, pz - tw, px, baseY + th, pz, 0.14, 0.09, 0.05);

  const isPine = sample.biome === 'snow' || variant % 3 === 0;
  const treeH = (isPine ? 4.4 : 3.4) * scale;
  const crownR = (isPine ? 1.15 : 1.35) * scale;
  const tint = ((variant % 5) - 2) * 0.014;

  if (baseY <= 0.15) {
    const sy = 0.215;
    const ty = sy + 0.003;
    pushTri(px - crownR * 0.65, sy, pz, px + crownR * 0.65, sy, pz, px, ty, pz, 0.02, 0.03, 0.06, 0.25, treeH);
    pushTri(px, sy, pz - crownR * 0.65, px, sy, pz + crownR * 0.65, px, ty, pz, 0.02, 0.03, 0.06, 0.25, treeH);
  }

  if (isPine) {
    const isSnow = sample.biome === 'snow';
    for (let tier = 0; tier < 2; tier++) {
      const y0 = baseY + (0.85 + tier * 1.15) * scale;
      const y1 = y0 + 2.2 * scale;
      const r = (1.2 - tier * 0.3) * scale;
      const cr = isSnow ? 0.15 : 0.06 + tint * 0.5;
      const cg = isSnow ? 0.23 + tint : 0.19 + tint;
      const cb = isSnow ? 0.25 : 0.08;
      pushTri(px - r, y0, pz, px, y0, pz + r, px, y1, pz, cr * 1.1, cg * 1.1, cb);
      pushTri(px, y0, pz + r, px + r, y0, pz, px, y1, pz, cr * 0.92, cg * 0.92, cb);
      pushTri(px + r, y0, pz, px, y0, pz - r, px, y1, pz, cr * 0.82, cg * 0.82, cb);
      pushTri(px, y0, pz - r, px - r, y0, pz, px, y1, pz, cr, cg, cb);
    }
  } else {
    const cr = 0.09 + tint;
    const cg = 0.24 + tint * 1.2;
    const cb = 0.07;
    const crownBaseY = baseY + 1.05 * scale;
    const crownH = (treeH - 1.05 * scale) * 0.56;

    // Основная скруглённая крона + 2 боковые кроны для пышного силуэта
    drawFoliagePuff(pushTri, px, crownBaseY + crownH, pz, crownR * 0.92, crownH, crownR * 0.92, cr, cg, cb);
    const ang = (variant * 2.1) % (Math.PI * 2);
    const off = crownR * 0.38;
    drawFoliagePuff(
      pushTri,
      px + Math.cos(ang) * off,
      crownBaseY + crownH * 0.82,
      pz + Math.sin(ang) * off,
      crownR * 0.68,
      crownH * 0.75,
      crownR * 0.68,
      cr * 0.94,
      cg * 0.96,
      cb * 0.94
    );
    drawFoliagePuff(
      pushTri,
      px - Math.cos(ang) * off,
      crownBaseY + crownH * 0.88,
      pz - Math.sin(ang) * off,
      crownR * 0.64,
      crownH * 0.72,
      crownR * 0.64,
      cr * 1.05,
      cg * 1.05,
      cb * 1.02
    );
  }
}

export function populateCityGreenery(ctx: CityContext, seed: number, sample: BiomeSample): void {
  const rng = makeRng(seed + 4099);
  const placed: { x: number; z: number; r: number }[] = [];

  const tryPlace = (x: number, z: number, r: number, kind: 'bush' | 'tree', variant: number): boolean => {
    for (const other of placed) {
      if (Math.hypot(x - other.x, z - other.z) < r + other.r + 0.55) return false;
    }
    if (!isSpotClear(ctx, x, z, r)) return false;
    placed.push({ x, z, r });
    const baseY = Math.max(0, ctx.getGroundY(x, z) - 0.05);
    if (kind === 'bush') {
      const bh = (0.72 + rng() * 0.52) * (r / 0.9);
      drawBush(ctx.pushTri, x, z, baseY, r, bh, (rng() - 0.5) * 0.032, sample, variant);
    } else {
      const sc = 0.75 + rng() * 0.42;
      drawSmallStreetTree(ctx.pushTri, x, z, baseY, sc, variant, sample);
    }
    return true;
  };

  // 1. Двойной зелёный пояс из пышных кустов и деревьев вокруг площадей
  for (let pIdx = 0; pIdx < ctx.plazas.length; pIdx++) {
    const p = ctx.plazas[pIdx];
    const innerR = p.ringR + 2.8;
    const count = 22;
    for (let i = 0; i < count; i++) {
      if (rng() < 0.14) continue;
      const a = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.12;
      const px = p.cx + Math.cos(a) * innerR;
      const pz = p.cz + Math.sin(a) * innerR;
      const isTree = i % 3 === 0;
      tryPlace(px, pz, isTree ? 1.25 : 0.95, isTree ? 'tree' : 'bush', seed + pIdx * 13 + i);
    }
    const outerR = p.ringR + 6.2;
    for (let i = 0; i < 16; i++) {
      if (rng() < 0.35) continue;
      const a = (i / 16) * Math.PI * 2 + 0.2 + (rng() - 0.5) * 0.18;
      const px = p.cx + Math.cos(a) * outerR;
      const pz = p.cz + Math.sin(a) * outerR;
      const isTree = i % 2 === 0;
      tryPlace(px, pz, isTree ? 1.3 : 1.0, isTree ? 'tree' : 'bush', seed + pIdx * 29 + i);
    }
  }
  // 2. Плотные аллеи и кустарники вдоль улиц (~80% сегментов)
  for (let rIdx = 0; rIdx < ctx.roads.length; rIdx++) {
    const seg = ctx.roads[rIdx];
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    if (len < 10) continue;
    // Оставляем только 1 из 5 сегментов без аллеи для естественного ритма застройки
    if ((rIdx + seed) % 5 === 0) continue;
    const yaw = Math.atan2(dz, dx);
    const step = 5.4;
    const steps = Math.floor(len / step);
    for (let s = 1; s < steps; s++) {
      if (rng() < 0.18) continue;
      const t = s / steps;
      const bx = seg.x1 + dx * t;
      const bz = seg.z1 + dz * t;
      for (const side of [-1, 1]) {
        if (rng() < 0.22) continue;
        const isTree = rng() < 0.38;
        const rad = isTree ? 1.15 + rng() * 0.25 : 0.85 + rng() * 0.35;
        const curbOffset = seg.halfW + rad + 0.75 + rng() * 0.55;
        const px = bx - Math.sin(yaw) * curbOffset * side;
        const pz = bz + Math.cos(yaw) * curbOffset * side;
        tryPlace(px, pz, rad, isTree ? 'tree' : 'bush', seed + rIdx * 19 + s + (side > 0 ? 7 : 0));
      }
    }
  }
  // 3. Небольшие зелёные рощицы и кустарники в свободных зонах внутри кварталов
  let maxExtent = 95;
  for (const b of ctx.buildings) {
    const d = Math.hypot(b.cx, b.cz);
    if (d > maxExtent && d < 220) maxExtent = d;
  }
  const clusterCount = Math.min(36, Math.max(14, Math.round(maxExtent * 0.22)));
  for (let c = 0; c < clusterCount; c++) {
    const ang = rng() * Math.PI * 2;
    const dist = 14 + rng() * (maxExtent * 0.88);
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;
    const itemsInCluster = 3 + Math.floor(rng() * 4);
    for (let k = 0; k < itemsInCluster; k++) {
      const ka = rng() * Math.PI * 2;
      const kd = rng() * 4.5;
      const isTree = k === 0 || rng() < 0.35;
      const rad = isTree ? 1.2 + rng() * 0.3 : 0.88 + rng() * 0.38;
      tryPlace(
        cx + Math.cos(ka) * kd,
        cz + Math.sin(ka) * kd,
        rad,
        isTree ? 'tree' : 'bush',
        seed + c * 31 + k
      );
    }
  }
}
