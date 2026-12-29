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

export function pushRoad(
  pushTri: TriFn, x1: number, z1: number, x2: number, z2: number, halfW: number, y1 = 0, y2 = 0
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz) || 1;
  const nx = (-dz / len) * halfW;
  const nz = (dx / len) * halfW;
  const ay1 = y1 + 0.18;
  const ay2 = y2 + 0.18;
  pushTri(x1 - nx, ay1, z1 - nz, x1 + nx, ay1, z1 + nz, x2 + nx, ay2, z2 + nz, 0.09, 0.12, 0.18);
  pushTri(x1 - nx, ay1, z1 - nz, x2 + nx, ay2, z2 + nz, x2 - nx, ay2, z2 - nz, 0.09, 0.12, 0.18);
  pushJointCap(pushTri, x1, z1, halfW, ay1, 0.09, 0.12, 0.18);
  pushJointCap(pushTri, x2, z2, halfW, ay2, 0.09, 0.12, 0.18);

  const lineW = 0.2;
  const lx = (-dz / len) * lineW;
  const lz = (dx / len) * lineW;
  pushTri(x1 - lx, ay1 + 0.015, z1 - lz, x1 + lx, ay1 + 0.015, z1 + lz, x2 + lx, ay2 + 0.015, z2 + lz, 0.85, 0.72, 0.42);
  pushTri(x1 - lx, ay1 + 0.015, z1 - lz, x2 + lx, ay2 + 0.015, z2 + lz, x2 - lx, ay2 + 0.015, z2 - lz, 0.85, 0.72, 0.42);
  pushJointCap(pushTri, x1, z1, lineW, ay1 + 0.015, 0.85, 0.72, 0.42);
  pushJointCap(pushTri, x2, z2, lineW, ay2 + 0.015, 0.85, 0.72, 0.42);
}

export function pushPlaza(
  pushTri: TriFn,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  shape: 'rect' | 'circle' = 'rect',
  groundY = 0
): void {
  const y = groundY + 0.24;
  const by = groundY - 1.5;
  if (shape === 'circle') {
    const r = Math.max(rx, rz);
    pushJointCap(pushTri, cx, cz, r, y, 0.14, 0.17, 0.23);
    pushJointCap(pushTri, cx, cz, Math.max(1, r - 0.9), y + 0.015, 0.18, 0.21, 0.28);
    for (let i = 0; i < 16; i++) {
      const a1 = (i / 16) * Math.PI * 2, a2 = ((i + 1) / 16) * Math.PI * 2;
      const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
      const x2 = cx + Math.cos(a2) * r, z2 = cz + Math.sin(a2) * r;
      pushTri(x1, by, z1, x2, by, z2, x2, y, z2, 0.11, 0.13, 0.18);
      pushTri(x1, by, z1, x2, y, z2, x1, y, z1, 0.11, 0.13, 0.18);
    }
    return;
  }
  pushTri(cx - rx, y, cz + rz, cx + rx, y, cz + rz, cx + rx, y, cz - rz, 0.14, 0.17, 0.23);
  pushTri(cx - rx, y, cz + rz, cx + rx, y, cz - rz, cx - rx, y, cz - rz, 0.14, 0.17, 0.23);
  const irx = Math.max(1, rx - 0.9), irz = Math.max(1, rz - 0.9);
  pushTri(cx - irx, y + 0.015, cz + irz, cx + irx, y + 0.015, cz + irz, cx + irx, y + 0.015, cz - irz, 0.18, 0.21, 0.28);
  pushTri(cx - irx, y + 0.015, cz + irz, cx + irx, y + 0.015, cz - irz, cx - irx, y + 0.015, cz - irz, 0.18, 0.21, 0.28);
  const c0 = [cx - rx, cz + rz], c1 = [cx + rx, cz + rz], c2 = [cx + rx, cz - rz], c3 = [cx - rx, cz - rz];
  for (const [a, b] of [[c0, c1], [c1, c2], [c2, c3], [c3, c0]]) {
    pushTri(a[0], by, a[1], b[0], by, b[1], b[0], y, b[1], 0.11, 0.13, 0.18);
    pushTri(a[0], by, a[1], b[0], y, b[1], a[0], y, a[1], 0.11, 0.13, 0.18);
  }
}

export function buildLaunchPad(pushTri: TriFn, lx: number, ly: number, lz: number): void {
  const y = ly + 0.26;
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

const WINDOW_LIGHT_PALETTE: number[][] = new Array(
  new Array(0.68, 0.46, 0.22),
  new Array(0.84, 0.62, 0.30),
  new Array(1.00, 0.80, 0.40),
  new Array(1.00, 0.90, 0.62),
  new Array(0.95, 0.96, 0.88),
  new Array(0.76, 0.88, 1.00),
  new Array(0.58, 0.72, 0.86),
  new Array(0.92, 0.68, 0.46)
);

function pickWindowColor(h1: number, h2: number): number[] {
  const isLit = (h1 > 0.72 && h2 > 0.25) || h2 > 0.86;
  if (!isLit) return new Array(0.30, 0.43, 0.52);
  const idx = Math.floor(((h1 * 13.7 + h2 * 7.3) % 1) * WINDOW_LIGHT_PALETTE.length);
  return WINDOW_LIGHT_PALETTE[Math.abs(idx) % WINDOW_LIGHT_PALETTE.length];
}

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
    new Array(0.24, 0.15, 0.12),
    new Array(0.16, 0.19, 0.24),
    new Array(0.22, 0.17, 0.14),
    new Array(0.17, 0.22, 0.19),
    new Array(0.19, 0.20, 0.22)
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
  cx: number, cz: number, rad: number, h: number, c: number[], baseY = 0
): void {
  const segs = 12;
  const topY = baseY + h;
  const footY = baseY - 4.0;
  const sy = baseY + 0.215;
  const ty = sy + 0.002;
  for (let i = 0; i < segs; i++) {
    const a1 = (i / segs) * Math.PI * 2;
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    const x1 = cx + Math.cos(a1) * rad, z1 = cz + Math.sin(a1) * rad;
    const x2 = cx + Math.cos(a2) * rad, z2 = cz + Math.sin(a2) * rad;
    const shade = 0.82 + 0.22 * Math.cos(a1);
    pushTri(x1, footY, z1, x2, footY, z2, x2, topY, z2, c[0] * shade, c[1] * shade, c[2] * shade);
    pushTri(x1, footY, z1, x2, topY, z2, x1, topY, z1, c[0] * shade, c[1] * shade, c[2] * shade);
    pushTri(cx, topY, cz, x1, topY, z1, x2, topY, z2, c[0] * 0.68, c[1] * 0.68, c[2] * 0.68);
    if (baseY <= 0.1) {
      pushTri(x1, sy, z1, x2, sy, z2, x2, ty, z2, 0.02, 0.03, 0.06, 0.25, topY);
      pushTri(x1, sy, z1, x2, ty, z2, x1, ty, z1, 0.02, 0.03, 0.06, 0.25, topY);
      pushTri(cx, ty, cz, x1, ty, z1, x2, ty, z2, 0.02, 0.03, 0.06, 0.25, topY);
    }
  }

  const floorStep = 0.95 + (seed % 4) * 0.08;
  const floors = Math.max(2, Math.floor((h - 1.2) / floorStep));
  const winH = floorStep * 0.56;
  const wRad = rad + 0.04;
  for (let f = 0; f < floors; f++) {
    const wy = baseY + 0.9 + f * floorStep;
    for (let i = 0; i < segs; i++) {
      const a1 = ((i + 0.22) / segs) * Math.PI * 2;
      const a2 = ((i + 0.78) / segs) * Math.PI * 2;
      let h1 = Math.imul((seed + 31) ^ (f * 374761393) ^ (i * 668265263), 1274126177);
      h1 = ((h1 ^ (h1 >>> 15)) >>> 0) / 4294967296;
      let h2 = Math.imul((seed + 73) ^ (f * 1597334677) ^ (i * 2971215073), 2654435761);
      h2 = ((h2 ^ (h2 >>> 15)) >>> 0) / 4294967296;
      const [r, g, b] = pickWindowColor(h1, h2);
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
      pushTri(dx1, topY, dz1, dx2, topY, dz2, cx, topY + domeH, cz, c[0] * 0.88, c[1] * 0.92, c[2] * 0.96);
      if (baseY <= 0.1) pushTri(dx1, -topY, dz1, dx2, -topY, dz2, cx, -(topY + domeH), cz, 0.02, 0.03, 0.06, 0.25, topY + domeH);
    }
    addSpire(pushTri, cx, cz, topY + domeH * 0.8, 0.14, 0.14, 3.6, new Array(0.28, 0.3, 0.34), 0);
  } else {
    addSpire(pushTri, cx, cz, topY, rad * 0.45, rad * 0.45, 5.2 + (seed % 4), c, 0);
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

        const [r, g, b] = pickWindowColor(h1, h2);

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
  cx: number, cz: number, wx: number, wz: number, h: number, yaw: number, baseY = 0
): void {
  const c = pickBuildingColor(seed, h);
  const isTower = Math.abs(wx - wz) < 0.8;
  if (isTower && h > 13 && seed % 5 === 1) {
    addRoundTower(pushTri, seed, cx, cz, Math.min(wx, wz) * 0.98, h, c, baseY);
    return;
  }

  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const rot = (lx: number, ly: number, lz: number): number[] => new Array(cx + lx * cos - lz * sin, baseY + ly, cz + lx * sin + lz * cos);
  const foot = -4.0;
  const p0 = rot(-wx, foot, wz), p1 = rot(wx, foot, wz), p2 = rot(wx, h, wz), p3 = rot(-wx, h, wz);
  const p4 = rot(wx, foot, -wz), p5 = rot(-wx, foot, -wz), p6 = rot(-wx, h, -wz), p7 = rot(wx, h, -wz);

  if (baseY <= 0.1) {
    const sy = 0.215, ty = sy + 0.002;
    const b0 = rot(-wx, sy, wz), b1 = rot(wx, sy, wz), b2 = rot(wx, sy, -wz), b3 = rot(-wx, sy, -wz);
    const addShadowSide = (u0: number[], u1: number[]) => {
      pushTri(u0[0], sy, u0[2], u1[0], sy, u1[2], u1[0], ty, u1[2], 0.02, 0.03, 0.06, 0.25, h);
      pushTri(u0[0], sy, u0[2], u1[0], ty, u1[2], u0[0], ty, u0[2], 0.02, 0.03, 0.06, 0.25, h);
    };
    addShadowSide(b0, b1); addShadowSide(b1, b2); addShadowSide(b2, b3); addShadowSide(b3, b0);
    pushTri(b0[0], ty, b0[2], b1[0], ty, b1[2], b2[0], ty, b2[2], 0.02, 0.03, 0.06, 0.25, h);
    pushTri(b0[0], ty, b0[2], b2[0], ty, b2[2], b3[0], ty, b3[2], 0.02, 0.03, 0.06, 0.25, h);
  }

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
      if (baseY <= 0.1) addShadowPoly(pushTri, new Array(r0, r1, r4, r5), h, rh);
      if (crown === 1) addSpire(pushTri, cx, cz, baseY + rh, rwx * 0.42, rwz * 0.42, 4.8 + (seed % 5), c, yaw);
    } else if (crown === 2) {
      const pyrH = 2.8 + (seed % 3) * 0.9;
      addSpire(pushTri, cx, cz, baseY + h, wx * 0.96, wz * 0.96, pyrH, c, yaw);
      addSpire(pushTri, cx, cz, baseY + h + pyrH * 0.85, 0.14, 0.14, 3.8, new Array(0.28, 0.3, 0.34), yaw);
    }
  }
  addFacadeWindows(quad, rot, seed, wx, wz, h);
}
