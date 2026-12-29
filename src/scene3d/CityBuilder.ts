import type { BiomeSample } from '../data/planetMap';
import type { DistrictArchitecture } from '../types/world';
import {
  addBuilding,
  buildBiomeSurroundings,
  buildLaunchPad,
  pushPlaza,
  pushRoad,
  type TriFn
} from './buildingPrimitives';

export interface CityMeshData {
  pos: Float32Array;
  norm: Float32Array;
  col: Float32Array;
  count: number;
  solidCount: number;
}

interface RoadSeg {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfW: number;
}

interface PlacedBox {
  cx: number;
  cz: number;
  wx: number;
  wz: number;
  cos: number;
  sin: number;
  boundR: number;
}

interface PlazaZone {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  shape: 'rect' | 'circle';
  ringR: number;
}

function makeRng(seed: number): () => number {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function obbOverlap(a: PlacedBox, b: PlacedBox, gap: number): boolean {
  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;
  if (dx * dx + dz * dz > (a.boundR + b.boundR + gap) ** 2) return false;
  const axes = new Array(
    new Array(a.cos, a.sin),
    new Array(-a.sin, a.cos),
    new Array(b.cos, b.sin),
    new Array(-b.sin, b.cos)
  );
  for (const ax of axes) {
    const ux = ax[0];
    const uz = ax[1];
    const dist = Math.abs(dx * ux + dz * uz);
    const rA = (a.wx + gap) * Math.abs(a.cos * ux + a.sin * uz) + (a.wz + gap) * Math.abs(-a.sin * ux + a.cos * uz);
    const rB = b.wx * Math.abs(b.cos * ux + b.sin * uz) + b.wz * Math.abs(-b.sin * ux + b.cos * uz);
    if (dist >= rA + rB) return false;
  }
  return true;
}

class CityContext {
  roads: RoadSeg[] = [];
  buildings: PlacedBox[] = [];
  plazas: PlazaZone[] = [];
  launchPads: { x: number; z: number }[] = [];
  waterMinZ = 9999;

  constructor(readonly pushTri: TriFn) {}

  addPlaza(
    cx: number,
    cz: number,
    rx: number,
    rz: number,
    shape: 'rect' | 'circle',
    roadHalfW: number,
    minGap = 48
  ): boolean {
    const bound = shape === 'circle' ? Math.max(rx, rz) : Math.hypot(rx, rz);
    if (cz + bound > this.waterMinZ - 4.0) return false;
    for (const p of this.plazas) {
      const pBound = p.shape === 'circle' ? Math.max(p.rx, p.rz) : Math.hypot(p.rx, p.rz);
      if (Math.hypot(cx - p.cx, cz - p.cz) < bound + pBound + minGap) return false;
    }
    const ringR = (shape === 'circle' ? Math.max(rx, rz) : Math.max(rx, rz)) + roadHalfW + 0.4;
    this.plazas.push({ cx, cz, rx, rz, shape, ringR });
    pushPlaza(this.pushTri, cx, cz, rx, rz, shape);

    if (shape === 'circle') {
      const segs = 24;
      for (let i = 0; i < segs; i++) {
        const a1 = (i / segs) * Math.PI * 2;
        const a2 = ((i + 1) / segs) * Math.PI * 2;
        this.addRawRoad(
          cx + Math.cos(a1) * ringR, cz + Math.sin(a1) * ringR,
          cx + Math.cos(a2) * ringR, cz + Math.sin(a2) * ringR,
          roadHalfW
        );
      }
    } else {
      const ox = rx + roadHalfW + 0.3;
      const oz = rz + roadHalfW + 0.3;
      this.addRawRoad(cx - ox, cz - oz, cx + ox, cz - oz, roadHalfW);
      this.addRawRoad(cx + ox, cz - oz, cx + ox, cz + oz, roadHalfW);
      this.addRawRoad(cx + ox, cz + oz, cx - ox, cz + oz, roadHalfW);
      this.addRawRoad(cx - ox, cz + oz, cx - ox, cz - oz, roadHalfW);
    }
    return true;
  }

  private isRoadRedundant(x1: number, z1: number, x2: number, z2: number, halfW: number): boolean {
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const pts = new Array(
      new Array(x1, z1),
      new Array((x1 + x2) * 0.5, (z1 + z2) * 0.5),
      new Array(x2, z2)
    );
    for (const r of this.roads) {
      const rAng = Math.atan2(r.z2 - r.z1, r.x2 - r.x1);
      if (Math.abs(Math.sin(ang - rAng)) >= 0.22) continue;
      if (pts.every((p) => this.pointToSegDist(p[0], p[1], r) < (r.halfW + halfW) * 1.15)) {
        return true;
      }
    }
    return false;
  }

  private addRawRoad(x1: number, z1: number, x2: number, z2: number, halfW: number): void {
    if (Math.hypot(x2 - x1, z2 - z1) < 3.0) return;
    if (this.isRoadRedundant(x1, z1, x2, z2, halfW)) return;
    this.roads.push({ x1, z1, x2, z2, halfW });
    pushRoad(this.pushTri, x1, z1, x2, z2, halfW);
  }

  addRoad(x1: number, z1: number, x2: number, z2: number, halfW: number): void {
    let segs: number[][] = new Array(new Array(x1, z1, x2, z2));
    for (const p of this.plazas) {
      const next: number[][] = [];
      const pad = halfW * 1.45;
      for (const s of segs) {
        if (p.shape === 'circle') {
          next.push(...this.clipSegByCircle(s[0], s[1], s[2], s[3], p.cx, p.cz, Math.max(p.rx, p.rz) + pad));
        } else {
          next.push(
            ...this.clipSegByBox(s[0], s[1], s[2], s[3], p.cx - p.rx - pad, p.cx + p.rx + pad, p.cz - p.rz - pad, p.cz + p.rz + pad)
          );
        }
      }
      segs = next;
    }
    for (const s of segs) {
      this.addRawRoad(s[0], s[1], s[2], s[3], halfW);
    }
  }

  private clipSegByCircle(x1: number, z1: number, x2: number, z2: number, cx: number, cz: number, r: number): number[][] {
    const dx = x2 - x1, dz = z2 - z1;
    const fx = x1 - cx, fz = z1 - cz;
    const a = dx * dx + dz * dz;
    if (a < 1e-6) return new Array(new Array(x1, z1, x2, z2));
    const b = 2 * (fx * dx + fz * dz);
    const c = fx * fx + fz * fz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc <= 0) return new Array(new Array(x1, z1, x2, z2));
    const sq = Math.sqrt(disc);
    const t0 = Math.max(0, (-b - sq) / (2 * a));
    const t1 = Math.min(1, (-b + sq) / (2 * a));
    if (t0 >= t1) return new Array(new Array(x1, z1, x2, z2));
    const out: number[][] = [];
    if (t0 > 0.01) out.push(new Array(x1, z1, x1 + dx * t0, z1 + dz * t0));
    if (t1 < 0.99) out.push(new Array(x1 + dx * t1, z1 + dz * t1, x2, z2));
    return out;
  }

  private clipSegByBox(
    x1: number, z1: number, x2: number, z2: number,
    minX: number, maxX: number, minZ: number, maxZ: number
  ): number[][] {
    const dx = x2 - x1, dz = z2 - z1;
    let t0 = 0, t1 = 1;
    const checks = new Array(
      new Array(-dx, x1 - minX), new Array(dx, maxX - x1),
      new Array(-dz, z1 - minZ), new Array(dz, maxZ - z1)
    );
    for (const c of checks) {
      const p = c[0], q = c[1];
      if (Math.abs(p) < 1e-6) {
        if (q < 0) return new Array(new Array(x1, z1, x2, z2));
      } else {
        const r = q / p;
        if (p < 0) { if (r > t1) return new Array(new Array(x1, z1, x2, z2)); if (r > t0) t0 = r; }
        else { if (r < t0) return new Array(new Array(x1, z1, x2, z2)); if (r < t1) t1 = r; }
      }
    }
    if (t0 >= t1) return new Array(new Array(x1, z1, x2, z2));
    const out: number[][] = [];
    if (t0 > 0.01) out.push(new Array(x1, z1, x1 + dx * t0, z1 + dz * t0));
    if (t1 < 0.99) out.push(new Array(x1 + dx * t1, z1 + dz * t1, x2, z2));
    return out;
  }

  pointToSegDist(px: number, pz: number, seg: RoadSeg): number {
    const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / lenSq));
    return Math.hypot(px - (seg.x1 + t * dx), pz - (seg.z1 + t * dz));
  }

  isSafeForLaunchPad(x: number, z: number, padR = 3.2): boolean {
    if (z + padR > this.waterMinZ - 2.0) return false;
    for (const p of this.launchPads) {
      if (Math.hypot(x - p.x, z - p.z) < padR * 2 + 6.0) return false;
    }
    for (const seg of this.roads) {
      if (this.pointToSegDist(x, z, seg) < seg.halfW + padR + 0.8) return false;
    }
    return true;
  }

  assignLaunchPads(targets: { x: number; y: number; z: number }[], outskirtR: number, rng: () => number): void {
    this.launchPads = [];
    for (let i = 0; i < targets.length; i++) {
      let chosen: { x: number; z: number } | null = null;
      for (const p of this.plazas) {
        if (p.rx < 7 || p.rz < 7) continue;
        const offsets = new Array(
          new Array(0, 0),
          new Array(-p.rx * 0.4, -p.rz * 0.4),
          new Array(p.rx * 0.4, p.rz * 0.4)
        );
        for (const off of offsets) {
          const cx = Math.round(p.cx + off[0]);
          const cz = Math.round(p.cz + off[1]);
          if (this.isSafeForLaunchPad(cx, cz)) { chosen = { x: cx, z: cz }; break; }
        }
        if (chosen) break;
      }
      if (!chosen) {
        for (let attempt = 0; attempt < 36; attempt++) {
          const ang = (i / Math.max(1, targets.length)) * Math.PI * 2 + attempt * 0.35 + rng() * 0.2;
          const r = outskirtR + (attempt % 4) * 5;
          const cx = Math.round(Math.cos(ang) * r);
          const cz = Math.round(Math.sin(ang) * r);
          if (this.isSafeForLaunchPad(cx, cz)) { chosen = { x: cx, z: cz }; break; }
        }
      }
      const finalPos = chosen ?? { x: Math.round(outskirtR + i * 10), z: 0 };
      this.launchPads.push(finalPos);
      targets[i].x = finalPos.x;
      targets[i].z = finalPos.z;
    }
  }

  canPlace(box: PlacedBox): boolean {
    if (box.cz + box.boundR > this.waterMinZ - 2.5) return false;
    for (const lp of this.launchPads) {
      if (Math.hypot(box.cx - lp.x, box.cz - lp.z) < box.boundR + 5.5) return false;
    }
    for (const p of this.plazas) {
      if (p.shape === 'circle') {
        if (Math.hypot(box.cx - p.cx, box.cz - p.cz) < Math.max(p.rx, p.rz) + box.boundR + 1.2) return false;
      } else if (Math.abs(box.cx - p.cx) < p.rx + box.boundR + 1.2 && Math.abs(box.cz - p.cz) < p.rz + box.boundR + 1.2) {
        return false;
      }
    }
    const corners = new Array(
      new Array(0, 0), new Array(-box.wx, -box.wz), new Array(box.wx, -box.wz),
      new Array(box.wx, box.wz), new Array(-box.wx, box.wz)
    );
    for (const seg of this.roads) {
      for (const c of corners) {
        const px = box.cx + c[0] * box.cos - c[1] * box.sin;
        const pz = box.cz + c[0] * box.sin + c[1] * box.cos;
        if (this.pointToSegDist(px, pz, seg) < seg.halfW + 0.75) return false;
      }
    }
    for (const other of this.buildings) {
      if (obbOverlap(box, other, 0.85)) return false;
    }
    return true;
  }

  tryBuilding(seed: number, cx: number, cz: number, wx: number, wz: number, h: number, yaw: number): boolean {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const box: PlacedBox = { cx, cz, wx, wz, cos, sin, boundR: Math.hypot(wx, wz) };
    if (!this.canPlace(box)) return false;
    this.buildings.push(box);
    addBuilding(this.pushTri, seed, cx, cz, wx, wz, h, yaw);
    return true;
  }
}

export function buildDistrictMesh(arch: DistrictArchitecture, sample: BiomeSample): CityMeshData {
  const pos: number[] = [];
  const norm: number[] = [];
  const col: number[] = [];
  const shPos: number[] = [];
  const shNorm: number[] = [];
  const shCol: number[] = [];
  const pushTri: TriFn = (x1, y1, z1, x2, y2, z2, x3, y3, z3, r, g, b, a = 1, customNormX) => {
    const isShadow = a < 0.5;
    const tPos = isShadow ? shPos : pos;
    const tNorm = isShadow ? shNorm : norm;
    const tCol = isShadow ? shCol : col;
    if (customNormX !== undefined) {
      const getVertH = (yv: number) => (yv <= 0 ? -yv : yv > 0.0955 ? customNormX : 0);
      const h1 = getVertH(y1);
      const h2 = getVertH(y2);
      const h3 = getVertH(y3);
      const groundY = y1 > 0.15 ? y1 : 0.095;
      tPos.push(x1, groundY, z1, x2, groundY, z2, x3, groundY, z3);
      tNorm.push(h1, h1 > 0.01 ? 1 : 0, 0, h2, h2 > 0.01 ? 1 : 0, 0, h3, h3 > 0.01 ? 1 : 0, 0);
    } else {
      const ux = x2 - x1, uy = y2 - y1, uz = z2 - z1;
      const vx = x3 - x1, vy = y3 - y1, vz = z3 - z1;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      if (Math.abs(ny) > 0.98) { nx = 0; ny = 1; nz = 0; }
      tPos.push(x1, y1, z1, x2, y2, z2, x3, y3, z3);
      tNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    tCol.push(r, g, b, a, r, g, b, a, r, g, b, a);
  };

  buildBiomeSurroundings(pushTri, arch.seed, sample);

  const ctx = new CityContext(pushTri);
  const rawPop = arch.population ?? 0;
  const districtCount = arch.allLaunchPositions?.length ?? 1;
  let tier: 'town' | 'city' | 'metropolis' = 'town';
  if (arch.tier === 'metropolis' || arch.tier === 'city' || arch.tier === 'town') {
    tier = arch.tier;
  } else if (arch.layout === 'radial_metropolis' || arch.maxHeight >= 26 || rawPop >= 500000 || districtCount >= 4) {
    tier = 'metropolis';
  } else if (arch.layout !== 'village' || arch.maxHeight >= 15 || rawPop >= 20000 || districtCount >= 2) {
    tier = 'city';
  }
  const pop = Math.max(
    rawPop,
    tier === 'town' ? 2500 : tier === 'city' ? 95000 : 1600000
  );
  const targets = arch.allLaunchPositions && arch.allLaunchPositions.length > 0
    ? arch.allLaunchPositions
    : new Array(arch.launchPos);

  buildSmartSettlement(ctx, arch.seed, tier, pop, sample.nearWater, targets);

  for (const lp of ctx.launchPads) {
    buildLaunchPad(pushTri, lp.x, 0.08, lp.z);
  }
  const solidCount = pos.length / 3;
  for (let i = 0; i < shPos.length; i++) pos.push(shPos[i]);
  for (let i = 0; i < shNorm.length; i++) norm.push(shNorm[i]);
  for (let i = 0; i < shCol.length; i++) col.push(shCol[i]);

  // Финальный 6-вершинный прямоугольник на весь мир для однократного применения альфа-маски теней
  const qSpan = 720;
  const qy = 0.095;
  const qVerts = new Array(
    new Array(-qSpan, qy, -qSpan), new Array(qSpan, qy, -qSpan), new Array(qSpan, qy, qSpan),
    new Array(-qSpan, qy, -qSpan), new Array(qSpan, qy, qSpan), new Array(-qSpan, qy, qSpan)
  );
  for (const v of qVerts) {
    pos.push(v[0], v[1], v[2]);
    norm.push(0, 0, 0);
    col.push(1, 1, 1, 0.25);
  }

  return {
    pos: new Float32Array(pos),
    norm: new Float32Array(norm),
    col: new Float32Array(col),
    count: pos.length / 3,
    solidCount
  };
}

function buildSmartSettlement(
  ctx: CityContext,
  seed: number,
  tier: 'town' | 'city' | 'metropolis',
  pop: number,
  nearWater: boolean,
  targets: { x: number; y: number; z: number }[]
): void {
  const rng = makeRng(seed);
  const scale =
    tier === 'town'
      ? Math.max(0.75, Math.min(1.35, pop / 2600))
      : tier === 'city'
        ? Math.max(0.85, Math.min(1.45, Math.sqrt(pop / 110000)))
        : Math.max(0.95, Math.min(1.5, Math.pow(pop / 1500000, 0.35)));
  const cityR = Math.round((tier === 'town' ? 68 : tier === 'city' ? 98 : 150) * scale);
  const roadHalfW = tier === 'town' ? 2.0 : tier === 'city' ? 2.25 : 2.5;

  const hasCoast = nearWater && tier !== 'town';
  const coastZ = Math.round(cityR * 0.72);
  const centerShiftZ = hasCoast ? -Math.round(cityR * 0.35) : 0;

  if (hasCoast) {
    ctx.waterMinZ = coastZ;
    ctx.pushTri(-700, 0.02, coastZ, 700, 0.02, coastZ, 700, 0.02, 700, 0.02, 0.08, 0.18);
    ctx.pushTri(-700, 0.02, coastZ, 700, 0.02, 700, -700, 0.02, 700, 0.02, 0.08, 0.18);
  }

  // 1. Генерация площадей, равномерно разнесённых по разным секторам города
  const maxPlazas =
    tier === 'town'
      ? pop > 3200 ? 1 : 0
      : tier === 'city'
        ? 1 + Math.floor(rng() * 3)
        : 2 + Math.floor(rng() * 4);
  const baseSectorA = rng() * Math.PI * 2;
  const minPlazaGap = Math.max(38, Math.round(cityR * 0.46));

  for (let i = 0; i < maxPlazas; i++) {
    const sectorCount = Math.max(1, maxPlazas - 1);
    const sectorAngle = baseSectorA + ((i - 1) / sectorCount) * Math.PI * 2;
    for (let attempt = 0; attempt < 28; attempt++) {
      const dist =
        i === 0
          ? rng() * (cityR * 0.22)
          : (0.48 + rng() * 0.34) * cityR;
      const ang =
        i === 0
          ? rng() * Math.PI * 2
          : sectorAngle + (rng() - 0.5) * 0.65 + attempt * 0.12;
      const cx = Math.round(Math.cos(ang) * dist);
      const cz = Math.round(Math.sin(ang) * dist) + centerShiftZ;
      const shape: 'rect' | 'circle' = rng() > 0.45 ? 'circle' : 'rect';
      const baseR = tier === 'town' ? 9 : tier === 'city' ? 11 + Math.round(rng() * 4) : 13 + Math.round(rng() * 5);
      const rx = baseR;
      const rz = shape === 'circle' ? baseR : Math.max(9, baseR + Math.round((rng() - 0.5) * 6));
      if (ctx.addPlaza(cx, cz, rx, rz, shape, roadHalfW, minPlazaGap)) break;
    }
  }

  buildRoadsFromPlazas(ctx, rng, tier, cityR, roadHalfW, nearWater);
  ctx.assignLaunchPads(targets, Math.round(cityR * 0.88), rng);
  populateAlongRoads(ctx, seed, rng, tier, scale);
}

function buildRoadsFromPlazas(
  ctx: CityContext,
  rng: () => number,
  tier: 'town' | 'city' | 'metropolis',
  cityR: number,
  roadHalfW: number,
  nearWater: boolean
): void {
  const maxZ = nearWater && tier !== 'town' ? 18 : cityR;
  const minZ = -cityR;
  const mainPlaza = ctx.plazas.at(0);
  const cx0 = mainPlaza ? mainPlaza.cx : 0;
  const cz0 = mainPlaza ? mainPlaza.cz : nearWater && tier !== 'town' ? -24 : 0;

  if (tier === 'town') {
    const rot = rng() * Math.PI;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const rotAdd = (ax: number, az: number, bx: number, bz: number, hw: number) =>
      ctx.addRoad(cx0 + ax * cos - az * sin, cz0 + ax * sin + az * cos, cx0 + bx * cos - bz * sin, cz0 + bx * sin + bz * cos, hw);
    rotAdd(-cityR, 0, -cityR * 0.35, (rng() - 0.5) * 16, roadHalfW);
    rotAdd(-cityR * 0.35, (rng() - 0.5) * 16, cityR * 0.35, (rng() - 0.5) * 16, roadHalfW);
    rotAdd(cityR * 0.35, (rng() - 0.5) * 16, cityR, 0, roadHalfW);
    rotAdd(0, -cityR * 0.75, 0, cityR * 0.75, roadHalfW * 0.9);
    return;
  }

  // 4 градостроительных архетипа (квадратная сетка — лишь один из частных случаев)
  const archetype = Math.floor(rng() * 4);
  if (archetype === 0) {
    // 1. Лучево-хордовая европейская планировка вокруг главной площади
    const spokes = tier === 'metropolis' ? 9 : 7;
    const baseA = rng() * Math.PI * 2;
    const rayAngles: number[] = [];
    for (let k = 0; k < spokes; k++) {
      rayAngles.push(baseA + (k / spokes) * Math.PI * 2 + (rng() - 0.5) * 0.22);
    }
    rayAngles.sort((a, b) => a - b);
    for (const a of rayAngles) {
      const ex = cx0 + Math.cos(a) * cityR;
      const ez = Math.max(minZ, Math.min(maxZ, cz0 + Math.sin(a) * cityR));
      ctx.addRoad(cx0, cz0, ex, ez, roadHalfW);
    }
    const chordStep = tier === 'metropolis' ? 34 : 32;
    const startR = mainPlaza ? Math.round(mainPlaza.ringR + 26) : 32;
    for (let rad = startR; rad <= cityR; rad += chordStep) {
      for (let k = 0; k < rayAngles.length; k++) {
        const a1 = rayAngles[k];
        const a2 = rayAngles[(k + 1) % rayAngles.length];
        const z1 = Math.max(minZ, Math.min(maxZ, cz0 + Math.sin(a1) * rad));
        const z2 = Math.max(minZ, Math.min(maxZ, cz0 + Math.sin(a2) * rad));
        ctx.addRoad(cx0 + Math.cos(a1) * rad, z1, cx0 + Math.cos(a2) * rad, z2, roadHalfW * 0.88);
      }
    }
  } else if (archetype === 1) {
    // 2. Многоцентровое «созвездие площадей» с бульварами между ними
    const nodes = ctx.plazas.map((p) => new Array(p.cx, p.cz));
    if (nodes.length < 2) {
      nodes.push(new Array(cx0 + cityR * 0.5, cz0 - cityR * 0.35));
      nodes.push(new Array(cx0 - cityR * 0.5, cz0 + cityR * 0.35));
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        ctx.addRoad(nodes[i][0], nodes[i][1], nodes[j][0], nodes[j][1], roadHalfW);
      }
      const n = nodes[i];
      const rays = 5;
      const offA = rng() * Math.PI;
      for (let r = 0; r < rays; r++) {
        const a = offA + (r / rays) * Math.PI * 2;
        const ex = n[0] + Math.cos(a) * cityR * 0.85;
        const ez = Math.max(minZ, Math.min(maxZ, n[1] + Math.sin(a) * cityR * 0.85));
        ctx.addRoad(n[0], n[1], ex, ez, roadHalfW * 0.9);
      }
    }
    for (let s = 0; s < 14; s++) {
      const a1 = (s / 14) * Math.PI * 2, a2 = ((s + 1) / 14) * Math.PI * 2;
      const r = cityR * 0.92;
      ctx.addRoad(
        Math.cos(a1) * r, Math.min(maxZ, Math.sin(a1) * r),
        Math.cos(a2) * r, Math.min(maxZ, Math.sin(a2) * r),
        roadHalfW * 0.9
      );
    }
  } else if (archetype === 2) {
    // 3. Плавные дуговые бульвары и поперечные улицы
    const yaw = nearWater ? 0 : rng() * Math.PI;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const wave = (0.12 + rng() * 0.14) * cityR;
    const rotAdd = (ax: number, az: number, bx: number, bz: number, hw: number) => {
      const x1 = cx0 + ax * cos - az * sin;
      const z1 = Math.max(minZ, Math.min(maxZ, cz0 + ax * sin + az * cos));
      const x2 = cx0 + bx * cos - bz * sin;
      const z2 = Math.max(minZ, Math.min(maxZ, cz0 + bx * sin + bz * cos));
      ctx.addRoad(x1, z1, x2, z2, hw);
    };
    const stepZ = 34;
    for (let z = -cityR; z <= cityR; z += stepZ) {
      const segs = 6;
      for (let s = 0; s < segs; s++) {
        const t1 = -1 + (s / segs) * 2;
        const t2 = -1 + ((s + 1) / segs) * 2;
        const z1 = z + Math.sin(t1 * Math.PI) * wave;
        const z2 = z + Math.sin(t2 * Math.PI) * wave;
        rotAdd(t1 * cityR, z1, t2 * cityR, z2, roadHalfW);
      }
    }
    for (let x = -cityR; x <= cityR; x += 38) {
      rotAdd(x, -cityR, x + (rng() - 0.5) * 24, cityR, roadHalfW * 0.9);
    }
  } else {
    // 4. Частный случай: квартальная сетка под произвольным углом с диагональным проспектом
    const yaw = nearWater ? 0 : (rng() - 0.5) * 1.1;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const step = tier === 'metropolis' ? 32 : 35;
    const rotAdd = (ax: number, az: number, bx: number, bz: number, hw: number) => {
      const x1 = cx0 + ax * cos - az * sin;
      const z1 = Math.min(maxZ, cz0 + ax * sin + az * cos);
      const x2 = cx0 + bx * cos - bz * sin;
      const z2 = Math.min(maxZ, cz0 + bx * sin + bz * cos);
      ctx.addRoad(x1, z1, x2, z2, hw);
    };
    for (let pos = -cityR; pos <= cityR; pos += step) {
      rotAdd(pos, -cityR, pos, cityR, roadHalfW);
      if (!nearWater || cz0 + pos <= maxZ - 6) rotAdd(-cityR, pos, cityR, pos, roadHalfW);
    }
    rotAdd(-cityR, -cityR * 0.7, cityR, cityR * 0.7, roadHalfW * 1.05);
  }
}

function populateAlongRoads(
  ctx: CityContext,
  seed: number,
  rng: () => number,
  tier: 'town' | 'city' | 'metropolis',
  scale: number
): void {
  let idx = 0;
  for (const seg of ctx.roads) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(dz, dx);
    const step = tier === 'town' ? 9.4 : 7.6;
    const steps = Math.max(1, Math.floor(len / step));
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const bx = seg.x1 + dx * t;
      const bz = seg.z1 + dz * t;
      const rows = tier === 'town' ? 1 : 3;
      for (let row = 0; row < rows; row++) {
        for (const side of new Array(-1, 1)) {
          if (rng() < 0.06) continue;
          const distCenter = Math.hypot(bx, bz) / (105 * scale);
          let wx = 2.4 + rng() * 0.5;
          let wz = 1.8 + rng() * 0.4;
          let h = 2.6 + rng() * 1.6;
          if (tier === 'city') {
            const isTower = distCenter < 0.52 && rng() > 0.3;
            wx = isTower ? 2.4 + rng() * 0.5 : 1.9 + rng() * 0.4;
            wz = isTower ? 2.4 + rng() * 0.5 : 4.5 + rng() * 1.1;
            h = isTower ? (11 + rng() * 8) * scale : 6 + rng() * 4.5;
          } else if (tier === 'metropolis') {
            const isSky = distCenter < 0.48 && rng() > 0.22;
            const isPanel = distCenter > 0.66 && rng() > 0.32;
            wx = isPanel ? 1.9 : 2.5 + rng() * 0.5;
            wz = isPanel ? 5.0 + rng() * 1.0 : 2.5 + rng() * 0.5;
            h = isSky ? (22 + rng() * 18) * scale : isPanel ? 7 + rng() * 5 : (13 + rng() * 10) * scale;
          }
          const off = seg.halfW + wz + 1.0 + row * 8.4;
          const cx = bx - Math.sin(yaw) * off * side;
          const cz = bz + Math.cos(yaw) * off * side;
          ctx.tryBuilding(seed + idx++, cx, cz, wx, wz, h, yaw + (tier === 'city' && wx < wz ? Math.PI * 0.5 : 0));
        }
      }
    }
  }
}
