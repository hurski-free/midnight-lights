import type { CityStructureData } from '../types/world';
import { addBuilding, pushPlaza, pushRoad, type TriFn } from './buildingPrimitives';

export interface RoadSeg {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfW: number;
}

export interface PlacedBox {
  cx: number;
  cz: number;
  wx: number;
  wz: number;
  cos: number;
  sin: number;
  boundR: number;
  seed: number;
  h: number;
  yaw: number;
}

export interface PlazaZone {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  shape: 'rect' | 'circle';
  ringR: number;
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

export class CityContext {
  roads: RoadSeg[] = [];
  buildings: PlacedBox[] = [];
  plazas: PlazaZone[] = [];
  launchPads: { x: number; z: number; y: number }[] = [];
  waterMinZ = 9999;
  coastSeed = 0;

  constructor(
    readonly pushTri: TriFn,
    readonly getGroundY: (x: number, z: number) => number = () => 0
  ) {}

  getCoastZ(x: number): number {
    if (this.waterMinZ > 5000) return 9999;
    return (
      this.waterMinZ +
      Math.sin(x * 0.014 + this.coastSeed * 1.7) * 18 +
      Math.cos(x * 0.031 - this.coastSeed * 0.9) * 8
    );
  }

  buildCoastline(baseCoastZ: number, seed: number): void {
    this.waterMinZ = baseCoastZ;
    this.coastSeed = seed;
    const span = 700;
    const segs = 70;
    const step = (span * 2) / segs;
    for (let i = 0; i < segs; i++) {
      const x0 = -span + i * step;
      const x1 = x0 + step;
      const z0 = this.getCoastZ(x0);
      const z1 = this.getCoastZ(x1);
      this.pushTri(x0, 0.03, z0 - 3.5, x1, 0.03, z1 - 3.5, x1, 0.03, z1 + 0.5, 0.20, 0.19, 0.14);
      this.pushTri(x0, 0.03, z0 - 3.5, x1, 0.03, z1 + 0.5, x0, 0.03, z0 + 0.5, 0.20, 0.19, 0.14);
      this.pushTri(x0, 0.025, z0, x1, 0.025, z1, x1, 0.025, 700, 0.02, 0.08, 0.18);
      this.pushTri(x0, 0.025, z0, x1, 0.025, 700, x0, 0.025, 700, 0.02, 0.08, 0.18);
    }
  }

  addPlaza(
    cx: number, cz: number, rx: number, rz: number,
    shape: 'rect' | 'circle', roadHalfW: number, minGap = 48
  ): boolean {
    const bound = shape === 'circle' ? Math.max(rx, rz) : Math.hypot(rx, rz);
    if (cz + bound > this.getCoastZ(cx) - 4.0) return false;
    for (const p of this.plazas) {
      const pBound = p.shape === 'circle' ? Math.max(p.rx, p.rz) : Math.hypot(p.rx, p.rz);
      if (Math.hypot(cx - p.cx, cz - p.cz) < bound + pBound + minGap) return false;
    }
    const ringR = Math.max(rx, rz) + roadHalfW + 0.4;
    const groundY = Math.max(
      this.getGroundY(cx, cz),
      this.getGroundY(cx - rx, cz - rz),
      this.getGroundY(cx + rx, cz - rz),
      this.getGroundY(cx + rx, cz + rz),
      this.getGroundY(cx - rx, cz + rz)
    );
    this.plazas.push({ cx, cz, rx, rz, shape, ringR });
    pushPlaza(this.pushTri, cx, cz, rx, rz, shape, groundY);
    this.buildPlazaRing(cx, cz, rx, rz, shape, ringR, roadHalfW);
    return true;
  }

  private buildPlazaRing(
    cx: number, cz: number, rx: number, rz: number,
    shape: 'rect' | 'circle', ringR: number, roadHalfW: number
  ): void {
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

  private sampleRoadPointY(x: number, z: number, nx: number, nz: number): number {
    return Math.max(
      this.getGroundY(x, z),
      this.getGroundY(x - nx, z - nz),
      this.getGroundY(x + nx, z + nz)
    );
  }

  private addRawRoad(x1: number, z1: number, x2: number, z2: number, halfW: number): void {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 3.0) return;
    if (this.isRoadRedundant(x1, z1, x2, z2, halfW)) return;
    this.roads.push({ x1, z1, x2, z2, halfW });
    const nx = (-(z2 - z1) / dist) * halfW;
    const nz = ((x2 - x1) / dist) * halfW;
    const steps = Math.max(1, Math.ceil(dist / 6));
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const sx1 = x1 + (x2 - x1) * t0, sz1 = z1 + (z2 - z1) * t0;
      const sx2 = x1 + (x2 - x1) * t1, sz2 = z1 + (z2 - z1) * t1;
      pushRoad(this.pushTri, sx1, sz1, sx2, sz2, halfW, this.sampleRoadPointY(sx1, sz1, nx, nz), this.sampleRoadPointY(sx2, sz2, nx, nz));
    }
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

  pointToSegDist(px: number, pz: number, seg: RoadSeg): number {
    const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((px - seg.x1) * dx + (pz - seg.z1) * dz) / lenSq));
    return Math.hypot(px - (seg.x1 + t * dx), pz - (seg.z1 + t * dz));
  }

  isSafeForLaunchPad(x: number, z: number, padR = 3.2): boolean {
    if (z + padR > this.getCoastZ(x) - 2.5) return false;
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
      const spot = this.findLaunchPadSpot(i, targets.length, outskirtR, rng);
      const y = Math.max(
        this.getGroundY(spot.x, spot.z),
        this.getGroundY(spot.x - 2.8, spot.z - 2.8),
        this.getGroundY(spot.x + 2.8, spot.z + 2.8)
      );
      this.launchPads.push({ x: spot.x, z: spot.z, y });
      targets[i].x = spot.x;
      targets[i].y = y + 0.15;
      targets[i].z = spot.z;
    }
  }

  private findLaunchPadSpot(i: number, total: number, outskirtR: number, rng: () => number): { x: number; z: number } {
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
        if (this.isSafeForLaunchPad(cx, cz)) return { x: cx, z: cz };
      }
    }
    for (let attempt = 0; attempt < 36; attempt++) {
      const ang = (i / Math.max(1, total)) * Math.PI * 2 + attempt * 0.35 + rng() * 0.2;
      const r = outskirtR + (attempt % 4) * 5;
      const cx = Math.round(Math.cos(ang) * r);
      const cz = Math.round(Math.sin(ang) * r);
      if (this.isSafeForLaunchPad(cx, cz)) return { x: cx, z: cz };
    }
    return { x: Math.round(outskirtR + i * 10), z: 0 };
  }

  canPlace(box: PlacedBox): boolean {
    if (box.cz + box.boundR > this.getCoastZ(box.cx) - 2.5) return false;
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

  private placeBuildingMesh(seed: number, cx: number, cz: number, wx: number, wz: number, h: number, yaw: number): void {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const baseY = Math.max(
      this.getGroundY(cx, cz),
      this.getGroundY(cx - wx * cos + wz * sin, cz - wx * sin - wz * cos),
      this.getGroundY(cx + wx * cos - wz * sin, cz + wx * sin + wz * cos),
      this.getGroundY(cx + wx * cos + wz * sin, cz + wx * sin - wz * cos),
      this.getGroundY(cx - wx * cos - wz * sin, cz - wx * sin + wz * cos)
    );
    addBuilding(this.pushTri, seed, cx, cz, wx, wz, h, yaw, baseY);
  }

  tryBuilding(seed: number, cx: number, cz: number, wx: number, wz: number, h: number, yaw: number): boolean {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const box: PlacedBox = { cx, cz, wx, wz, cos, sin, boundR: Math.hypot(wx, wz), seed, h, yaw };
    if (!this.canPlace(box)) return false;
    this.buildings.push(box);
    this.placeBuildingMesh(seed, cx, cz, wx, wz, h, yaw);
    return true;
  }

  exportStructure(): CityStructureData {
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return {
      ...(this.waterMinZ < 5000 ? { waterMinZ: r2(this.waterMinZ) } : {}),
      roads: this.roads.map((r) => ({ x1: r2(r.x1), z1: r2(r.z1), x2: r2(r.x2), z2: r2(r.z2), halfW: r2(r.halfW) })),
      plazas: this.plazas.map((p) => ({ cx: r2(p.cx), cz: r2(p.cz), rx: r2(p.rx), rz: r2(p.rz), shape: p.shape })),
      buildings: this.buildings.map((b) => ({
        seed: b.seed, cx: r2(b.cx), cz: r2(b.cz), wx: r2(b.wx), wz: r2(b.wz), h: r2(b.h), yaw: r2(b.yaw)
      })),
      launchPads: this.launchPads.map((lp) => ({ x: r2(lp.x), y: r2(lp.y), z: r2(lp.z) }))
    };
  }

  buildFromStructure(data: CityStructureData, seed: number): void {
    this.roads = [];
    this.plazas = [];
    this.buildings = [];
    if (data.waterMinZ !== undefined) this.buildCoastline(data.waterMinZ, seed);
    for (const p of data.plazas) {
      const ringR = Math.max(p.rx, p.rz) + 2.65;
      this.plazas.push({ cx: p.cx, cz: p.cz, rx: p.rx, rz: p.rz, shape: p.shape, ringR });
      const groundY = Math.max(
        this.getGroundY(p.cx, p.cz),
        this.getGroundY(p.cx - p.rx, p.cz - p.rz),
        this.getGroundY(p.cx + p.rx, p.cz + p.rz)
      );
      pushPlaza(this.pushTri, p.cx, p.cz, p.rx, p.rz, p.shape, groundY);
    }
    for (const r of data.roads) {
      this.roads.push({ x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z2, halfW: r.halfW });
      const dist = Math.hypot(r.x2 - r.x1, r.z2 - r.z1) || 1;
      const nx = (-(r.z2 - r.z1) / dist) * r.halfW;
      const nz = ((r.x2 - r.x1) / dist) * r.halfW;
      const steps = Math.max(1, Math.ceil(dist / 6));
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const sx1 = r.x1 + (r.x2 - r.x1) * t0, sz1 = r.z1 + (r.z2 - r.z1) * t0;
        const sx2 = r.x1 + (r.x2 - r.x1) * t1, sz2 = r.z1 + (r.z2 - r.z1) * t1;
        pushRoad(this.pushTri, sx1, sz1, sx2, sz2, r.halfW, this.sampleRoadPointY(sx1, sz1, nx, nz), this.sampleRoadPointY(sx2, sz2, nx, nz));
      }
    }
    for (const b of data.buildings) {
      const cos = Math.cos(b.yaw);
      const sin = Math.sin(b.yaw);
      this.buildings.push({
        cx: b.cx,
        cz: b.cz,
        wx: b.wx,
        wz: b.wz,
        cos,
        sin,
        boundR: Math.hypot(b.wx, b.wz),
        seed: b.seed,
        h: b.h,
        yaw: b.yaw
      });
      this.placeBuildingMesh(b.seed, b.cx, b.cz, b.wx, b.wz, b.h, b.yaw);
    }
    this.launchPads = data.launchPads.map((lp) => ({ ...lp }));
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
}