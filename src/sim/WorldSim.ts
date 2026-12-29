import { PLANET_TERRAIN } from '../data/planetMap';
import type { CloudCell, Settlement, WorldState } from '../types/world';

// 1 аркадные сутки планеты = 4 реальные минуты (240 сек)
const ARCADE_HOURS_PER_SEC = 24 / 240;

export function getLocalHour(state: WorldState, xNorm: number): number {
  // Вся планета: 24 часовых пояса (xNorm = 0 -> -12ч, xNorm = 0.5 -> UTC 0, xNorm = 1 -> +12ч)
  const tzOffset = (xNorm - 0.5) * PLANET_TERRAIN.timeZoneCount;
  const h = (state.solarTimeHours + tzOffset) % 24;
  return h < 0 ? h + 24 : h;
}

export function getLightMultiplier(localHour: number): number {
  // Ночь (с 20:00 до 05:00) = базовый коэффициент 1.0
  if (localHour >= 20 || localHour < 5) return 1.0;
  // Рассвет (05:00 .. 08:00) плавно снижает от 1.0 до 0.2
  if (localHour >= 5 && localHour < 8) {
    const t = (localHour - 5) / 3;
    return 1.0 - t * 0.8;
  }
  // Закат (17:00 .. 20:00) плавно поднимает от 0.2 до 1.0
  if (localHour >= 17 && localHour < 20) {
    const t = (localHour - 17) / 3;
    return 0.2 + t * 0.8;
  }
  // День (08:00 .. 17:00)
  return 0.2;
}

export function isColdLatitude(yNorm: number): boolean {
  // Холодные приполярные широты (северный и южный пояса), ближе к экватору — тёплая грозовая зона
  const poleDist = Math.min(yNorm, 1 - yNorm);
  return poleDist < PLANET_TERRAIN.coldLatitudeThreshold;
}

export function getWindAt(xNorm: number, yNorm: number, elapsed: number): { vx: number; vy: number } {
  const vx = 0.003 + Math.sin(yNorm * 5 + elapsed * 0.04) * 0.002;
  const vy = Math.cos(xNorm * 4 + elapsed * 0.03) * 0.0015;
  return { vx, vy };
}

export function getSettlementWind(
  state: WorldState,
  xNorm: number,
  yNorm: number,
  elapsed: number
): { vx: number; vy: number } {
  let bestCov = 0;
  let bestWind: { vx: number; vy: number } | null = null;
  for (let idx = 0; idx < state.clouds.length; idx++) {
    const c = state.clouds.at(idx)!;
    const cov = getCloudCoverageAt(c, idx, xNorm, yNorm);
    if (cov > bestCov) {
      bestCov = cov;
      bestWind = { vx: c.vx, vy: c.vy };
    }
  }
  return bestWind ?? getWindAt(xNorm, yNorm, elapsed);
}

export interface CloudLobe {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  rot: number;
}

export function getCloudLobes(c: CloudCell, idx: number): CloudLobe[] {
  const lobes: CloudLobe[] = [];
  const count = 7;
  for (let l = 0; l < count; l++) {
    const seed = (idx + 1) * 31.7 + l * 17.3;
    const spreadAngle = (l / count) * Math.PI * 2 + Math.sin(seed) * 0.25;
    const distFactor = l === 0 ? 0 : 0.16 + Math.abs(Math.cos(seed * 1.9)) * 0.22;
    const lx = Math.cos(spreadAngle) * c.radius * distFactor * 1.15;
    const ly = Math.sin(spreadAngle) * c.radius * distFactor * 0.65;
    const lr = c.radius * (0.38 + Math.abs(Math.sin(seed * 2.3)) * 0.22);
    lobes.push({
      lx,
      ly,
      rx: lr * 1.15,
      ry: lr * 0.75,
      rot: Math.sin(seed) * 0.3
    });
  }
  return lobes;
}

export function getCloudCoverageAt(c: CloudCell, idx: number, xNorm: number, yNorm: number): number {
  const windAngle = Math.atan2(c.vy, c.vx);
  const cosW = Math.cos(-windAngle);
  const sinW = Math.sin(-windAngle);
  const dx = xNorm - c.x;
  const dy = yNorm - c.y;
  const localX = dx * cosW - dy * sinW;
  const localY = dx * sinW + dy * cosW;

  let maxCoverage = 0;
  const lobes = getCloudLobes(c, idx);
  for (const lobe of lobes) {
    const cosL = Math.cos(-lobe.rot);
    const sinL = Math.sin(-lobe.rot);
    const px = localX - lobe.lx;
    const py = localY - lobe.ly;
    const ex = (px * cosL - py * sinL) / Math.max(0.001, lobe.rx);
    const ey = (px * sinL + py * cosL) / Math.max(0.001, lobe.ry);
    const normDist = Math.hypot(ex, ey);
    if (normDist < 1.0) {
      const cov = c.density * (1.0 - normDist * 0.75);
      if (cov > maxCoverage) maxCoverage = cov;
    }
  }
  return maxCoverage;
}

export function spawnCloudFront(state: WorldState, initial = false): void {
  const isEdgeLeft = !initial && Math.random() < 0.65;
  const x = isEdgeLeft ? -0.05 : Math.random();
  const y = 0.06 + Math.random() * 0.88;
  const isSevere = Math.random() < 0.38;
  const maxDensity = isSevere ? 0.95 : 0.58;
  state.clouds.push({
    x,
    y,
    vx: 0.01,
    vy: 0,
    radius: 0.075 + Math.random() * 0.085,
    density: initial ? maxDensity * (0.45 + Math.random() * 0.5) : 0.05,
    maxDensity,
    growing: true,
    isSevere
  });
}

export function updateWorldSim(state: WorldState, dt: number, elapsed: number): void {
  if (state.timeFrozen) {
    return;
  }

  state.solarTimeHours = (state.solarTimeHours + dt * ARCADE_HOURS_PER_SEC) % 24;

  // Поддержание популяции облачных фронтов (до 16 фронтов по всей планете)
  if (state.clouds.length < 16 && Math.random() < dt * 0.3) {
    spawnCloudFront(state, false);
  }

  for (let i = state.clouds.length - 1; i >= 0; i--) {
    const c: CloudCell = state.clouds[i];
    const wind = getWindAt(c.x, c.y, elapsed);
    c.vx = wind.vx;
    c.vy = wind.vy;
    c.x += c.vx * dt;
    c.y += c.vy * dt;

    if (c.growing) {
      c.density += dt * 0.012;
      if (c.density >= c.maxDensity) c.growing = false;
    } else {
      c.density -= dt * 0.007;
    }

    if (c.density <= 0 || c.x > 1.2 || c.y < -0.2 || c.y > 1.2) {
      state.clouds.splice(i, 1);
    }
  }

  // Оценка погоды над каждым населённым пунктом по точной форме долей облака
  for (const s of state.settlements) {
    let maxD = 0;
    let severeHit = false;
    let stormIsNorth = s.latitude === 'north';

    for (let idx = 0; idx < state.clouds.length; idx++) {
      const c = state.clouds.at(idx)!;
      const eff = getCloudCoverageAt(c, idx, s.xNorm, s.yNorm);
      if (eff > maxD) maxD = eff;
      if (c.isSevere && eff > 0.28) {
        severeHit = true;
        stormIsNorth = isColdLatitude(s.yNorm);
      }
    }
    s.cloudDensity = maxD;
    if (severeHit) {
      s.weather = stormIsNorth ? 'blizzard' : 'thunderstorm';
    } else if (maxD > 0.2) {
      s.weather = 'cloudy';
    } else {
      s.weather = 'clear';
    }
  }
}

export function isWeatherLocked(settlement: Settlement): boolean {
  return settlement.weather === 'blizzard' || settlement.weather === 'thunderstorm';
}

export const AUTO_MORTAR_START_HOUR = 23;

export function isAutoMortarWindowActive(localHour: number, durationMinutes: number): boolean {
  const elapsedSinceStart = (localHour - AUTO_MORTAR_START_HOUR + 24) % 24;
  return elapsedSinceStart < durationMinutes / 60;
}

export function formatAutoMortarWindow(durationMinutes: number): string {
  const endTotalMinutes = (AUTO_MORTAR_START_HOUR * 60 + durationMinutes) % (24 * 60);
  const endH = Math.floor(endTotalMinutes / 60).toString().padStart(2, '0');
  const endM = Math.floor(endTotalMinutes % 60).toString().padStart(2, '0');
  return `23:00–${endH}:${endM}`;
}
