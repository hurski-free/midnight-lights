import { type ShellId } from './fireworks';

export type LatitudeZone = 'north' | 'temperate' | 'south';
export type WeatherHazard = 'clear' | 'cloudy' | 'blizzard' | 'thunderstorm';
export type CityLayoutType = 'village' | 'northern_fortress' | 'coastal_promenade' | 'radial_metropolis';

export interface WaterRect {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface RoadPolyline {
  halfW: number;
  closed?: boolean;
  points: { x: number; z: number }[];
}

export interface DistrictArchitecture {
  cityId?: string;
  seed: number;
  layout: CityLayoutType;
  tier?: 'town' | 'city' | 'metropolis';
  population?: number;
  launchPos: { x: number; y: number; z: number };
  allLaunchPositions?: { x: number; y: number; z: number }[];
  maxHeight: number;
  density: number;
}

export interface District {
  id: string;
  name: string;
  population: number;
  varietyRequired: number;
  optimalIntervalSec: number;
  architecture: DistrictArchitecture;
  autoMortars: number;
  autoTimer: number;
  lastLaunchTime: number;
  recentIntervals: number[];
  usedShells: ShellId[];
  varietyDebuff: number;
  currentJoyRate: number;
}

export interface Settlement {
  id: string;
  name: string;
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

export interface WorldState {
  joy: number;
  totalJoyRate: number;
  solarTimeHours: number; // 0..24 на нулевом меридиане (аркадная скорость)
  totalMortars: number;
  unlockedShells: ShellId[];
  selectedShell: ShellId;
  settlements: Settlement[];
  selectedSettlementId: string | null;
  selectedDistrictId: string | null;
  activeView: 'map' | 'scene3d';
  clouds: CloudCell[];
}
