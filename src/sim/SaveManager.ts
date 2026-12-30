import {
  ROCKET_TRAIL_CATALOG,
  SHELL_CATALOG,
  type RocketTrailId,
  type ShellId
} from '../types/fireworks';
import type { ResearchId, WorldState } from '../types/world';
import {
  BASE_AUTO_MORTAR_DURATION_MIN,
  MAX_AUTO_MORTAR_DURATION_MIN,
  MAX_DISTRICT_AUTO_MORTARS,
  MAX_QUICK_FUSE_LEVEL
} from './FireworkEconomy';

const SAVE_STORAGE_KEY = 'midnight-lights.save.v1';
let isResettingProgress = false;

interface SavedDistrictData {
  autoMortars: number;
  autoMortarShells: ShellId[];
  usedShells: ShellId[];
  afterglowPeakRate?: number;
  afterglowHoursLeft?: number;
}

interface SavedWorldPayload {
  version: 1;
  savedAt: number;
  joy: number;
  solarTimeHours: number;
  timeFrozen: boolean;
  totalMortars: number;
  autoMortarDurationMinutes: number;
  quickFuseLevel: number;
  researchLevels: Record<ResearchId, number>;
  unlockedTrails: RocketTrailId[];
  unlockedShells: ShellId[];
  selectedShell: ShellId;
  selectedSettlementId: string | null;
  selectedDistrictId: string | null;
  districts: Record<string, SavedDistrictData>;
}

const VALID_SHELLS = new Set<string>(SHELL_CATALOG.map((s) => s.id));
const VALID_TRAILS = new Set<string>(ROCKET_TRAIL_CATALOG.map((t) => t.id));

function filterValidShells(list: unknown): ShellId[] {
  if (!Array.isArray(list)) return [];
  return list.filter((id): id is ShellId => typeof id === 'string' && VALID_SHELLS.has(id));
}

function filterValidTrails(list: unknown): RocketTrailId[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((id) => (id === 'dna_helix' ? 'double_spiral' : id))
    .filter((id): id is RocketTrailId => typeof id === 'string' && VALID_TRAILS.has(id));
}

export function saveWorldProgress(state: WorldState): void {
  if (isResettingProgress) return;
  if (!state.settlements || state.settlements.length === 0) return;
  try {
    const districts: Record<string, SavedDistrictData> = {};
    for (const s of state.settlements) {
      for (const d of s.districts) {
        if (
          d.autoMortars > 0 ||
          d.usedShells.length > 0 ||
          d.afterglowHoursLeft > 0
        ) {
          districts[d.id] = {
            autoMortars: d.autoMortars,
            autoMortarShells: [...d.autoMortarShells],
            usedShells: [...d.usedShells],
            afterglowPeakRate: d.afterglowPeakRate,
            afterglowHoursLeft: d.afterglowHoursLeft
          };
        }
      }
    }

    const payload: SavedWorldPayload = {
      version: 1,
      savedAt: Date.now(),
      joy: state.joy,
      solarTimeHours: state.solarTimeHours,
      timeFrozen: state.timeFrozen,
      totalMortars: state.totalMortars,
      autoMortarDurationMinutes: state.autoMortarDurationMinutes,
      quickFuseLevel: state.quickFuseLevel,
      researchLevels: { ...state.researchLevels },
      unlockedTrails: [...state.unlockedTrails],
      unlockedShells: [...state.unlockedShells],
      selectedShell: state.selectedShell,
      selectedSettlementId: state.selectedSettlementId,
      selectedDistrictId: state.selectedDistrictId,
      districts
    };

    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Игнорируем переполнение или недоступность localStorage
  }
}

export function applySavedProgress(state: WorldState): boolean {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw) as Partial<SavedWorldPayload>;
    if (!data || data.version !== 1) return false;

    if (typeof data.joy === 'number' && Number.isFinite(data.joy) && data.joy >= 0) {
      state.joy = data.joy;
    }
    if (typeof data.solarTimeHours === 'number' && Number.isFinite(data.solarTimeHours)) {
      state.solarTimeHours = ((data.solarTimeHours % 24) + 24) % 24;
    }
    state.timeFrozen = false;
    if (typeof data.totalMortars === 'number' && data.totalMortars >= 1) {
      state.totalMortars = Math.floor(data.totalMortars);
    }
    if (typeof data.autoMortarDurationMinutes === 'number') {
      state.autoMortarDurationMinutes = Math.max(
        BASE_AUTO_MORTAR_DURATION_MIN,
        Math.min(MAX_AUTO_MORTAR_DURATION_MIN, Math.floor(data.autoMortarDurationMinutes))
      );
    }
    if (typeof data.quickFuseLevel === 'number') {
      state.quickFuseLevel = Math.max(0, Math.min(MAX_QUICK_FUSE_LEVEL, Math.floor(data.quickFuseLevel)));
    }
    if (data.researchLevels && typeof data.researchLevels === 'object') {
      state.researchLevels.joy_resonance = Math.max(0, Math.min(10, Math.floor(data.researchLevels.joy_resonance || 0)));
      state.researchLevels.full_coverage_boost = Math.max(0, Math.min(5, Math.floor(data.researchLevels.full_coverage_boost || 0)));
      state.researchLevels.town_festivity = Math.max(0, Math.min(20, Math.floor(data.researchLevels.town_festivity || 0)));
      state.researchLevels.emotion_afterglow = Math.max(0, Math.min(5, Math.floor(data.researchLevels.emotion_afterglow || 0)));
    }

    const shells = filterValidShells(data.unlockedShells);
    if (shells.length > 0) {
      state.unlockedShells = Array.from(new Set<ShellId>(['spherical_burst', ...shells]));
    }
    state.unlockedTrails = Array.from(new Set<RocketTrailId>(filterValidTrails(data.unlockedTrails)));

    if (typeof data.selectedShell === 'string' && state.unlockedShells.includes(data.selectedShell as ShellId)) {
      state.selectedShell = data.selectedShell as ShellId;
    }

    if (data.districts && typeof data.districts === 'object') {
      for (const s of state.settlements) {
        for (const d of s.districts) {
          const savedDist = data.districts[d.id];
          if (!savedDist) continue;
          const clampedAuto = Math.max(0, Math.min(MAX_DISTRICT_AUTO_MORTARS, Math.floor(savedDist.autoMortars || 0)));
          const validAutoShells = filterValidShells(savedDist.autoMortarShells).slice(0, clampedAuto);
          while (validAutoShells.length < clampedAuto) {
            validAutoShells.push('spherical_burst');
          }
          d.autoMortars = clampedAuto;
          d.autoMortarShells = validAutoShells;
          d.usedShells = filterValidShells(savedDist.usedShells).slice(-6);
          d.afterglowPeakRate = Math.max(0, Number(savedDist.afterglowPeakRate) || 0);
          d.afterglowHoursLeft = Math.max(0, Number(savedDist.afterglowHoursLeft) || 0);
        }
      }
    }

    if (data.selectedSettlementId && state.settlements.some((s) => s.id === data.selectedSettlementId)) {
      state.selectedSettlementId = data.selectedSettlementId;
      const selCity = state.settlements.find((s) => s.id === data.selectedSettlementId);
      if (data.selectedDistrictId && selCity?.districts.some((d) => d.id === data.selectedDistrictId)) {
        state.selectedDistrictId = data.selectedDistrictId;
      } else {
        state.selectedDistrictId = selCity?.districts.at(0)?.id || null;
      }
    }

    return true;
  } catch {
    return false;
  }
}

export function resetWorldProgress(): void {
  isResettingProgress = true;
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Игнорируем недоступность localStorage
  }
  window.location.reload();
}
