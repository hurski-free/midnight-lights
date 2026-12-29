import { translateCityFallback, translateDistrictFallback } from './dynamicCityTranslator';
import { SUPPORTED_LANGUAGES } from './languages';
import type { CityLocaleBundle, LanguageOption, LocaleCode } from './types';

export * from './languages';
export * from './types';
export * from './uiTranslations';

const BUNDLES: Record<string, CityLocaleBundle> = {};
const LOADED_BUNDLES = new Set<string>();
const CITY_LOCALE_LOADERS = import.meta.glob('../data/locales/cities.*.json');

export async function ensureCityLocaleLoaded(locale: LocaleCode): Promise<void> {
  const targets = locale === 'en' ? ['en'] : [locale, 'en'];
  for (const code of targets) {
    if (LOADED_BUNDLES.has(code)) continue;
    LOADED_BUNDLES.add(code);
    const loader = CITY_LOCALE_LOADERS[`../data/locales/cities.${code}.json`];
    if (loader) {
      const mod = (await loader()) as { default?: CityLocaleBundle } & CityLocaleBundle;
      const data = mod.default ?? mod;
      if (!BUNDLES[code]) BUNDLES[code] = { settlements: {}, districts: {} };
      Object.assign(BUNDLES[code].settlements, data.settlements || {});
      Object.assign(BUNDLES[code].districts, data.districts || {});
    }
  }
}

const LOCALE_STORAGE_KEY = 'midnight-lights.locale';
const RTL_LOCALES = new Set(['ar', 'he']);

function applyDocumentDirection(locale: LocaleCode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dir = RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}

function readSavedLocale(): LocaleCode | null {
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved && SUPPORTED_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // Игнорируем недоступность localStorage
  }
  return null;
}

function resolveInitialLocale(): LocaleCode {
  const saved = readSavedLocale();
  if (saved) return saved;
  const navLang = navigator.language.toLowerCase().slice(0, 2);
  return SUPPORTED_LANGUAGES.some((l) => l.code === navLang) ? navLang : 'en';
}

let currentLocale: LocaleCode = resolveInitialLocale();
applyDocumentDirection(currentLocale);

export function getLocale(): LocaleCode {
  return currentLocale;
}

export function getCurrentLanguageOption(): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === currentLocale) ||
    SUPPORTED_LANGUAGES.find((l) => l.code === 'en') ||
    SUPPORTED_LANGUAGES[0]
  );
}

export function setLocale(locale: LocaleCode): void {
  currentLocale = locale;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Игнорируем недоступность localStorage
  }
  applyDocumentDirection(locale);
}

export function registerDevCityLocale(
  settlementId: string,
  names: Record<LocaleCode, string>,
  districts: Record<string, Record<LocaleCode, string>>
): void {
  for (const [lang, label] of Object.entries(names)) {
    if (!BUNDLES[lang]) BUNDLES[lang] = { settlements: {}, districts: {} };
    BUNDLES[lang].settlements[settlementId] = label;
  }
  for (const [dId, dNames] of Object.entries(districts)) {
    for (const [lang, label] of Object.entries(dNames)) {
      if (!BUNDLES[lang]) BUNDLES[lang] = { settlements: {}, districts: {} };
      BUNDLES[lang].districts[dId] = label;
    }
  }
}

export function tCityName(settlementId: string): string {
  if (settlementId === '__lang__') return currentLocale;
  const direct = BUNDLES[currentLocale]?.settlements[settlementId];
  if (direct) return direct;
  const enFallback = BUNDLES.en?.settlements[settlementId];
  if (enFallback) return translateCityFallback(enFallback, currentLocale);
  return settlementId;
}

export function tDistrictName(districtId: string): string {
  const direct = BUNDLES[currentLocale]?.districts[districtId];
  if (direct) return direct;
  const enFallback = BUNDLES.en?.districts[districtId];
  if (enFallback) return translateDistrictFallback(enFallback, currentLocale);
  return districtId;
}
