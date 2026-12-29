import { type RocketTrailId, type ShellId } from './fireworks';

export type LatitudeZone = 'north' | 'temperate' | 'south';
export type WeatherHazard = 'clear' | 'cloudy' | 'blizzard' | 'thunderstorm';
export type CityLayoutType = 'village' | 'northern_fortress' | 'coastal_promenade' | 'radial_metropolis';

export interface SavedRoad {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfW: number;
}

export interface SavedPlaza {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  shape: 'rect' | 'circle';
}

export interface SavedBuilding {
  seed: number;
  cx: number;
  cz: number;
  wx: number;
  wz: number;
  h: number;
  yaw: number;
}

export interface CityStructureData {
  waterMinZ?: number;
  roads: SavedRoad[];
  plazas: SavedPlaza[];
  buildings: SavedBuilding[];
  launchPads: { x: number; y: number; z: number }[];
}

export interface DistrictArchitecture {
  cityId?: string;
  seed: number;
  layout: CityLayoutType;
  tier?: 'town' | 'city' | 'metropolis';
  population?: number;
  launchPos: { x: number; y: number; z: number };
  allLaunchPositions?: { x: number; y: number; z: number }[];
  structure?: CityStructureData;
  maxHeight: number;
  density: number;
}

export interface District {
  id: string;
  population: number;
  varietyRequired: number;
  optimalIntervalSec: number;
  architecture: DistrictArchitecture;
  autoMortars: number;
  autoMortarShells: ShellId[];
  autoTimer: number;
  autoCursor: number;
  manualHype: number;
  afterglowPeakRate: number;
  afterglowHoursLeft: number;
  lastLaunchTime: number;
  recentIntervals: number[];
  usedShells: ShellId[];
  currentJoyRate: number;
}

export interface Settlement {
  id: string;
  xNorm: number; // 0..1 (долгота / часовой пояс)
  yNorm: number; // 0..1 (широта: 0 — север, 1 — юг)
  latitude: LatitudeZone;
  tier: 'town' | 'city' | 'metropolis';
  districts: District[];
  weather: WeatherHazard;
  cloudDensity: number;
}

export interface CloudCell {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  density: number;
  maxDensity: number;
  growing: boolean;
  isSevere: boolean;
}

export type ResearchId = 'joy_resonance' | 'full_coverage_boost' | 'emotion_afterglow' | 'town_festivity';

export interface WorldState {
  joy: number;
  totalJoyRate: number;
  solarTimeHours: number; // 0..24 на нулевом меридиане (аркадная скорость)
  timeFrozen: boolean;
  totalMortars: number;
  lastManualLaunchTime: number;
  autoMortarDurationMinutes: number;
  quickFuseLevel: number;
  researchLevels: Record<ResearchId, number>;
  unlockedTrails: RocketTrailId[];
  unlockedShells: ShellId[];
  selectedShell: ShellId;
  settlements: Settlement[];
  selectedSettlementId: string | null;
  selectedDistrictId: string | null;
  hoveredSettlementId?: string | null;
  activeView: 'map' | 'scene3d';
  clouds: CloudCell[];
}
