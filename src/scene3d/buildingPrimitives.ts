import type { BiomeSample } from '../data/planetMap';

export type TriFn = (
  x1: number, y1: number, z1: number,
  x2: number, y2: number, z2: number,
  x3: number, y3: number, z3: number,
  r: number, g: number, b: number,
  a?: number,
  customNormX?: number
) => void;

function pushJointCap(pushTri: TriFn, cx: number, cz: number, r: number, y: number, cr: number, cg: number, cb: number): void {
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const a1 = (i / segs) * Math.PI * 2;
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    pushTri(
      cx, y, cz,
      cx + Math.cos(a1) * r, y, cz + Math.sin(a1) * r,
      cx + Math.cos(a2) * r, y, cz + Math.sin(a2) * r,
      cr, cg, cb
    );
  }
}

export function pushRoad(pushTri: TriFn, x1: number, z1: number, x2: number, z2: number, halfW: number): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * halfW;
  const nz = (dx / len) * halfW;
  const y = 0.05;
  pushTri(x1 - nx, y, z1 - nz, x1 + nx, y, z1 + nz, x2 + nx, y, z2 + nz, 0.09, 0.12, 0.18);
  pushTri(x1 - nx, y, z1 - nz, x2 + nx, y, z2 + nz, x2 - nx, y, z2 - nz, 0.09, 0.12, 0.18);
  pushJointCap(pushTri, x1, z1, halfW, y, 0.09, 0.12, 0.18);
  pushJointCap(pushTri, x2, z2, halfW, y, 0.09, 0.12, 0.18);

  const lineW = 0.2;
  const lx = (-dz / len) * lineW;
  const lz = (dx / len) * lineW;
  pushTri(x1 - lx, y + 0.015, z1 - lz, x1 + lx, y + 0.015, z1 + lz, x2 + lx, y + 0.015, z2 + lz, 0.85, 0.72, 0.42);
  pushTri(x1 - lx, y + 0.015, z1 - lz, x2 + lx, y + 0.015, z2 + lz, x2 - lx, y + 0.015, z2 - lz, 0.85, 0.72, 0.42);
  pushJointCap(pushTri, x1, z1, lineW, y + 0.015, 0.85, 0.72, 0.42);
  pushJointCap(pushTri, x2, z2, lineW, y + 0.015, 0.85, 0.72, 0.42);
}

export function pushPlaza(
  pushTri: TriFn,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  shape: 'rect' | 'circle' = 'rect'
): void {
  const y = 0.055;
  if (shape === 'circle') {
    const r = Math.max(rx, rz);
    pushJointCap(pushTri, cx, cz, r, y, 0.14, 0.17, 0.23);
    pushJointCap(pushTri, cx, cz, Math.max(1, r - 0.9), y + 0.008, 0.18, 0.21, 0.28);
    return;
  }
  pushTri(cx - rx, y, cz + rz, cx + rx, y, cz + rz, cx + rx, y, cz - rz, 0.14, 0.17, 0.23);
  pushTri(cx - rx, y, cz + rz, cx + rx, y, cz - rz, cx - rx, y, cz - rz, 0.14, 0.17, 0.23);
  const irx = Math.max(1, rx - 0.9);
  const irz = Math.max(1, rz - 0.9);
  pushTri(cx - irx, y + 0.008, cz + irz, cx + irx, y + 0.008, cz + irz, cx + irx, y + 0.008, cz - irz, 0.18, 0.21, 0.28);
  pushTri(cx - irx, y + 0.008, cz + irz, cx + irx, y + 0.008, cz - irz, cx - irx, y + 0.008, cz - irz, 0.18, 0.21, 0.28);
}

export function buildLaunchPad(pushTri: TriFn, lx: number, _ly: number, lz: number): void {
  const y = 0.08;
  const outer = 2.8;
  const inner = 2.48;
  const core = 0.55;
  pushTri(lx - inner, y, lz + inner, lx + inner, y, lz + inner, lx + inner, y, lz - inner, 0.08, 0.11, 0.16);
  pushTri(lx - inner, y, lz + inner, lx + inner, y, lz - inner, lx - inner, y, lz - inner, 0.08, 0.11, 0.16);

  const gy = y + 0.01;
  const gr = 0.52, gg = 0.44, gb = 0.24;
  pushTri(lx - outer, gy, lz + outer, lx + outer, gy, lz + outer, lx + inner, gy, lz + inner, gr, gg, gb);
  pushTri(lx - outer, gy, lz + outer, lx + inner, gy, lz + inner, lx - inner, gy, lz + inner, gr, gg, gb);
  pushTri(lx + outer, gy, lz - outer, lx - outer, gy, lz - outer, lx - inner, gy, lz - inner, gr, gg, gb);
  pushTri(lx + outer, gy, lz - outer, lx - inner, gy, lz - inner, lx + inner, gy, lz - inner, gr, gg, gb);
  pushTri(lx - outer, gy, lz - outer, lx - outer, gy, lz + outer, lx - inner, gy, lz + inner, gr, gg, gb);
  pushTri(lx - outer, gy, lz - outer, lx - inner, gy, lz + inner, lx - inner, gy, lz - inner, gr, gg, gb);
  pushTri(lx + outer, gy, lz + outer, lx + outer, gy, lz - outer, lx + inner, gy, lz - inner, gr, gg, gb);
  pushTri(lx + outer, gy, lz + outer, lx + inner, gy, lz - inner, lx + inner, gy, lz + inner, gr, gg, gb);

  pushTri(lx - core, gy + 0.01, lz + core, lx + core, gy + 0.01, lz + core, lx + core, gy + 0.01, lz - core, 0.36, 0.32, 0.22);
  pushTri(lx - core, gy + 0.01, lz + core, lx + core, gy + 0.01, lz - core, lx - core, gy + 0.01, lz - core, 0.36, 0.32, 0.22);
}

const COTTAGE_PALETTE: number[][] = new Array(
  new Array(0.33, 0.29, 0.23),
  new Array(0.30, 0.19, 0.15),
  new Array(0.31, 0.30, 0.27),
  new Array(0.23, 0.27, 0.23),
  new Array(0.34, 0.28, 0.19),
  new Array(0.32, 0.25, 0.22),
  new Array(0.24, 0.26, 0.29),
  new Array(0.28, 0.26, 0.24),
  new Array(0.33, 0.31, 0.25),
  new Array(0.25, 0.22, 0.20)
);

const MIDRISE_PALETTE: number[][] = new Array(
  new Array(0.27, 0.28, 0.30),
  new Array(0.32, 0.28, 0.22),
  new Array(0.21, 0.25, 0.30),
  new Array(0.29, 0.22, 0.19),
  new Array(0.23, 0.26, 0.24),
  new Array(0.31, 0.29, 0.26),
  new Array(0.26, 0.23, 0.25),
  new Array(0.28, 0.25, 0.20),
  new Array(0.20, 0.24, 0.26),
  new Array(0.24, 0.24, 0.24)
);

const HIGHRISE_PALETTE: number[][] = new Array(
  new Array(0.16, 0.21, 0.28),
  new Array(0.20, 0.22, 0.25),
  new Array(0.28, 0.29, 0.31),
  new Array(0.25, 0.22, 0.19),
  new Array(0.17, 0.24, 0.27),
  new Array(0.29, 0.27, 0.23),
  new Array(0.22, 0.20, 0.24),
  new Array(0.18, 0.23, 0.22),
  new Array(0.24, 0.25, 0.28),
  new Array(0.15, 0.17, 0.21)
);

function pickBuildingColor(seed: number, h: number): number[] {
  const palette = h <= 8.5 ? COTTAGE_PALETTE : h <= 16 ? MIDRISE_PALETTE : HIGHRISE_PALETTE;
  let hash = Math.imul((seed + 13) ^ Math.floor(h * 97), 2654435761);
  hash = (hash ^ (hash >>> 15)) >>> 0;
  const base = palette[hash % palette.length];
  const jitter = (((hash >>> 8) % 9) - 4) * 0.004;
  return new Array(
    Math.max(0.12, Math.min(0.42, base[0] + jitter)),
    Math.max(0.12, Math.min(0.42, base[1] + jitter)),
    Math.max(0.12, Math.min(0.42, base[2] + jitter))
  );
}

function addShadowPoly(pushTri: TriFn, pts: number[][], baseH: number, topH: number): void {
  const by = -baseH;
  const ty = -topH;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    pushTri(a[0], by, a[2], b[0], by, b[2], b[0], ty, b[2], 0.02, 0.03, 0.06, 0.25, topH);
    pushTri(a[0], by, a[2], b[0], ty, b[2], a[0], ty, a[2], 0.02, 0.03, 0.06, 0.25, topH);
  }
  for (let i = 1; i < pts.length - 1; i++) {
    pushTri(pts[0][0], ty, pts[0][2], pts[i][0], ty, pts[i][2], pts[i + 1][0], ty, pts[i + 1][2], 0.02, 0.03, 0.06, 0.25, topH);
  }
}

function addSpire(
  pushTri: TriFn,
  cx: number, cz: number, baseY: number,
  rx: number, rz: number, spireH: number, c: number[], yaw = 0
): void {
  const topY = baseY + spireH;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const rot = (lx: number, lz: number) => new Array(cx + lx * cos - lz * sin, baseY, cz + lx * sin + lz * cos);
  const pts = new Array(rot(-rx, rz), rot(rx, rz), rot(rx, -rz), rot(-rx, -rz));
  for (let i = 0; i < 4; i++) {
    const a = pts[i], b = pts[(i + 1) % 4];
    const shade = 0.82 + (i % 2) * 0.14;
    pushTri(a[0], a[1], a[2], b[0], b[1], b[2], cx, topY, cz, c[0] * shade, c[1] * shade, c[2] * shade);
    pushTri(a[0], -baseY, a[2], b[0], -baseY, b[2], cx, -topY, cz, 0.02, 0.03, 0.06, 0.25, topY);
  }
}

function addPitchedRoof(
  pushTri: TriFn,
  rot: (lx: number, ly: number, lz: number) => number[],
  wx: number, wz: number, h: number, seed: number
): void {
  const rh = h + 1.35 + (seed % 3) * 0.35;
  const roofPalette = new Array(
    new Array(0.30, 0.15, 0.11),
    new Array(0.16, 0.19, 0.24),
    new Array(0.23, 0.16, 0.13),
    new Array(0.17, 0.23, 0.20),
    new Array(0.20, 0.20, 0.22)
  );
  const rc = roofPalette[Math.abs(seed) % roofPalette.length];
  const e0 = rot(-wx * 1.04, h, wz * 1.04), e1 = rot(wx * 1.04, h, wz * 1.04);
  const e2 = rot(wx * 1.04, h, -wz * 1.04), e3 = rot(-wx * 1.04, h, -wz * 1.04);
  if (wx >= wz) {
    const r0 = rot(-wx * 0.78, rh, 0), r1 = rot(wx * 0.78, rh, 0);
    pushTri(e0[0], e0[1], e0[2], e1[0], e1[1], e1[2], r1[0], r1[1], r1[2], rc[0] * 1.08, rc[1] * 1.08, rc[2] * 1.08);
    pushTri(e0[0], e0[1], e0[2], r1[0], r1[1], r1[2], r0[0], r0[1], r0[2], rc[0] * 1.08, rc[1] * 1.08, rc[2] * 1.08);
    pushTri(e2[0], e2[1], e2[2], e3[0], e3[1], e3[2], r0[0], r0[1], r0[2], rc[0] * 0.85, rc[1] * 0.85, rc[2] * 0.85);
    pushTri(e2[0], e2[1], e2[2], r0[0], r0[1], r0[2], r1[0], r1[1], r1[2], rc[0] * 0.85, rc[1] * 0.85, rc[2] * 0.85);
    pushTri(e1[0], e1[1], e1[2], e2[0], e2[1], e2[2], r1[0], r1[1], r1[2], rc[0] * 0.95, rc[1] * 0.95, rc[2] * 0.95);
    pushTri(e3[0], e3[1], e3[2], e0[0], e0[1], e0[2], r0[0], r0[1], r0[2], rc[0] * 0.95, rc[1] * 0.95, rc[2] * 0.95);
  } else {
    const r0 = rot(0, rh, wz * 0.78), r1 = rot(0, rh, -wz * 0.78);
    pushTri(e1[0], e1[1], e1[2], e2[0], e2[1], e2[2], r1[0], r1[1], r1[2], rc[0] * 1.05, rc[1] * 1.05, rc[2] * 1.05);
    pushTri(e1[0], e1[1], e1[2], r1[0], r1[1], r1[2], r0[0], r0[1], r0[2], rc[0] * 1.05, rc[1] * 1.05, rc[2] * 1.05);
    pushTri(e3[0], e3[1], e3[2], e0[0], e0[1], e0[2], r0[0], r0[1], r0[2], rc[0] * 0.85, rc[1] * 0.85, rc[2] * 0.85);
    pushTri(e3[0], e3[1], e3[2], r0[0], r0[1], r0[2], r1[0], r1[1], r1[2], rc[0] * 0.85, rc[1] * 0.85, rc[2] * 0.85);
    pushTri(e0[0], e0[1], e0[2], e1[0], e1[1], e1[2], r0[0], r0[1], r0[2], rc[0] * 0.95, rc[1] * 0.95, rc[2] * 0.95);
    pushTri(e2[0], e2[1], e2[2], e3[0], e3[1], e3[2], r1[0], r1[1], r1[2], rc[0] * 0.95, rc[1] * 0.95, rc[2] * 0.95);
  }
}

function addRoundTower(
  pushTri: TriFn, seed: number,
  cx: number, cz: number, rad: number, h: number, c: number[]
): void {
  const segs = 12;
  const sy = 0.095;
  const ty = sy + 0.002;
  for (let i = 0; i < segs; i++) {
    const a1 = (i / segs) * Math.PI * 2;
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    const x1 = cx + Math.cos(a1) * rad, z1 = cz + Math.sin(a1) * rad;
    const x2 = cx + Math.cos(a2) * rad, z2 = cz + Math.sin(a2) * rad;
    const shade = 0.82 + 0.22 * Math.cos(a1);
    pushTri(x1, 0, z1, x2, 0, z2, x2, h, z2, c[0] * shade, c[1] * shade, c[2] * shade);
    pushTri(x1, 0, z1, x2, h, z2, x1, h, z1, c[0] * shade, c[1] * shade, c[2] * shade);
    pushTri(cx, h, cz, x1, h, z1, x2, h, z2, c[0] * 0.68, c[1] * 0.68, c[2] * 0.68);
    pushTri(x1, sy, z1, x2, sy, z2, x2, ty, z2, 0.02, 0.03, 0.06, 0.25, h);
    pushTri(x1, sy, z1, x2, ty, z2, x1, ty, z1, 0.02, 0.03, 0.06, 0.25, h);
    pushTri(cx, ty, cz, x1, ty, z1, x2, ty, z2, 0.02, 0.03, 0.06, 0.25, h);
  }

  const floorStep = 0.95 + (seed % 4) * 0.08;
  const floors = Math.max(2, Math.floor((h - 1.2) / floorStep));
  const winH = floorStep * 0.56;
  const wRad = rad + 0.04;
  for (let f = 0; f < floors; f++) {
    const wy = 0.9 + f * floorStep;
    for (let i = 0; i < segs; i++) {
      const a1 = ((i + 0.22) / segs) * Math.PI * 2;
      const a2 = ((i + 0.78) / segs) * Math.PI * 2;
      let h1 = Math.imul((seed + 31) ^ (f * 374761393) ^ (i * 668265263), 1274126177);
      h1 = ((h1 ^ (h1 >>> 15)) >>> 0) / 4294967296;
      const isLit = h1 > 0.76;
      const warm = h1 > 0.88;
      const r = isLit ? (warm ? 1.0 : 0.76) : 0.30;
      const g = isLit ? (warm ? 0.82 : 0.89) : 0.43;
      const b = isLit ? (warm ? 0.42 : 1.0) : 0.62;
      const x1 = cx + Math.cos(a1) * wRad, z1 = cz + Math.sin(a1) * wRad;
      const x2 = cx + Math.cos(a2) * wRad, z2 = cz + Math.sin(a2) * wRad;
      pushTri(x1, wy, z1, x2, wy, z2, x2, wy + winH, z2, r, g, b);
      pushTri(x1, wy, z1, x2, wy + winH, z2, x1, wy + winH, z1, r, g, b);
    }
  }

  if (seed % 2 === 0) {
    const domeH = rad * 1.15;
    for (let i = 0; i < segs; i++) {
      const a1 = (i / segs) * Math.PI * 2;
      const a2 = ((i + 1) / segs) * Math.PI * 2;
      const dx1 = cx + Math.cos(a1) * rad * 0.85, dz1 = cz + Math.sin(a1) * rad * 0.85;
      const dx2 = cx + Math.cos(a2) * rad * 0.85, dz2 = cz + Math.sin(a2) * rad * 0.85;
      pushTri(dx1, h, dz1, dx2, h, dz2, cx, h + domeH, cz, c[0] * 0.88, c[1] * 0.92, c[2] * 0.96);
      pushTri(dx1, -h, dz1, dx2, -h, dz2, cx, -(h + domeH), cz, 0.02, 0.03, 0.06, 0.25, h + domeH);
    }
    addSpire(pushTri, cx, cz, h + domeH * 0.8, 0.14, 0.14, 3.6, new Array(0.28, 0.3, 0.34), 0);
  } else {
    addSpire(pushTri, cx, cz, h, rad * 0.45, rad * 0.45, 5.2 + (seed % 4), c, 0);
  }
}

function addFacadeWindows(
  quad: (a: number[], b: number[], c: number[], d: number[], r: number, g: number, bl: number) => void,
  rot: (lx: number, ly: number, lz: number) => number[],
  seed: number, wx: number, wz: number, h: number
): void {
  const isHigh = h > 16;
  const seedVar = Math.abs(Math.sin(seed * 19.13));
  const floorStep = (isHigh ? 0.82 : 0.88) + seedVar * 0.28;
  const baseOffset = 0.65 + (seed % 5) * 0.08;
  const floors = Math.max(1, Math.floor((h - baseOffset - 0.35) / floorStep));
  const colStep = (isHigh ? 0.44 : 0.48) + ((seed * 7) % 5) * 0.025;
  const colsX = Math.max(4, Math.floor((wx * 2 - 0.28) / colStep));
  const colsZ = Math.max(4, Math.floor((wz * 2 - 0.28) / colStep));
  const isPanoramic = isHigh && seed % 3 === 0;
  const winW = isPanoramic ? colStep * 0.36 : 0.115;
  const winH = floorStep * (isPanoramic ? 0.62 : 0.56);
  const eps = 0.04;

  for (let f = 0; f < floors; f++) {
    const wy = baseOffset + f * floorStep;
    for (let side = 0; side < 4; side++) {
      const isFB = side === 0 || side === 1;
      const cols = isFB ? colsX : colsZ;
      const span = isFB ? wx - 0.16 : wz - 0.16;
      for (let c = 0; c < cols; c++) {
        const u = -span + ((c + 0.5) / cols) * (span * 2);
        const room = Math.floor(c / 2);
        let h1 = Math.imul((seed + 17) ^ (f * 374761393) ^ (room * 668265263) ^ (side * 2246822519), 1274126177);
        h1 = ((h1 ^ (h1 >>> 15)) >>> 0) / 4294967296;
        let h2 = Math.imul((seed + 91) ^ (f * 1597334677) ^ (c * 3812015801) ^ (side * 2971215073), 2654435761);
        h2 = ((h2 ^ (h2 >>> 15)) >>> 0) / 4294967296;

        const isLit = (h1 > 0.72 && h2 > 0.25) || h2 > 0.86;
        const warm = h1 > 0.42;
        const r = isLit ? (warm ? 1.0 : 0.76) : 0.30;
        const g = isLit ? (warm ? 0.82 : 0.89) : 0.43;
        const b = isLit ? (warm ? 0.42 : 1.0) : 0.62;

        if (side === 0) quad(rot(u - winW, wy, wz + eps), rot(u + winW, wy, wz + eps), rot(u + winW, wy + winH, wz + eps), rot(u - winW, wy + winH, wz + eps), r, g, b);
        else if (side === 1) quad(rot(u + winW, wy, -wz - eps), rot(u - winW, wy, -wz - eps), rot(u - winW, wy + winH, -wz - eps), rot(u + winW, wy + winH, -wz - eps), r, g, b);
        else if (side === 2) quad(rot(wx + eps, wy, u + winW), rot(wx + eps, wy, u - winW), rot(wx + eps, wy + winH, u - winW), rot(wx + eps, wy + winH, u + winW), r, g, b);
        else quad(rot(-wx - eps, wy, u - winW), rot(-wx - eps, wy, u + winW), rot(-wx - eps, wy + winH, u + winW), rot(-wx - eps, wy + winH, u - winW), r, g, b);
      }
    }
  }
}

export function addBuilding(
  pushTri: TriFn, seed: number,
  cx: number, cz: number, wx: number, wz: number, h: number, yaw: number
): void {
  const c = pickBuildingColor(seed, h);
  const isTower = Math.abs(wx - wz) < 0.8;
  if (isTower && h > 13 && seed % 5 === 1) {
    addRoundTower(pushTri, seed, cx, cz, Math.min(wx, wz) * 0.98, h, c);
    return;
  }

  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const rot = (lx: number, ly: number, lz: number): number[] => new Array(cx + lx * cos - lz * sin, ly, cz + lx * sin + lz * cos);
  const p0 = rot(-wx, 0, wz), p1 = rot(wx, 0, wz), p2 = rot(wx, h, wz), p3 = rot(-wx, h, wz);
  const p4 = rot(wx, 0, -wz), p5 = rot(-wx, 0, -wz), p6 = rot(-wx, h, -wz), p7 = rot(wx, h, -wz);

  const sy = 0.095, ty = sy + 0.002;
  const b0 = rot(-wx, sy, wz), b1 = rot(wx, sy, wz), b2 = rot(wx, sy, -wz), b3 = rot(-wx, sy, -wz);
  const addShadowSide = (u0: number[], u1: number[]) => {
    pushTri(u0[0], sy, u0[2], u1[0], sy, u1[2], u1[0], ty, u1[2], 0.02, 0.03, 0.06, 0.25, h);
    pushTri(u0[0], sy, u0[2], u1[0], ty, u1[2], u0[0], ty, u0[2], 0.02, 0.03, 0.06, 0.25, h);
  };
  addShadowSide(b0, b1); addShadowSide(b1, b2); addShadowSide(b2, b3); addShadowSide(b3, b0);
  pushTri(b0[0], ty, b0[2], b1[0], ty, b1[2], b2[0], ty, b2[2], 0.02, 0.03, 0.06, 0.25, h);
  pushTri(b0[0], ty, b0[2], b2[0], ty, b2[2], b3[0], ty, b3[2], 0.02, 0.03, 0.06, 0.25, h);

  const quad = (a: number[], b: number[], d: number[], e: number[], r: number, g: number, bl: number) => {
    pushTri(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2], r, g, bl);
    pushTri(a[0], a[1], a[2], d[0], d[1], d[2], e[0], e[1], e[2], r, g, bl);
  };
  quad(p0, p1, p2, p3, c[0] * 1.04, c[1] * 1.04, c[2] * 1.04);
  quad(p4, p5, p6, p7, c[0] * 0.84, c[1] * 0.84, c[2] * 0.84);
  quad(p1, p4, p7, p2, c[0] * 0.94, c[1] * 0.94, c[2] * 0.94);
  quad(p5, p0, p3, p6, c[0] * 0.94, c[1] * 0.94, c[2] * 0.94);
  quad(p3, p2, p7, p6, c[0] * 0.68, c[1] * 0.68, c[2] * 0.68);

  if (h <= 8.5) addPitchedRoof(pushTri, rot, wx, wz, h, seed);
  else if (isTower && h > 14) {
    const crown = seed % 4;
    if (crown === 0 || crown === 1) {
      const rwx = wx * 0.62, rwz = wz * 0.62, rh = h + 2.6 + (seed % 4) * 0.7;
      const r0 = rot(-rwx, h, rwz), r1 = rot(rwx, h, rwz), r2 = rot(rwx, rh, rwz), r3 = rot(-rwx, rh, rwz);
      const r4 = rot(rwx, h, -rwz), r5 = rot(-rwx, h, -rwz), r6 = rot(-rwx, rh, -rwz), r7 = rot(rwx, rh, -rwz);
      quad(r0, r1, r2, r3, c[0] * 0.92, c[1] * 0.92, c[2] * 0.92);
      quad(r4, r5, r6, r7, c[0] * 0.76, c[1] * 0.76, c[2] * 0.76);
      quad(r1, r4, r7, r2, c[0] * 0.85, c[1] * 0.85, c[2] * 0.85);
      quad(r5, r0, r3, r6, c[0] * 0.85, c[1] * 0.85, c[2] * 0.85);
      quad(r3, r2, r7, r6, c[0] * 0.62, c[1] * 0.62, c[2] * 0.62);
      addShadowPoly(pushTri, new Array(r0, r1, r4, r5), h, rh);
      if (crown === 1) addSpire(pushTri, cx, cz, rh, rwx * 0.42, rwz * 0.42, 4.8 + (seed % 5), c, yaw);
    } else if (crown === 2) {
      const pyrH = 2.8 + (seed % 3) * 0.9;
      addSpire(pushTri, cx, cz, h, wx * 0.96, wz * 0.96, pyrH, c, yaw);
      addSpire(pushTri, cx, cz, h + pyrH * 0.85, 0.14, 0.14, 3.8, new Array(0.28, 0.3, 0.34), yaw);
    }
  }
  addFacadeWindows(quad, rot, seed, wx, wz, h);
}

function terrainHeightAt(x: number, z: number, seed: number, sample: BiomeSample): number {
  const dist = Math.hypot(x, z);
  const flatRadius = 190;
  if (dist <= flatRadius) return 0;
  if (sample.nearWater && z > 120) return 0;
  const t = Math.min(1, (dist - flatRadius) / 240);
  const smooth = t * t * (3 - 2 * t);
  const n1 = Math.sin(x * 0.015 + seed * 1.7) * Math.cos(z * 0.015 - seed * 1.1);
  const n2 = Math.sin((x * 0.034 - z * 0.028) + seed * 2.3) * 0.48;
  const n3 = Math.cos((x * 0.062 + z * 0.058) - seed * 0.9) * 0.22;
  const amp = sample.biome === 'desert' ? 11 : 17 + sample.mountainFactor * 22;
  return Math.max(0, (n1 + n2 + n3 + 0.72) * amp * smooth);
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
    // Строго пустынно-степная палитра (песок, охра, глина, светлый камень) без зелёных пятен
    let r = gr + shift * 1.15;
    let g = gg + shift * 0.88;
    let b = gb + shift * 0.42;
    r = r * (1 - rockSlope * 0.35) + 0.27 * rockSlope * 0.35;
    g = g * (1 - rockSlope * 0.35) + 0.22 * rockSlope * 0.35;
    b = b * (1 - rockSlope * 0.35) + 0.17 * rockSlope * 0.35;
    return new Array(Math.max(0.12, Math.min(0.44, r)), Math.max(0.09, Math.min(0.38, g)), Math.max(0.04, Math.min(0.26, b)));
  }

  // Палитра отталкивается строго от базового цвета биома (gr, gg, gb)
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
      const y00 = terrainHeightAt(x0, z0, seed, sample), y10 = terrainHeightAt(x1, z0, seed, sample);
      const y11 = terrainHeightAt(x1, z1, seed, sample), y01 = terrainHeightAt(x0, z1, seed, sample);
      const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
      const cy = (y00 + y10 + y11 + y01) * 0.25;
      const cA = terrainColorAt(cx - step * 0.2, cz - step * 0.2, cy, seed, sample);
      const cB = terrainColorAt(cx + step * 0.2, cz + step * 0.2, cy, seed, sample);
      // Строгий CCW обход (нормаль всегда смотрит вверх ny > 0, без чёрной «шахматки»)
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
      // Пустынный кактус / сухой кустарник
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

  const isPine = biome === 'snow' || idx % 2 === 0;
  const treeH = (isPine ? 7.7 : 4.9) * scale;
  const crownR = (isPine ? 2.0 : 2.3) * scale;
  const sy = baseY + 0.25;
  const ty = sy + 0.004;
  // Проекционная тень дерева: основание у ствола (y = sy), верхушка сдвигается по солнцу (y = ty)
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
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + Math.sin(seed + i) * 0.12;
      const ringR = 475 + Math.cos(seed * 1.7 + i * 2.3) * 55;
      const h = (36 + Math.abs(Math.sin(seed + i * 3.7)) * 62) * sample.mountainFactor;
      const spread = 68 + (i % 4) * 22;
      addMountainRidge(pushTri, Math.cos(ang) * ringR, Math.sin(ang) * ringR, spread, spread * 0.85, h, seed + i * 17, sample.biome === 'snow');
    }
  }
  const propCount = sample.biome === 'forest' ? 220 : 150;
  for (let i = 0; i < propCount; i++) {
    let h1 = Math.imul((seed + 11) ^ (i * 374761393), 1274126177);
    h1 = ((h1 ^ (h1 >>> 15)) >>> 0) / 4294967296;
    let h2 = Math.imul((seed + 53) ^ (i * 668265263), 2654435761);
    h2 = ((h2 ^ (h2 >>> 15)) >>> 0) / 4294967296;
    const ang = h1 * Math.PI * 2, dist = 175 + h2 * 225;
    const px = Math.cos(ang) * dist, pz = Math.sin(ang) * dist;
    if (sample.nearWater && pz > 65) continue;
    if (sample.mountainFactor > 0.3 && Math.hypot(px, pz) > 385) continue;
    addTreeOrDune(pushTri, px, pz, terrainHeightAt(px, pz, seed, sample), i, sample);
  }
}
