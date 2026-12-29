import { SUPPORTED_LANGUAGES } from '../i18n';
import { CITY_PREFIXES, DISTRICT_TRANSLATIONS, formatPrefixedCity, type LocalizedToponym } from './cityLocalization';
import { buildAllLocalesForToponym } from './cityTranslit';

const RAW_CITY_NAMES: string[] = [
  'Oakhaven', 'Vesterholm', 'Kurokaze', 'Valmaris', 'Zelenobor', 'Solheim', 'Al-Manar', 'Montclair', 'Tarravel', 'Kolden',
  'Soraumi', 'Belorechye', 'Miraflores', 'Nordvik', 'Qasr-el-Noor', 'Branford', 'Lumivara', 'Solamar', 'Yasnograd', 'Harukaze',
  'Lindenburg', 'Ashford', 'Tromsnes', 'Villarosa', 'Svetlogor', 'Aozora', 'Brampton', 'Almeris', 'Zarechye', 'Frostvik',
  'Fjordhavn', 'Solvang', 'Dalheim', 'Birkelund', 'Granvik', 'Ekholm', 'Lindholm', 'Norrvik', 'Soderby', 'Vinterdal',
  'Kalliojärvi', 'Metsälinna', 'Rantakylä', 'Tähtelä', 'Valokallio', 'Ravnholm', 'Birkeby', 'Korsholm', 'Lyngby', 'Skovdal',
  'Sonnenberg', 'Waldstein', 'Silberbach', 'Tannenburg', 'Falkenhain', 'Meerveld', 'Zandvoort', 'Bloemendal', 'Rietveld', 'Klaarwater',
  'Veldhoven', 'Zilverbeek', 'Waterkant', 'Clairmont', 'Valombre', 'Bellecour', 'Rochelle', 'Aiguevive', 'Ribeiramar', 'Belmonte',
  'Solnascente', 'Alborada', 'Monteverde', 'Valserena', 'Costaflores', 'Bellavista', 'Monteluna', 'Castelverde', 'Valchiara', 'Soleado',
  'Bursztyn', 'Zlotopol', 'Bialowoda', 'Sosnowiec', 'Klonow', 'Javorina', 'Bystrice', 'Zlatohory', 'Virágvölgy', 'Aranypatak',
  'Izvorani', 'Codreni', 'Zornitsa', 'Bistrets', 'Svetlina', 'Thalassia', 'Heliopolis', 'Altinkoy', 'Denizli', 'Gunesli',
  'Hoshizora', 'Kazeoka', 'Tsukishima', 'Haebit', 'Cheongpung', 'Byulmaru', 'Qingfeng', 'Yunhai', 'Mingzhu', 'Xinghe'
];

export const DEV_CITY_POOL: LocalizedToponym[] = RAW_CITY_NAMES.map((name) => buildAllLocalesForToponym(name));

export const DEV_DISTRICT_POOL: LocalizedToponym[] = Object.keys(DISTRICT_TRANSLATIONS).map(
  (key) => DISTRICT_TRANSLATIONS[key]
);

export function buildRandomCityToponym(tier: 'town' | 'city' | 'metropolis'): LocalizedToponym {
  const base = DEV_CITY_POOL[Math.floor(Math.random() * DEV_CITY_POOL.length)];
  const usePrefix = Math.random() < 0.45;
  const pool =
    tier === 'town'
      ? CITY_PREFIXES.filter((p) => p.key === 'small' || p.key === 'old' || p.key === 'new')
      : CITY_PREFIXES.filter((p) => p.key !== 'small');
  const prefix = usePrefix ? pool[Math.floor(Math.random() * pool.length)] : null;

  const locales: LocalizedToponym = {};
  for (const lang of SUPPORTED_LANGUAGES) {
    locales[lang.code] = formatPrefixedCity(lang.code, base, prefix);
  }
  return locales;
}

export function buildDistrictToponym(index: number): LocalizedToponym {
  const base = DEV_DISTRICT_POOL[index % DEV_DISTRICT_POOL.length];
  const cycle = Math.floor(index / DEV_DISTRICT_POOL.length);
  const suffix = cycle > 0 ? ` ${cycle + 1}` : '';
  const locales: LocalizedToponym = {};
  for (const lang of SUPPORTED_LANGUAGES) {
    locales[lang.code] = `${base[lang.code] || Object.values(base)[0] || ''}${suffix}`;
  }
  return locales;
}
