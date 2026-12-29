import type { SettlementSeed } from '../data/planetMap';
import {
  ROCKET_TRAIL_CATALOG,
  SHELL_CATALOG,
  type RocketTrailId,
  type ShellId
} from '../types/fireworks';
import type { District, ResearchId, Settlement, WorldState } from '../types/world';
import {
  getLightMultiplier,
  getLocalHour,
  isAutoMortarWindowActive,
  isWeatherLocked,
  spawnCloudFront
} from './WorldSim';

export function createInitialWorld(seeds: SettlementSeed[]): WorldState {
  const settlements: Settlement[] = seeds.map((s) => {
    const sharedPositions = s.districts.map((item) => ({ ...item.launchPos }));
    const totalPop = s.districts.reduce((acc, item) => acc + item.population, 0);
    const citySeed = s.districts.at(0)?.seed ?? 1;
    return {
      id: s.id,
      xNorm: s.xNorm,
      yNorm: s.yNorm,
      latitude: s.latitude,
      tier: s.tier,
      weather: 'clear',
      cloudDensity: 0,
      districts: s.districts.map((d, idx): District => ({
        id: d.id,
        population: d.population,
        varietyRequired: d.varietyRequired,
        optimalIntervalSec: d.optimalIntervalSec,
        architecture: {
          cityId: s.id,
          seed: citySeed,
          layout: d.layout,
          tier: s.tier,
          population: totalPop,
          launchPos: sharedPositions[idx],
          allLaunchPositions: sharedPositions,
          ...(s.structure ? { structure: s.structure } : {}),
          maxHeight: d.maxHeight,
          density: d.density
        },
      autoMortars: 0,
      autoMortarShells: new Array(),
      autoTimer: 0,
      autoCursor: 0,
      manualHype: 0,
      afterglowPeakRate: 0,
      afterglowHoursLeft: 0,
      lastLaunchTime: -999,
      recentIntervals: new Array(),
      usedShells: new Array(),
        currentJoyRate: 0
      }))
    };
  });

  const world: WorldState = {
    joy: 0,
    totalJoyRate: 0,
    solarTimeHours: 14.0,
    timeFrozen: false,
    totalMortars: 1,
    lastManualLaunchTime: -999,
    autoMortarDurationMinutes: 60,
    quickFuseLevel: 0,
    researchLevels: {
      joy_resonance: 0,
      full_coverage_boost: 0,
      emotion_afterglow: 0,
      town_festivity: 0
    },
    unlockedTrails: new Array(),
    unlockedShells: new Array('spherical_burst'),
    selectedShell: 'spherical_burst',
    settlements,
    selectedSettlementId: settlements.at(0)?.id || null,
    selectedDistrictId: settlements.at(0)?.districts.at(0)?.id || null,
    activeView: 'map',
    clouds: new Array()
  };

  for (let i = 0; i < 11; i++) {
    spawnCloudFront(world, true);
  }
  return world;
}

export const MAX_DISTRICT_AUTO_MORTARS = 4;

export function getFreeMortars(state: WorldState): number {
  let assigned = 0;
  for (const s of state.settlements) {
    for (const d of s.districts) {
      assigned += d.autoMortars;
    }
  }
  return Math.max(0, state.totalMortars - 1 - assigned);
}

export const BASE_AUTO_MORTAR_DURATION_MIN = 60;
export const MAX_AUTO_MORTAR_DURATION_MIN = 240;
export const AUTO_MORTAR_DURATION_STEP_MIN = 60;

export function getAutoDurationUpgradeCost(state: WorldState): number {
  const level = Math.max(
    0,
    Math.floor((state.autoMortarDurationMinutes - BASE_AUTO_MORTAR_DURATION_MIN) / AUTO_MORTAR_DURATION_STEP_MIN)
  );
  return Math.floor(10000 * Math.pow(3.5, level));
}

export function buyAutoDurationUpgrade(state: WorldState): boolean {
  if (state.autoMortarDurationMinutes >= MAX_AUTO_MORTAR_DURATION_MIN) return false;
  const cost = getAutoDurationUpgradeCost(state);
  if (state.joy < cost) return false;
  state.joy -= cost;
  state.autoMortarDurationMinutes = Math.min(
    MAX_AUTO_MORTAR_DURATION_MIN,
    state.autoMortarDurationMinutes + AUTO_MORTAR_DURATION_STEP_MIN
  );
  return true;
}

export function getNewMortarCost(state: WorldState): number {
  return Math.floor(150 * Math.pow(1.04, state.totalMortars - 1));
}

export function buyNewMortar(state: WorldState): boolean {
  const cost = getNewMortarCost(state);
  if (state.joy < cost) return false;
  state.joy -= cost;
  state.totalMortars += 1;
  return true;
}

export function assignAutoMortar(
  state: WorldState,
  settlementId: string,
  districtId: string,
  shellId: ShellId = state.selectedShell
): boolean {
  if (state.totalMortars < 2 || getFreeMortars(state) <= 0) return false;
  const s = state.settlements.find((item) => item.id === settlementId);
  const d = s?.districts.find((item) => item.id === districtId);
  if (!d || d.autoMortars >= MAX_DISTRICT_AUTO_MORTARS) return false;
  const chosenShell = state.unlockedShells.includes(shellId) ? shellId : (state.unlockedShells[0] || 'spherical_burst');
  d.autoMortars += 1;
  d.autoMortarShells.push(chosenShell);
  if (!d.usedShells.includes(chosenShell)) {
    d.usedShells.push(chosenShell);
    if (d.usedShells.length > 6) d.usedShells.shift();
  }
  return true;
}

export function setAutoMortarShell(
  state: WorldState,
  settlementId: string,
  districtId: string,
  mortarIndex: number,
  shellId: ShellId
): boolean {
  const s = state.settlements.find((item) => item.id === settlementId);
  const d = s?.districts.find((item) => item.id === districtId);
  if (!d || mortarIndex < 0 || mortarIndex >= d.autoMortars) return false;
  if (!state.unlockedShells.includes(shellId)) return false;

  while (d.autoMortarShells.length < d.autoMortars) {
    d.autoMortarShells.push('spherical_burst');
  }
  d.autoMortarShells[mortarIndex] = shellId;
  if (!d.usedShells.includes(shellId)) {
    d.usedShells.push(shellId);
    if (d.usedShells.length > 6) d.usedShells.shift();
  }
  return true;
}

export function unlockShell(state: WorldState, shellId: ShellId): boolean {
  if (state.unlockedShells.includes(shellId)) return false;
  const spec = SHELL_CATALOG.find((item) => item.id === shellId);
  if (!spec || state.joy < spec.cost) return false;
  state.joy -= spec.cost;
  state.unlockedShells.push(shellId);
  state.selectedShell = shellId;
  return true;
}

export function unlockRocketTrail(state: WorldState, trailId: RocketTrailId): boolean {
  if (state.unlockedTrails.includes(trailId)) return false;
  const spec = ROCKET_TRAIL_CATALOG.find((item) => item.id === trailId);
  if (!spec || state.joy < spec.cost) return false;
  state.joy -= spec.cost;
  state.unlockedTrails.push(trailId);
  return true;
}

export function pickRandomUnlockedTrail(state: WorldState): RocketTrailId | null {
  if (!state.unlockedTrails || state.unlockedTrails.length === 0) return null;
  const idx = Math.floor(Math.random() * state.unlockedTrails.length);
  return state.unlockedTrails[idx] ?? null;
}

export const MANUAL_COOLDOWN_SEC = 1.6;

export interface ResearchSpec {
  id: ResearchId;
  maxLevel: number;
  baseCost: number;
  growth: number;
}

export const MAX_QUICK_FUSE_LEVEL = 5;

export function getQuickFuseCost(state: WorldState): number {
  const lvl = state.quickFuseLevel || 0;
  return Math.floor(1200 * Math.pow(2.1, lvl));
}

export function buyQuickFuseUpgrade(state: WorldState): boolean {
  const lvl = state.quickFuseLevel || 0;
  if (lvl >= MAX_QUICK_FUSE_LEVEL) return false;
  const cost = getQuickFuseCost(state);
  if (state.joy < cost) return false;
  state.joy -= cost;
  state.quickFuseLevel = lvl + 1;
  return true;
}

export function getEffectiveManualCooldown(state: WorldState): number {
  const lvl = state.quickFuseLevel || 0;
  return Math.max(0.6, MANUAL_COOLDOWN_SEC - lvl * 0.2);
}

export const RESEARCH_CATALOG: ResearchSpec[] = [
  { id: 'joy_resonance', maxLevel: 10, baseCost: 2000, growth: 1.85 },
  { id: 'full_coverage_boost', maxLevel: 5, baseCost: 3500, growth: 2.2 },
  { id: 'town_festivity', maxLevel: 20, baseCost: 600, growth: 1.3 },
  { id: 'emotion_afterglow', maxLevel: 5, baseCost: 4000, growth: 2.3 }
];

export function getResearchCost(state: WorldState, id: ResearchId): number {
  const spec = RESEARCH_CATALOG.find((item) => item.id === id);
  if (!spec) return 999999;
  const lvl = state.researchLevels[id] || 0;
  return Math.floor(spec.baseCost * Math.pow(spec.growth, lvl));
}

export function buyResearch(state: WorldState, id: ResearchId): boolean {
  const spec = RESEARCH_CATALOG.find((item) => item.id === id);
  if (!spec) return false;
  const lvl = state.researchLevels[id] || 0;
  if (lvl >= spec.maxLevel) return false;
  const cost = getResearchCost(state, id);
  if (state.joy < cost) return false;
  state.joy -= cost;
  state.researchLevels[id] = lvl + 1;
  return true;
}

export function getCadenceMultiplier(d: District): number {
  if (d.recentIntervals.length === 0) return 1.0;
  const avg = d.recentIntervals.reduce((a, b) => a + b, 0) / d.recentIntervals.length;
  const diff = Math.abs(avg - d.optimalIntervalSec);
  const tolerance = Math.max(0.8, d.optimalIntervalSec * 0.65);
  return Math.max(0.35, Math.min(1.25, 1.25 - (diff / tolerance) * 0.55));
}

export function getVarietyStats(d: District): { uniqueCount: number; multiplier: number } {
  const combined = new Set<ShellId>([...d.autoMortarShells, ...d.usedShells]);
  const uniqueCount = combined.size;
  if (uniqueCount === 0) {
    return { uniqueCount: 0, multiplier: 0.5 };
  }
  const req = Math.max(1, d.varietyRequired);
  const ratio = uniqueCount / req;
  if (ratio < 1) {
    return { uniqueCount, multiplier: Number((0.4 + ratio * 0.6).toFixed(2)) };
  }
  const bonus = Math.min(1.35, 1.0 + (uniqueCount - req) * 0.15);
  return { uniqueCount, multiplier: Number(bonus.toFixed(2)) };
}

export function getManualCooldownLeft(
  state: WorldState,
  settlementId: string,
  districtId: string,
  nowSec: number
): number {
  const s = state.settlements.find((item) => item.id === settlementId);
  const d = s?.districts.find((item) => item.id === districtId);
  if (!d) return 0;
  const cd = getEffectiveManualCooldown(state);
  const lastLaunch = Math.max(state.lastManualLaunchTime ?? -999, d.lastLaunchTime);
  return Math.max(0, cd - (nowSec - lastLaunch));
}

export function registerManualLaunch(
  state: WorldState,
  settlementId: string,
  districtId: string,
  shellId: ShellId,
  nowSec: number,
  ignoreWeather = false
): boolean {
  const s = state.settlements.find((item) => item.id === settlementId);
  const d = s?.districts.find((item) => item.id === districtId);
  if (!s || !d) return false;
  if (!ignoreWeather && isWeatherLocked(s)) return false;
  const cd = getEffectiveManualCooldown(state);
  const lastGlobalLaunch = state.lastManualLaunchTime ?? -999;
  if (nowSec - lastGlobalLaunch < cd) return false;

  const dt = nowSec - d.lastLaunchTime;
  state.lastManualLaunchTime = nowSec;
  d.lastLaunchTime = nowSec;
  if (dt > 0.2 && dt < 20) {
    d.recentIntervals.push(dt);
    if (d.recentIntervals.length > 5) d.recentIntervals.shift();
  }

  d.usedShells.push(shellId);
  if (d.usedShells.length > 6) d.usedShells.shift();

  if (!state.timeFrozen) {
    const cadenceMult = getCadenceMultiplier(d);
    d.manualHype = Math.min(3.5, d.manualHype + 0.85 * cadenceMult);
  }
  return true;
}

export function stepEconomy(
  state: WorldState,
  dt: number,
  _elapsed: number,
  onSelectedSettlementAutoFire?: (district: District, shellId: ShellId) => void
): void {
  let totalRate = 0;

  for (const s of state.settlements) {
    const locked = isWeatherLocked(s);
    const localHour = getLocalHour(state, s.xNorm);
    const inAutoWindow = isAutoMortarWindowActive(localHour, state.autoMortarDurationMinutes);
    const lightMult = getLightMultiplier(localHour);

    const afterglowMaxHours = state.researchLevels?.emotion_afterglow || 0;
    const arcadeHoursElapsed = dt * (24 / 240);

    let activeDistricts = 0;
    for (const d of s.districts) {
      if (locked) {
        d.manualHype = 0;
        d.afterglowPeakRate = 0;
        d.afterglowHoursLeft = 0;
        d.currentJoyRate = 0;
        continue;
      }

      const activeAutoCount = inAutoWindow ? d.autoMortars : 0;

      if (state.timeFrozen) {
        d.currentJoyRate = 0;
      } else {
        if (d.manualHype > 0) {
          const decayRate = d.autoMortars > 0 && inAutoWindow ? 0.14 : 0.22;
          d.manualHype = Math.max(0, d.manualHype - dt * decayRate);
        }

        const totalPower = activeAutoCount + d.manualHype;
        if (totalPower > 0.001) {
          activeDistricts += 1;
          const { multiplier: varietyMult } = getVarietyStats(d);
          const popScale = Math.pow(d.population / 2000, 0.35);
          const baseUnitRate = 4.0 + popScale * 5.5;
          const liveRate = totalPower * baseUnitRate * lightMult * varietyMult;
          d.currentJoyRate = liveRate;

          if (afterglowMaxHours > 0) {
            d.afterglowPeakRate = Math.max(d.afterglowPeakRate * 0.995, liveRate);
            d.afterglowHoursLeft = afterglowMaxHours;
          }
        } else if (afterglowMaxHours > 0 && d.afterglowHoursLeft > 0 && d.afterglowPeakRate > 0.01) {
          d.afterglowHoursLeft = Math.max(0, d.afterglowHoursLeft - arcadeHoursElapsed);
          const fadeRatio = d.afterglowHoursLeft / afterglowMaxHours;
          d.currentJoyRate = d.afterglowPeakRate * fadeRatio;
          if (d.afterglowHoursLeft <= 0) {
            d.afterglowPeakRate = 0;
            d.currentJoyRate = 0;
          }
        } else {
          d.currentJoyRate = 0;
        }
      }

      if (activeAutoCount > 0) {
        const baseStepInterval = d.optimalIntervalSec * 1.75;
        const queuePace = activeAutoCount > 1 ? Math.min(1.85, 1 + (activeAutoCount - 1) * 0.22) : 1.0;
        d.autoTimer += dt * queuePace;
        if (d.autoTimer >= baseStepInterval) {
          const quickFollowUp = activeAutoCount > 1 && Math.random() < 0.16;
          d.autoTimer = quickFollowUp ? Math.max(0, baseStepInterval - (0.18 + Math.random() * 0.18)) : 0;
          if (s.id === state.selectedSettlementId && onSelectedSettlementAutoFire) {
            const pool = d.autoMortarShells.length > 0 ? d.autoMortarShells : [state.selectedShell];
            const idx = d.autoCursor % pool.length;
            d.autoCursor = (d.autoCursor + 1) % pool.length;
            onSelectedSettlementAutoFire(d, pool[idx]);
          }
        }
      }
    }

    if (!state.timeFrozen) {
      const coverageLvl = state.researchLevels?.full_coverage_boost || 0;
      const resonanceLvl = state.researchLevels?.joy_resonance || 0;
      const townLvl = state.researchLevels?.town_festivity || 0;
      const isMajorCity = s.tier === 'city' || s.tier === 'metropolis';
      const fullCoverageBonus =
        isMajorCity && activeDistricts === s.districts.length && s.districts.length > 0
          ? 1.25 + coverageLvl * 1.0
          : 1.0;
      const townBonus = s.tier === 'town' ? 1.0 + townLvl * 0.1 : 1.0;
      const globalResonanceMult = 1.0 + resonanceLvl * 0.25;

      for (const d of s.districts) {
        if (d.currentJoyRate > 0) {
          d.currentJoyRate *= fullCoverageBonus * townBonus * globalResonanceMult;
          totalRate += d.currentJoyRate;
          state.joy += d.currentJoyRate * dt;
        }
      }
    }
  }

  state.totalJoyRate = totalRate;
}
