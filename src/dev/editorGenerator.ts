import { getUtcOffsetFromX, type DistrictSeed, type SettlementSeed } from '../data/planetMap';
import { registerDevCityLocale, type LocaleCode } from '../i18n';
import type { CityLayoutType, LatitudeZone } from '../types/world';
import { DEV_CITY_POOL, DEV_DISTRICT_POOL } from './cityDictionary';

export type LocaleStore = Record<
  string,
  { city: Record<LocaleCode, string>; districts: Record<string, Record<LocaleCode, string>> }
>;

export function getMaxDistrictsForTier(tier: 'town' | 'city' | 'metropolis'): number {
  if (tier === 'town') return 1;
  if (tier === 'city') return 3;
  return 7;
}

export function getLayoutForTier(tier: 'town' | 'city' | 'metropolis'): CityLayoutType {
  if (tier === 'town') return 'village';
  if (tier === 'metropolis') return 'radial_metropolis';
  return 'coastal_promenade';
}

export function generateDistrictsForTier(
  cityId: string,
  tier: 'town' | 'city' | 'metropolis',
  baseSeed: number
): DistrictSeed[] {
  const layout = getLayoutForTier(tier);
  const count =
    tier === 'town'
      ? 1
      : tier === 'city'
        ? 1 + Math.floor(Math.random() * 3)
        : 3 + Math.floor(Math.random() * 5);

  const result: DistrictSeed[] = new Array();
  for (let i = 0; i < count; i++) {
    const dId = `${cityId}_d${i + 1}`;
    const dEntry = DEV_DISTRICT_POOL[(baseSeed + i * 3) % DEV_DISTRICT_POOL.length];
    const angle = (i / Math.max(1, count)) * Math.PI * 2;
    const spread = tier === 'metropolis' ? 68 : tier === 'city' && count > 1 ? 38 : 0;
    const lx = i === 0 && count === 1 ? 0 : Math.round(Math.cos(angle) * spread);
    const lz = i === 0 && count === 1 ? 0 : Math.round(Math.sin(angle) * spread);

    const population =
      tier === 'town'
        ? 1500 + Math.floor(Math.random() * 3000)
        : tier === 'city'
          ? 45000 + Math.floor(Math.random() * 95000)
          : 350000 + Math.floor(Math.random() * 600000);

    const varietyRequired =
      tier === 'town' ? 1 : tier === 'city' ? 2 + ((baseSeed + i) % 2) : i === 0 ? 4 : 3;

    const optimalIntervalSec = Number(
      (tier === 'town'
        ? 2.8 + Math.random() * 0.5
        : tier === 'city'
          ? 2.2 + Math.random() * 0.6
          : 1.8 + Math.random() * 1.2
      ).toFixed(1)
    );

    result.push({
      id: dId,
      name: `${dEntry.en}${i >= DEV_DISTRICT_POOL.length ? ` ${i + 1}` : ''}`,
      population,
      varietyRequired,
      optimalIntervalSec,
      seed: baseSeed + i * 13,
      layout,
      launchPos: { x: lx, y: tier === 'town' ? 0.8 : tier === 'city' ? 1.1 : 1.5, z: lz },
      maxHeight: tier === 'town' ? 8 + ((baseSeed + i) % 4) : tier === 'city' ? 15 + ((baseSeed + i) % 6) : 28 + ((baseSeed + i) % 8),
      density: tier === 'town' ? 0.65 : tier === 'city' ? 0.85 : 1.25
    });
  }
  return result;
}

export function buildRandomSettlement(
  xNorm: number,
  yNorm: number,
  keepLatitude: LatitudeZone,
  nextIndex: number,
  editingId: string | null,
  localeMap: LocaleStore,
  isInitial = false,
  forcedTier?: 'town' | 'city' | 'metropolis'
): SettlementSeed {
  const id = editingId || `c${String(nextIndex).padStart(2, '0')}`;
  const pickedCity = DEV_CITY_POOL[Math.floor(Math.random() * DEV_CITY_POOL.length)];
  const roll = Math.random();
  const tier: 'town' | 'city' | 'metropolis' = forcedTier
    ? forcedTier
    : isInitial
      ? 'city'
      : roll < 0.42 ? 'town' : roll < 0.85 ? 'city' : 'metropolis';

  const baseSeed = Math.floor(10 + Math.random() * 900);
  const districts = generateDistrictsForTier(id, tier, baseSeed);
  const distLocs: Record<string, Record<LocaleCode, string>> = {};
  for (const d of districts) {
    distLocs[d.id] = { en: d.name, ru: d.name };
  }

  localeMap[id] = { city: { en: pickedCity.en, ru: pickedCity.en }, districts: distLocs };
  registerDevCityLocale(id, localeMap[id].city, distLocs);

  return { id, name: pickedCity.en, xNorm, yNorm, latitude: keepLatitude, tier, districts };
}

export function formatUtcBadge(xNorm: number): string {
  const utc = getUtcOffsetFromX(xNorm);
  return utc === 0 ? 'UTC' : utc > 0 ? `UTC+${utc}` : `UTC${utc}`;
}
