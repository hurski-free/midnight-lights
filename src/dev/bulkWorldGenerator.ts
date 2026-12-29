import { getLatitudeFromY, PLANET_TERRAIN, type SettlementSeed } from '../data/planetMap';
import { tCityName } from '../i18n';
import { buildRandomSettlement, type LocaleStore } from './editorGenerator';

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

function isSuitableLand(xNorm: number, yNorm: number): boolean {
  const poleDist = Math.min(yNorm, 1 - yNorm);
  if (poleDist < 0.09) return false;
  let v = 0;
  let amp = 0.5;
  let cx = xNorm * 6.0;
  let cy = yNorm * 3.2 + 1.4;
  let cp = 6;
  for (let i = 0; i < 5; i++) {
    v += amp * cyclicNoise(cx, cy, cp);
    cx *= 2;
    cy *= 2;
    cp *= 2;
    amp *= 0.5;
  }
  const lakeNoise = cyclicNoise(xNorm * 16.0 + 2.0, yNorm * 9.0 + 4.1, 16);
  if (lakeNoise > 0.84) return false;
  return v > PLANET_TERRAIN.waterLevel + 0.025 && v < PLANET_TERRAIN.waterLevel + 0.34;
}

function pickLandSpot(existing: SettlementSeed[]): { xNorm: number; yNorm: number } | null {
  for (let attempt = 0; attempt < 180; attempt++) {
    const xNorm = Number((0.03 + Math.random() * 0.94).toFixed(3));
    const yNorm = Number((0.10 + Math.random() * 0.80).toFixed(3));
    if (!isSuitableLand(xNorm, yNorm)) continue;
    const minDist = attempt < 110 ? 0.058 : 0.042;
    const tooClose = existing.some((s) => Math.hypot((s.xNorm - xNorm) * 2.0, s.yNorm - yNorm) < minDist);
    if (!tooClose) return { xNorm, yNorm };
  }
  return null;
}

export async function generateBulkWorld(
  localeMap: LocaleStore,
  onProgress: (done: number, total: number, currentName: string) => void
): Promise<SettlementSeed[]> {
  const totalTarget = 44 + Math.floor(Math.random() * 15);
  const seeds: SettlementSeed[] = [];
  const usedNames = new Set<string>();
  const waitFrame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 12)));

  for (let i = 0; i < totalTarget; i++) {
    const spot = pickLandSpot(seeds);
    if (!spot) break;

    let draft = buildRandomSettlement(spot.xNorm, spot.yNorm, getLatitudeFromY(spot.yNorm), i + 1, null, localeMap, false);
    for (let retry = 0; retry < 12 && usedNames.has(tCityName(draft.id)); retry++) {
      draft = buildRandomSettlement(spot.xNorm, spot.yNorm, getLatitudeFromY(spot.yNorm), i + 1, null, localeMap, false);
    }
    const label = tCityName(draft.id);
    usedNames.add(label);
    seeds.push(draft);

    onProgress(seeds.length, totalTarget, label);
    if (i % 2 === 1 || i === totalTarget - 1) {
      await waitFrame();
    }
  }
  return seeds;
}
