import type { CityContext } from './cityContext';

function makeRng(seed: number): () => number {
  let s = (seed * 1664525 + 1013904223) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildSmartSettlement(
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
  const centerShiftZ = hasCoast ? -Math.round(cityR * 0.22) : 0;

  if (hasCoast) {
    ctx.buildCoastline(coastZ, seed);
  }

  generateSectorPlazas(ctx, rng, tier, pop, cityR, roadHalfW, centerShiftZ);
  buildRoadsFromPlazas(ctx, rng, tier, cityR, roadHalfW, hasCoast);
  if (hasCoast) {
    buildPromenadeRoad(ctx, cityR, roadHalfW);
  }
  ctx.assignLaunchPads(targets, Math.round(cityR * 0.88), rng);
  populateAlongRoads(ctx, seed, rng, tier, scale, cityR);
}

function generateSectorPlazas(
  ctx: CityContext, rng: () => number, tier: 'town' | 'city' | 'metropolis',
  pop: number, cityR: number, roadHalfW: number, centerShiftZ: number
): void {
  const maxPlazas =
    tier === 'town' ? (pop > 2200 || rng() > 0.45 ? 1 : 0)
      : tier === 'city' ? 1 + Math.floor(rng() * 3)
        : 2 + Math.floor(rng() * 4);
  const baseSectorA = rng() * Math.PI * 2;
  const minPlazaGap = Math.max(38, Math.round(cityR * 0.46));

  for (let i = 0; i < maxPlazas; i++) {
    const sectorCount = Math.max(1, maxPlazas - 1);
    const sectorAngle = baseSectorA + ((i - 1) / sectorCount) * Math.PI * 2;
    for (let attempt = 0; attempt < 28; attempt++) {
      const dist = i === 0 ? rng() * (cityR * 0.22) : (0.48 + rng() * 0.34) * cityR;
      const ang = i === 0 ? rng() * Math.PI * 2 : sectorAngle + (rng() - 0.5) * 0.65 + attempt * 0.12;
      const cx = Math.round(Math.cos(ang) * dist);
      const cz = Math.round(Math.sin(ang) * dist) + centerShiftZ;
      const shape: 'rect' | 'circle' = rng() > 0.45 ? 'circle' : 'rect';
      const baseR = tier === 'town' ? 9 : tier === 'city' ? 11 + Math.round(rng() * 4) : 13 + Math.round(rng() * 5);
      const rz = shape === 'circle' ? baseR : Math.max(9, baseR + Math.round((rng() - 0.5) * 6));
      if (ctx.addPlaza(cx, cz, baseR, rz, shape, roadHalfW, minPlazaGap)) break;
    }
  }
}

function buildPromenadeRoad(ctx: CityContext, cityR: number, roadHalfW: number): void {
  const span = Math.round(cityR * 1.15);
  const segs = 14;
  const step = (span * 2) / segs;
  for (let i = 0; i < segs; i++) {
    const x0 = -span + i * step;
    const x1 = x0 + step;
    ctx.addRoad(x0, ctx.getCoastZ(x0) - 6.5, x1, ctx.getCoastZ(x1) - 6.5, roadHalfW * 0.95);
  }
}

function buildRoadsFromPlazas(
  ctx: CityContext, rng: () => number, tier: 'town' | 'city' | 'metropolis',
  cityR: number, roadHalfW: number, nearWater: boolean
): void {
  const maxZ = nearWater && tier !== 'town' ? Math.round(ctx.waterMinZ - 8) : cityR;
  const minZ = -cityR;
  const mainPlaza = ctx.plazas.at(0);
  const cx0 = mainPlaza ? mainPlaza.cx : 0;
  const cz0 = mainPlaza ? mainPlaza.cz : nearWater && tier !== 'town' ? -Math.round(cityR * 0.22) : 0;

  if (tier === 'town') {
    buildTownRoads(ctx, rng, cx0, cz0, cityR, maxZ, roadHalfW, nearWater);
    return;
  }

  const archetype = Math.floor(rng() * 4);
  if (archetype === 0) buildRadialChordRoads(ctx, rng, tier, cx0, cz0, cityR, minZ, maxZ, roadHalfW);
  else if (archetype === 1) buildConstellationRoads(ctx, rng, cx0, cz0, cityR, minZ, maxZ, roadHalfW);
  else if (archetype === 2) buildCurvedBoulevards(ctx, rng, cx0, cz0, cityR, minZ, maxZ, roadHalfW, nearWater);
  else buildRotatedGridRoads(ctx, rng, tier, cx0, cz0, cityR, maxZ, roadHalfW, nearWater);
}

function buildTownRoads(
  ctx: CityContext, rng: () => number, cx0: number, cz0: number,
  cityR: number, maxZ: number, roadHalfW: number, nearWater: boolean
): void {
  const rot = nearWater ? (rng() - 0.5) * 0.35 : rng() * Math.PI;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const rotAdd = (ax: number, az: number, bx: number, bz: number, hw: number) => {
    const z1 = Math.min(maxZ, cz0 + ax * sin + az * cos);
    const z2 = Math.min(maxZ, cz0 + bx * sin + bz * cos);
    ctx.addRoad(cx0 + ax * cos - az * sin, z1, cx0 + bx * cos - bz * sin, z2, hw);
  };

  const style = Math.floor(rng() * 3);
  if (style === 0) {
    // 1. Лучевой посёлок вокруг площади с кольцевым проулком
    const rays = 5 + Math.floor(rng() * 2);
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      const len = cityR * (0.78 + rng() * 0.22);
      rotAdd(0, 0, Math.cos(a) * len, Math.sin(a) * len, roadHalfW * (k === 0 ? 1.0 : 0.85));
    }
    const ringR = cityR * 0.52;
    for (let k = 0; k < rays; k++) {
      const a1 = (k / rays) * Math.PI * 2;
      const a2 = ((k + 1) / rays) * Math.PI * 2;
      rotAdd(Math.cos(a1) * ringR, Math.sin(a1) * ringR, Math.cos(a2) * ringR, Math.sin(a2) * ringR, roadHalfW * 0.8);
    }
  } else if (style === 1) {
    // 2. Сетка кварталов с параллельными улицами и переулками
    const mainShift = (rng() - 0.5) * 10;
    rotAdd(-cityR, 0, 0, mainShift, roadHalfW);
    rotAdd(0, mainShift, cityR, 0, roadHalfW);
    for (const sideZ of [-24, 24]) {
      rotAdd(-cityR * 0.72, sideZ, cityR * 0.72, sideZ + (rng() - 0.5) * 6, roadHalfW * 0.82);
    }
    for (const crossX of [-34, 0, 34]) {
      rotAdd(crossX, -cityR * 0.68, crossX + (rng() - 0.5) * 8, cityR * 0.68, roadHalfW * 0.82);
    }
  } else {
    // 3. Изогнутый главный тракт с боковыми тупиками и проулками
    const bend = (rng() - 0.5) * 18;
    rotAdd(-cityR, -6, -cityR * 0.3, bend, roadHalfW);
    rotAdd(-cityR * 0.3, bend, cityR * 0.35, -bend * 0.6, roadHalfW);
    rotAdd(cityR * 0.35, -bend * 0.6, cityR, 6, roadHalfW);
    for (const ox of [-38, -12, 16, 40]) {
      rotAdd(ox, -cityR * 0.65, ox + (rng() - 0.5) * 14, cityR * 0.65, roadHalfW * 0.8);
    }
  }
}

function buildRadialChordRoads(
  ctx: CityContext, rng: () => number, tier: 'city' | 'metropolis',
  cx0: number, cz0: number, cityR: number, minZ: number, maxZ: number, roadHalfW: number
): void {
  const spokes = tier === 'metropolis' ? 9 : 7;
  const baseA = rng() * Math.PI * 2;
  const rayAngles: number[] = [];
  for (let k = 0; k < spokes; k++) rayAngles.push(baseA + (k / spokes) * Math.PI * 2 + (rng() - 0.5) * 0.22);
  rayAngles.sort((a, b) => a - b);
  for (const a of rayAngles) {
    ctx.addRoad(cx0, cz0, cx0 + Math.cos(a) * cityR, Math.max(minZ, Math.min(maxZ, cz0 + Math.sin(a) * cityR)), roadHalfW);
  }
  const mainPlaza = ctx.plazas.at(0);
  const chordStep = tier === 'metropolis' ? 34 : 32;
  const startR = mainPlaza ? Math.round(mainPlaza.ringR + 26) : 32;
  for (let rad = startR; rad <= cityR; rad += chordStep) {
    for (let k = 0; k < rayAngles.length; k++) {
      const a1 = rayAngles[k], a2 = rayAngles[(k + 1) % rayAngles.length];
      const z1 = Math.max(minZ, Math.min(maxZ, cz0 + Math.sin(a1) * rad));
      const z2 = Math.max(minZ, Math.min(maxZ, cz0 + Math.sin(a2) * rad));
      ctx.addRoad(cx0 + Math.cos(a1) * rad, z1, cx0 + Math.cos(a2) * rad, z2, roadHalfW * 0.88);
    }
  }
}

function buildConstellationRoads(
  ctx: CityContext, rng: () => number,
  cx0: number, cz0: number, cityR: number, minZ: number, maxZ: number, roadHalfW: number
): void {
  const nodes = ctx.plazas.map((p) => new Array(p.cx, p.cz));
  if (nodes.length < 2) {
    nodes.push(new Array(cx0 + cityR * 0.5, cz0 - cityR * 0.35));
    nodes.push(new Array(cx0 - cityR * 0.5, cz0 + cityR * 0.35));
  }
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) ctx.addRoad(nodes[i][0], nodes[i][1], nodes[j][0], nodes[j][1], roadHalfW);
    const n = nodes[i];
    const offA = rng() * Math.PI;
    for (let r = 0; r < 5; r++) {
      const a = offA + (r / 5) * Math.PI * 2;
      ctx.addRoad(n[0], n[1], n[0] + Math.cos(a) * cityR * 0.85, Math.max(minZ, Math.min(maxZ, n[1] + Math.sin(a) * cityR * 0.85)), roadHalfW * 0.9);
    }
  }
  for (let s = 0; s < 14; s++) {
    const a1 = (s / 14) * Math.PI * 2, a2 = ((s + 1) / 14) * Math.PI * 2, r = cityR * 0.92;
    ctx.addRoad(Math.cos(a1) * r, Math.min(maxZ, Math.sin(a1) * r), Math.cos(a2) * r, Math.min(maxZ, Math.sin(a2) * r), roadHalfW * 0.9);
  }
}

function buildCurvedBoulevards(
  ctx: CityContext, rng: () => number,
  cx0: number, cz0: number, cityR: number, minZ: number, maxZ: number, roadHalfW: number, nearWater: boolean
): void {
  const yaw = nearWater ? 0 : rng() * Math.PI;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const wave = (0.12 + rng() * 0.14) * cityR;
  const rotAdd = (ax: number, az: number, bx: number, bz: number, hw: number) => {
    const x1 = cx0 + ax * cos - az * sin, z1 = Math.max(minZ, Math.min(maxZ, cz0 + ax * sin + az * cos));
    const x2 = cx0 + bx * cos - bz * sin, z2 = Math.max(minZ, Math.min(maxZ, cz0 + bx * sin + bz * cos));
    ctx.addRoad(x1, z1, x2, z2, hw);
  };
  for (let z = -cityR; z <= cityR; z += 34) {
    for (let s = 0; s < 6; s++) {
      const t1 = -1 + (s / 6) * 2, t2 = -1 + ((s + 1) / 6) * 2;
      rotAdd(t1 * cityR, z + Math.sin(t1 * Math.PI) * wave, t2 * cityR, z + Math.sin(t2 * Math.PI) * wave, roadHalfW);
    }
  }
  for (let x = -cityR; x <= cityR; x += 38) rotAdd(x, -cityR, x + (rng() - 0.5) * 24, cityR, roadHalfW * 0.9);
}

function buildRotatedGridRoads(
  ctx: CityContext, rng: () => number, tier: 'city' | 'metropolis',
  cx0: number, cz0: number, cityR: number, maxZ: number, roadHalfW: number, nearWater: boolean
): void {
  const yaw = nearWater ? 0 : (rng() - 0.5) * 1.1;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const step = tier === 'metropolis' ? 32 : 35;
  const rotAdd = (ax: number, az: number, bx: number, bz: number, hw: number) => {
    const x1 = cx0 + ax * cos - az * sin, z1 = Math.min(maxZ, cz0 + ax * sin + az * cos);
    const x2 = cx0 + bx * cos - bz * sin, z2 = Math.min(maxZ, cz0 + bx * sin + bz * cos);
    ctx.addRoad(x1, z1, x2, z2, hw);
  };
  for (let pos = -cityR; pos <= cityR; pos += step) {
    rotAdd(pos, -cityR, pos, cityR, roadHalfW);
    if (!nearWater || cz0 + pos <= maxZ - 6) rotAdd(-cityR, pos, cityR, pos, roadHalfW);
  }
  rotAdd(-cityR, -cityR * 0.7, cityR, cityR * 0.7, roadHalfW * 1.05);
}

function sampleLotSpec(
  rng: () => number, tier: 'town' | 'city' | 'metropolis', rNorm: number, scale: number, hasCoreHighrise: boolean, suburbSector: boolean
): { wx: number; wz: number; h: number } | null {
  if (tier === 'town') {
    return { wx: 2.3 + rng() * 0.6, wz: 1.8 + rng() * 0.45, h: 2.6 + rng() * 1.7 };
  }
  if (tier === 'city') {
    if (rNorm >= 0.74 && suburbSector) {
      if (rng() < 0.52) return null;
      return { wx: 2.2 + rng() * 0.55, wz: 1.8 + rng() * 0.45, h: 2.8 + rng() * 2.1 };
    }
    const isCoreLandmark = rNorm < 0.25 && (!hasCoreHighrise || rng() > 0.74);
    if (isCoreLandmark) return { wx: 2.5 + rng() * 0.45, wz: 2.5 + rng() * 0.45, h: (18 + rng() * 7) * scale };
    const isMidTower = rNorm < 0.5 && rng() > 0.7;
    if (isMidTower) return { wx: 2.3 + rng() * 0.45, wz: 2.3 + rng() * 0.45, h: (10.5 + rng() * 4.5) * scale };
    return { wx: 1.9 + rng() * 0.4, wz: 4.3 + rng() * 1.1, h: 6.2 + rng() * 4.0 };
  }
  if (rNorm >= 0.86 && suburbSector) {
    if (rng() < 0.62) return null;
    return { wx: 2.2 + rng() * 0.55, wz: 1.8 + rng() * 0.45, h: 3.0 + rng() * 2.3 };
  }
  if (rNorm >= 0.66) {
    if (rng() > 0.9) return { wx: 2.4 + rng() * 0.45, wz: 2.4 + rng() * 0.45, h: (14 + rng() * 6) * scale };
    return { wx: 1.9 + rng() * 0.4, wz: 4.8 + rng() * 1.1, h: 6.8 + rng() * 4.8 };
  }
  const skyChance = rNorm < 0.34 ? 0.76 : Math.max(0.14, 0.54 - (rNorm - 0.34) * 1.2);
  if (rng() < skyChance) {
    const heightBoost = rNorm < 0.34 ? 1.0 : 0.72;
    return { wx: 2.55 + rng() * 0.5, wz: 2.55 + rng() * 0.5, h: (21 + rng() * 18) * scale * heightBoost };
  }
  return { wx: 2.0 + rng() * 0.45, wz: 4.4 + rng() * 1.0, h: (9.5 + rng() * 6.5) * scale };
}

function populateAlongRoads(
  ctx: CityContext, seed: number, rng: () => number, tier: 'town' | 'city' | 'metropolis', scale: number, cityR: number
): void {
  let idx = 0;
  let cityHighriseCount = 0;
  for (const seg of ctx.roads) {
    const dx = seg.x2 - seg.x1, dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(dz, dx);
    const step = tier === 'town' ? 6.8 : 7.6;
    const steps = Math.max(1, Math.floor(len / step));
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const bx = seg.x1 + dx * t, bz = seg.z1 + dz * t;
      const rows = tier === 'town' ? 2 : 3;
      for (let row = 0; row < rows; row++) {
        for (const side of new Array(-1, 1)) {
          if (rng() < (tier === 'town' && row === 1 ? 0.28 : 0.07)) continue;
          const rowStep = tier === 'town' ? 7.2 : 8.4;
          const off = seg.halfW + 2.8 + row * rowStep;
          const jitterAlong = tier === 'town' && row === 1 ? (rng() - 0.5) * 3.0 : 0;
          const cx = bx + Math.cos(yaw) * jitterAlong - Math.sin(yaw) * off * side;
          const cz = bz + Math.sin(yaw) * jitterAlong + Math.cos(yaw) * off * side;
          const ang = Math.atan2(cz, cx);
          const lobe = 0.88 + 0.16 * Math.sin(ang * 2 + seed * 0.7) * Math.cos(ang * 3 - seed * 0.4);
          const rNorm = Math.hypot(cx, cz) / Math.max(1, cityR * lobe);
          const suburbSector = Math.sin(ang + seed * 1.3) > 0.15;
          const spec = sampleLotSpec(rng, tier, rNorm, scale, cityHighriseCount > 0, suburbSector);
          if (!spec) continue;
          if (tier !== 'town' && spec.h <= 5.8 && row > 0) continue;
          const rotYaw = yaw + (spec.wx < spec.wz && spec.h > 5.8 ? Math.PI * 0.5 : 0);
          if (ctx.tryBuilding(seed + idx++, cx, cz, spec.wx, spec.wz, spec.h, rotYaw) && spec.h >= 17) {
            cityHighriseCount++;
          }
        }
      }
    }
  }
}
