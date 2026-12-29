import type { SettlementSeed } from '../data/planetMap';
import { SHELL_CATALOG, type ShellId } from '../types/fireworks';
import type { District, Settlement, WorldState } from '../types/world';
import { getLightMultiplier, getLocalHour, isWeatherLocked } from './WorldSim';

export function createInitialWorld(seeds: SettlementSeed[]): WorldState {
  const settlements: Settlement[] = seeds.map((s) => {
    const sharedPositions = s.districts.map((item) => ({ ...item.launchPos }));
    const totalPop = s.districts.reduce((acc, item) => acc + item.population, 0);
    return {
      id: s.id,
      name: s.name,
      xNorm: s.xNorm,
      yNorm: s.yNorm,
      latitude: s.latitude,
      tier: s.tier,
      weather: 'clear',
      cloudDensity: 0,
      districts: s.districts.map((d, idx): District => ({
        id: d.id,
        name: d.name,
        population: d.population,
        varietyRequired: d.varietyRequired,
        optimalIntervalSec: d.optimalIntervalSec,
        architecture: {
          cityId: s.id,
          seed: d.seed,
          layout: d.layout,
          tier: s.tier,
          population: totalPop,
          launchPos: sharedPositions[idx],
          allLaunchPositions: sharedPositions,
          maxHeight: d.maxHeight,
          density: d.density
        },
      autoMortars: 0,
      autoTimer: 0,
      lastLaunchTime: -999,
      recentIntervals: new Array(),
      usedShells: new Array(),
        varietyDebuff: 0,
        currentJoyRate: 0
      }))
    };
  });

  return {
    joy: 0,
    totalJoyRate: 0,
    solarTimeHours: 14.0,
    totalMortars: 1,
    unlockedShells: new Array('spherical_burst'),
    selectedShell: 'spherical_burst',
    settlements,
    selectedSettlementId: settlements.at(0)?.id || null,
    selectedDistrictId: settlements.at(0)?.districts.at(0)?.id || null,
    activeView: 'map',
    clouds: new Array()
  };
}

export function getFreeMortars(state: WorldState): number {
  let assigned = 0;
  for (const s of state.settlements) {
    for (const d of s.districts) {
      assigned += d.autoMortars;
    }
  }
  return Math.max(0, state.totalMortars - 1 - assigned);
}

export function buyNewMortar(state: WorldState): boolean {
  const cost = Math.floor(150 * Math.pow(1.65, state.totalMortars - 1));
  if (state.joy < cost) return false;
  state.joy -= cost;
  state.totalMortars += 1;
  return true;
}

export function assignAutoMortar(state: WorldState, settlementId: string, districtId: string): boolean {
  if (state.totalMortars < 2 || getFreeMortars(state) <= 0) return false;
  const s = state.settlements.find((item) => item.id === settlementId);
  const d = s?.districts.find((item) => item.id === districtId);
  if (!d) return false;
  d.autoMortars += 1;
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

export const MANUAL_COOLDOWN_SEC = 1.6;

export function getManualCooldownLeft(
  state: WorldState,
  settlementId: string,
  districtId: string,
  nowSec: number
): number {
  const s = state.settlements.find((item) => item.id === settlementId);
  const d = s?.districts.find((item) => item.id === districtId);
  if (!d) return 0;
  return Math.max(0, MANUAL_COOLDOWN_SEC - (nowSec - d.lastLaunchTime));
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
  if (nowSec - d.lastLaunchTime < MANUAL_COOLDOWN_SEC) return false;

  const dt = nowSec - d.lastLaunchTime;
  d.lastLaunchTime = nowSec;
  if (dt > 0.2 && dt < 20) {
    d.recentIntervals.push(dt);
    if (d.recentIntervals.length > 5) d.recentIntervals.shift();
  }

  d.usedShells.push(shellId);
  if (d.usedShells.length > 6) d.usedShells.shift();

  const uniqueCount = new Set(d.usedShells).size;
  const varietyRatio = Math.min(1.25, uniqueCount / Math.max(1, d.varietyRequired));
  const lightMult = getLightMultiplier(getLocalHour(state, s.xNorm));
  const popScale = Math.pow(d.population / 2000, 0.35);
  const instantJoy = (10 + popScale * 12) * lightMult * varietyRatio;
  state.joy += instantJoy;
  return true;
}

export function stepEconomy(
  state: WorldState,
  dt: number,
  _elapsed: number,
  onSelectedDistrictAutoFire?: () => void
): void {
  let totalRate = 0;

  for (const s of state.settlements) {
    const locked = isWeatherLocked(s);
    const lightMult = getLightMultiplier(getLocalHour(state, s.xNorm));

    let activeDistricts = 0;
    for (const d of s.districts) {
      if (locked || d.autoMortars <= 0) {
        d.currentJoyRate = 0;
        continue;
      }

      activeDistricts += 1;
      const uniqueCount = new Set(d.usedShells).size;
      const varietyRatio = uniqueCount === 0 ? 0.5 : uniqueCount / Math.max(1, d.varietyRequired);
      const varietyBonus = Math.min(1.3, 0.75 + varietyRatio * 0.45);
      const popScale = Math.pow(d.population / 2000, 0.35);
      const rate = d.autoMortars * (4.0 + popScale * 5.5) * lightMult * varietyBonus;

      d.currentJoyRate = rate;
      d.autoTimer += dt * d.autoMortars;
      if (d.autoTimer >= d.optimalIntervalSec) {
        d.autoTimer = 0;
        if (s.id === state.selectedSettlementId && d.id === state.selectedDistrictId && onSelectedDistrictAutoFire) {
          onSelectedDistrictAutoFire();
        }
      }
    }

    const fullCoverageBonus =
      activeDistricts === s.districts.length && s.districts.length > 0 ? 1.25 : 1.0;

    for (const d of s.districts) {
      if (d.currentJoyRate > 0) {
        d.currentJoyRate *= fullCoverageBonus;
        totalRate += d.currentJoyRate;
        state.joy += d.currentJoyRate * dt;
      }
    }
  }

  state.totalJoyRate = totalRate;
}
