import type { CityStructureData, LatitudeZone } from '../types/world';

export interface PlanetTerrainModel {
  waterLevel: number;
  polarSnowStart: number;
  polarSnowFull: number;
  coldLatitudeThreshold: number;
  tropicalBandWidth: number;
  mountainPower: number;
  mountainHeight: number;
  timeZoneCount: number;
}

export interface DistrictSeed {
  id: string;
  population: number;
  varietyRequired: number;
  optimalIntervalSec: number;
  seed: number;
  layout: 'village' | 'northern_fortress' | 'coastal_promenade' | 'radial_metropolis';
  launchPos: { x: number; y: number; z: number };
  maxHeight: number;
  density: number;
}

export type SurfaceBiome = 'snow' | 'forest' | 'steppe' | 'desert' | 'coastal';

export interface BiomeSample {
  biome: SurfaceBiome;
  groundRgb: { r: number; g: number; b: number };
  mountainFactor: number;
  nearWater: boolean;
}

export interface SettlementSeed {
  id: string;
  xNorm: number;
  yNorm: number;
  latitude: LatitudeZone;
  tier: 'town' | 'city' | 'metropolis';
  structure?: CityStructureData;
  districts: DistrictSeed[];
}

export const PLANET_TERRAIN: PlanetTerrainModel = {
  waterLevel: 0.44,
  polarSnowStart: 0.12,
  polarSnowFull: 0.04,
  coldLatitudeThreshold: 0.28,
  tropicalBandWidth: 0.22,
  mountainPower: 2.5,
  mountainHeight: 0.36,
  timeZoneCount: 24
};

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash2(px: number, py: number): number {
  return fract(Math.sin(px * 127.1 + py * 311.7) * 43758.5453123);
}

function cyclicNoise(px: number, py: number, periodX: number): number {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const fx = px - ix;
  const fy = py - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const wx0 = ((ix % periodX) + periodX) % periodX;
  const wx1 = (((ix + 1) % periodX) + periodX) % periodX;
  const a = hash2(wx0, iy);
  const b = hash2(wx1, iy);
  const c = hash2(wx0, iy + 1);
  const d = hash2(wx1, iy + 1);
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
}

function cyclicFbm(px: number, py: number, periodX: number): number {
  let v = 0;
  let amp = 0.5;
  let cx = px, cy = py, cp = periodX;
  for (let i = 0; i < 5; i++) {
    v += amp * cyclicNoise(cx, cy, cp);
    cx *= 2; cy *= 2; cp *= 2; amp *= 0.5;
  }
  return v;
}

export function sampleBiomeAt(xNorm: number, yNorm: number): BiomeSample {
  const px = xNorm * 6.0;
  const py = yNorm * 3.2 + 1.4;
  const continents = cyclicFbm(px, py, 6);
  const poleDist = Math.min(yNorm, 1.0 - yNorm);
  const ridgeRaw = 1.0 - Math.abs(cyclicNoise(px * 2.0 + 2.0, py * 2.0 + 3.1, 12) * 2.0 - 1.0);
  const ridge = Math.pow(ridgeRaw, PLANET_TERRAIN.mountainPower) * PLANET_TERRAIN.mountainHeight;
  const moisture = cyclicFbm(xNorm * 5.0 + 3.0, yNorm * 3.5 + 7.2, 5);
  const aridNoise = cyclicFbm(xNorm * 7.0 + 11.0, yNorm * 4.5 + 2.4, 7);

  const offsets = new Array(-0.025, 0.025);
  let nearWater = false;
  for (const dx of offsets) {
    for (const dy of offsets) {
      const nx = fract(xNorm + dx + 1.0);
      const ny = Math.max(0.05, Math.min(0.95, yNorm + dy));
      if (cyclicFbm(nx * 6.0, ny * 3.2 + 1.4, 6) < PLANET_TERRAIN.waterLevel) nearWater = true;
    }
  }

  const mountainFactor = Math.min(1, Math.max(0, (ridge + (continents - 0.55) * 0.4) * 2.6));
  const tempFactor = Math.min(1, Math.max(0, (poleDist - 0.1) / 0.2));
  const aridity = Math.min(1, Math.max(0, ((0.64 - moisture) * 1.9 + (aridNoise - 0.42) * 0.75) * tempFactor));

  if (poleDist < 0.17) {
    return { biome: 'snow', groundRgb: { r: 0.32, g: 0.37, b: 0.44 }, mountainFactor, nearWater };
  }
  if (aridity > 0.52) {
    return { biome: 'desert', groundRgb: { r: 0.34, g: 0.27, b: 0.14 }, mountainFactor, nearWater };
  }
  if (aridity > 0.30) {
    return { biome: 'steppe', groundRgb: { r: 0.22, g: 0.23, b: 0.11 }, mountainFactor, nearWater };
  }
  if (nearWater) {
    return { biome: 'coastal', groundRgb: { r: 0.11, g: 0.18, b: 0.12 }, mountainFactor, nearWater };
  }
  return { biome: 'forest', groundRgb: { r: 0.07, g: 0.17, b: 0.09 }, mountainFactor, nearWater };
}

export function getUtcOffsetFromX(xNorm: number): number {
  return Math.floor(xNorm * 24) - 12;
}

export function getLatitudeFromY(yNorm: number): LatitudeZone {
  if (yNorm < 0.25 || yNorm > 0.75) return 'north';
  if (yNorm >= 0.42 && yNorm <= 0.58) return 'south';
  return 'temperate';
}

export async function loadPlanetSettlements(): Promise<SettlementSeed[]> {
  const mod = await import('./settlements.json');
  return (mod.default ?? mod) as SettlementSeed[];
}
