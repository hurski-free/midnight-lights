import citiesEn from '../data/locales/cities.en.json';
import citiesRu from '../data/locales/cities.ru.json';
import { SUPPORTED_LANGUAGES } from './languages';
import type { CityLocaleBundle, LanguageOption, LocaleCode } from './types';

export * from './languages';
export * from './types';
export * from './uiTranslations';

const BUNDLES: Record<string, CityLocaleBundle> = {
  ru: citiesRu as CityLocaleBundle,
  en: citiesEn as CityLocaleBundle
};

const navLang = navigator.language.toLowerCase().slice(0, 2);
let currentLocale: LocaleCode = SUPPORTED_LANGUAGES.some((l) => l.code === navLang) ? navLang : 'en';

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
}

export function registerDevCityLocale(
  settlementId: string,
  names: Record<LocaleCode, string>,
  districts: Record<string, Record<LocaleCode, string>>
): void {
  if (!BUNDLES.en) BUNDLES.en = { settlements: {}, districts: {} };
  if (!BUNDLES.ru) BUNDLES.ru = { settlements: {}, districts: {} };
  BUNDLES.en.settlements[settlementId] = names.en;
  BUNDLES.ru.settlements[settlementId] = names.ru;
  for (const [dId, dNames] of Object.entries(districts)) {
    BUNDLES.en.districts[dId] = dNames.en;
    BUNDLES.ru.districts[dId] = dNames.ru;
  }
}

export function tCityName(settlementId: string, fallback?: string): string {
  if (settlementId === '__lang__') return currentLocale;
  const bundle = BUNDLES[currentLocale] || BUNDLES.en;
  return bundle?.settlements[settlementId] || fallback || settlementId;
}

export function tDistrictName(districtId: string, fallback?: string): string {
  const bundle = BUNDLES[currentLocale] || BUNDLES.en;
  return bundle?.districts[districtId] || fallback || districtId;
}
