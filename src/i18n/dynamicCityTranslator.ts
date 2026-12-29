import { CITY_PREFIXES, DISTRICT_TRANSLATIONS, formatPrefixedCity } from '../dev/cityLocalization';
import { buildAllLocalesForToponym } from '../dev/cityTranslit';
import type { LocaleCode } from './types';

const CITY_FALLBACK_CACHE = new Map<string, string>();
const DISTRICT_FALLBACK_CACHE = new Map<string, string>();

export function translateDistrictFallback(rawName: string, targetLocale: LocaleCode): string {
  const cacheKey = `${targetLocale}:${rawName}`;
  const cached = DISTRICT_FALLBACK_CACHE.get(cacheKey);
  if (cached) return cached;

  const matchNum = rawName.match(/^(.*?)(\s+\d+)?$/);
  const basePart = (matchNum?.[1] || rawName).trim();
  const suffix = matchNum?.[2] || '';

  for (const entry of Object.values(DISTRICT_TRANSLATIONS)) {
    if (Object.values(entry).includes(basePart)) {
      const translated = `${entry[targetLocale] || entry.en || basePart}${suffix}`;
      DISTRICT_FALLBACK_CACHE.set(cacheKey, translated);
      return translated;
    }
  }

  const translit = `${buildAllLocalesForToponym(basePart)[targetLocale] || basePart}${suffix}`;
  DISTRICT_FALLBACK_CACHE.set(cacheKey, translit);
  return translit;
}

export function translateCityFallback(rawName: string, targetLocale: LocaleCode): string {
  const cacheKey = `${targetLocale}:${rawName}`;
  const cached = CITY_FALLBACK_CACHE.get(cacheKey);
  if (cached) return cached;

  let matchedPrefix = null;
  let coreName = rawName.trim();

  for (const pref of CITY_PREFIXES) {
    for (const label of Object.values(pref.labels)) {
      if (!label) continue;
      if (coreName.startsWith(label) && coreName.length > label.length) {
        const rest = coreName.slice(label.length).trim();
        if (rest) {
          matchedPrefix = pref;
          coreName = rest;
          break;
        }
      }
      if (coreName.endsWith(` ${label}`) && coreName.length > label.length + 1) {
        matchedPrefix = pref;
        coreName = coreName.slice(0, -(label.length + 1)).trim();
        break;
      }
    }
    if (matchedPrefix) break;
  }

  const baseLocales = buildAllLocalesForToponym(coreName);
  const result = formatPrefixedCity(targetLocale, baseLocales, matchedPrefix);
  CITY_FALLBACK_CACHE.set(cacheKey, result);
  return result;
}
