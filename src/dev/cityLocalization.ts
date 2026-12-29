import type { LocaleCode } from '../i18n';

export type LocalizedToponym = Record<LocaleCode, string>;

export interface PrefixEntry {
  key: string;
  labels: LocalizedToponym;
}

export const CITY_PREFIXES: PrefixEntry[] = [
  {
    key: 'old',
    labels: {
      en: 'Old', ru: 'Старый', be: 'Стары', uk: 'Старий', bg: 'Стар', kk: 'Ескі', pl: 'Stary', cs: 'Starý',
      de: 'Alt-', nl: 'Oud-', da: 'Gammel', no: 'Gamle', sv: 'Gamla', fi: 'Vanha',
      fr: 'Vieux-', es: 'Viejo', pt: 'Velho', it: 'Vecchio', ro: 'Vechi', hu: 'Ó-',
      tr: 'Eski', el: 'Παλαιό', ar: 'القديمة', he: 'העתיקה', hi: 'पुराना',
      ja: 'オールド・', ko: '올드 ', zh: '老', th: 'โอลด์', vi: 'Cũ', id: 'Lama'
    }
  },
  {
    key: 'new',
    labels: {
      en: 'New', ru: 'Новый', be: 'Новы', uk: 'Новий', bg: 'Нов', kk: 'Жаңа', pl: 'Nowy', cs: 'Nový',
      de: 'Neu-', nl: 'Nieuw-', da: 'Ny', no: 'Nye', sv: 'Nya', fi: 'Uusi',
      fr: 'Nouveau-', es: 'Nuevo', pt: 'Novo', it: 'Nuovo', ro: 'Nou', hu: 'Új-',
      tr: 'Yeni', el: 'Νέο', ar: 'الجديدة', he: 'החדשה', hi: 'नया',
      ja: 'ニュー・', ko: '뉴 ', zh: '新', th: 'นิว', vi: 'Mới', id: 'Baru'
    }
  },
  {
    key: 'small',
    labels: {
      en: 'Small', ru: 'Малый', be: 'Малы', uk: 'Малий', bg: 'Малък', kk: 'Кіші', pl: 'Mały', cs: 'Malý',
      de: 'Klein-', nl: 'Klein-', da: 'Lille', no: 'Lille', sv: 'Lilla', fi: 'Pikku-',
      fr: 'Petit-', es: 'Pequeño', pt: 'Pequeno', it: 'Piccolo', ro: 'Mic', hu: 'Kis-',
      tr: 'Küçük', el: 'Μικρό', ar: 'الصغيرة', he: 'הקטנה', hi: 'छोटा',
      ja: 'スモール・', ko: '스몰 ', zh: '小', th: 'สมอลล์', vi: 'Nhỏ', id: 'Kecil'
    }
  },
  {
    key: 'port',
    labels: {
      en: 'Port', ru: 'Порт-', be: 'Порт-', uk: 'Порт-', bg: 'Порт', kk: 'Порт-', pl: 'Port', cs: 'Přístav',
      de: 'Hafen-', nl: 'Haven-', da: 'Havne-', no: 'Havne-', sv: 'Hamn-', fi: 'Satama-',
      fr: 'Port-', es: 'Puerto', pt: 'Porto', it: 'Porto', ro: 'Port', hu: 'Kikötő-',
      tr: 'Liman', el: 'Λιμάνι', ar: 'ميناء', he: 'נמל', hi: 'बंदरगाह',
      ja: 'ポート・', ko: '포트 ', zh: '港', th: 'พอร์ต', vi: 'Cảng', id: 'Pelabuhan'
    }
  },
  {
    key: 'north',
    labels: {
      en: 'North', ru: 'Северный', be: 'Паўночны', uk: 'Північний', bg: 'Северен', kk: 'Солтүстік', pl: 'Północny', cs: 'Severní',
      de: 'Nord-', nl: 'Noord-', da: 'Nord-', no: 'Nord-', sv: 'Norr-', fi: 'Pohjois-',
      fr: 'Nord-', es: 'Norte', pt: 'Norte', it: 'Nord', ro: 'Nord', hu: 'Észak-',
      tr: 'Kuzey', el: 'Βόρειο', ar: 'الشمالية', he: 'צפון', hi: 'उत्तरी',
      ja: 'ノース・', ko: '노스 ', zh: '北', th: 'นอร์ท', vi: 'Bắc', id: 'Utara'
    }
  },
  {
    key: 'south',
    labels: {
      en: 'South', ru: 'Южный', be: 'Паўднёвы', uk: 'Південний', bg: 'Южен', kk: 'Оңтүстік', pl: 'Południowy', cs: 'Jižní',
      de: 'Süd-', nl: 'Zuid-', da: 'Syd-', no: 'Sør-', sv: 'Söder-', fi: 'Etelä-',
      fr: 'Sud-', es: 'Sur', pt: 'Sul', it: 'Sud', ro: 'Sud', hu: 'Dél-',
      tr: 'Güney', el: 'Νότιο', ar: 'الجنوبية', he: 'דרום', hi: 'दक्षिणी',
      ja: 'サウス・', ko: '사우스 ', zh: '南', th: 'เซาท์', vi: 'Nam', id: 'Selatan'
    }
  }
];

const SUFFIX_ORDER_LANGS = new Set(['es', 'pt', 'it', 'ro', 'ar', 'he', 'vi', 'id']);

export function formatPrefixedCity(
  lang: LocaleCode,
  cityToponym: LocalizedToponym,
  prefix: PrefixEntry | null
): string {
  const base = cityToponym[lang] || Object.values(cityToponym)[0] || '';
  if (!prefix) return base;
  const pLabel = prefix.labels[lang] || Object.values(prefix.labels)[0] || '';
  if (pLabel.endsWith('-') || pLabel.endsWith('・')) return `${pLabel}${base}`;
  if (lang === 'zh') return `${pLabel}${base}`;
  if (SUFFIX_ORDER_LANGS.has(lang)) return `${base} ${pLabel}`;
  return `${pLabel} ${base}`;
}

export const DISTRICT_TRANSLATIONS: Record<string, Record<string, string>> = {
  'Central Plaza': {
    en: 'Central Plaza', ru: 'Центральная площадь', be: 'Цэнтральная плошча', uk: 'Центральна площа',
    bg: 'Централен площад', kk: 'Орталық алаң', pl: 'Plac Centralny', cs: 'Centrální náměstí',
    de: 'Zentralplatz', nl: 'Centraal Plein', da: 'Centralpladsen', no: 'Sentralplassen', sv: 'Centraltorget',
    fi: 'Keskusaukio', fr: 'Place Centrale', es: 'Plaza Central', pt: 'Praça Central', it: 'Piazza Centrale',
    ro: 'Piața Centrală', hu: 'Központi tér', tr: 'Merkez Meydanı', el: 'Κεντρική Πλατεία',
    ar: 'الساحة المركزية', he: 'הכיכר המרכזית', hi: 'केंद्रीय चौक', ja: 'セントラル・プラザ',
    ko: '센트럴 플라자', zh: '中心广场', th: 'เซ็นทรัลพลาซา', vi: 'Quảng trường Trung tâm', id: 'Alun-alun Pusat'
  },
  'Old Quarter': {
    en: 'Old Quarter', ru: 'Старый квартал', be: 'Стары квартал', uk: 'Старий квартал',
    bg: 'Старият квартал', kk: 'Ескі орам', pl: 'Stara Dzielnica', cs: 'Stará čtvrť',
    de: 'Altstadt', nl: 'Oude Wijk', da: 'Gamle Kvarter', no: 'Gamlebyen', sv: 'Gamla Kvarteret',
    fi: 'Vanha kortteli', fr: 'Vieux Quartier', es: 'Barrio Antiguo', pt: 'Bairro Antigo', it: 'Quartiere Vecchio',
    ro: 'Cartierul Vechi', hu: 'Óvárosi negyed', tr: 'Eski Mahalle', el: 'Παλιά Συνοικία',
    ar: 'الحي القديم', he: 'הרובע העתיק', hi: 'पुराना क्वार्टर', ja: 'オールド・クォーター',
    ko: '올드 쿼터', zh: '老城区', th: 'ย่านเมืองเก่า', vi: 'Khu Phố Cổ', id: 'Kawasan Tua'
  },
  'Harborfront': {
    en: 'Harborfront', ru: 'Набережная гавани', be: 'Набярэжная гавані', uk: 'Набережна гавані',
    bg: 'Крайбрежна алея', kk: 'Айлақ жағалауы', pl: 'Nabrzeże Portowe', cs: 'Přístavní nábřeží',
    de: 'Hafenpromenade', nl: 'Havenfront', da: 'Havnefronten', no: 'Havnepromenaden', sv: 'Hamnpromenaden',
    fi: 'Satamaranta', fr: 'Front de Port', es: 'Frente del Puerto', pt: 'Orla do Porto', it: 'Lungoporto',
    ro: 'Faleza Portului', hu: 'Kikötőpart', tr: 'Liman Kıyısı', el: 'Προκυμαία Λιμανιού',
    ar: 'واجهة الميناء', he: 'חזית הנמל', hi: 'बंदरगाह तट', ja: 'ハーバーフロント',
    ko: '하버프론트', zh: '海滨港区', th: 'ริมอ่าว', vi: 'Bờ Cảng', id: 'Tepi Pelabuhan'
  },
  'Highland Park': {
    en: 'Highland Park', ru: 'Нагорный парк', be: 'Нагорны парк', uk: 'Нагірний парк',
    bg: 'Планински парк', kk: 'Таулы саябақ', pl: 'Park Wyżynny', cs: 'Horský park',
    de: 'Hochlandpark', nl: 'Hooglandpark', da: 'Højlandsparken', no: 'Høylandsparken', sv: 'Höglandsparken',
    fi: 'Ylämaan puisto', fr: 'Parc des Hautes-Terres', es: 'Parque Alto', pt: 'Parque Alto', it: 'Parco Alto',
    ro: 'Parcul Înalt', hu: 'Felföldi park', tr: 'Yayla Parkı', el: 'Ορεινό Πάρκο',
    ar: 'حديقة المرتفعات', he: 'פארק הרמה', hi: 'हाइलैंड पार्क', ja: 'ハイランド・パーク',
    ko: '하이랜드 파크', zh: '高地公园', th: 'ไฮแลนด์พาร์ค', vi: 'Công viên Cao nguyên', id: 'Taman Dataran Tinggi'
  },
  'Midtown Core': {
    en: 'Midtown Core', ru: 'Деловой центр', be: 'Дзелавы цэнтр', uk: 'Діловий центр',
    bg: 'Делови център', kk: 'Іскерлік орталық', pl: 'Śródmieście', cs: 'Střed města',
    de: 'Stadtmitte', nl: 'Midtown-kern', da: 'Midtbyen', no: 'Midtbyen', sv: 'Innerstaden',
    fi: 'Ydinkeskusta', fr: 'Centre-Ville', es: 'Centro Urbano', pt: 'Centro Urbano', it: 'Centro Direzionale',
    ro: 'Centrul Vechi', hu: 'Belváros', tr: 'Şehir Merkezi', el: 'Κέντρο Πόλης',
    ar: 'وسط المدينة', he: 'מרכז העיר', hi: 'मिडटाउन कोर', ja: 'ミッドタウン・コア',
    ko: '미드타운 코어', zh: '中城核心区', th: 'มิดทาวน์คอร์', vi: 'Trung tâm Đô thị', id: 'Inti Kota'
  },
  'South Boulevard': {
    en: 'South Boulevard', ru: 'Южный бульвар', be: 'Паўднёвы бульвар', uk: 'Південний бульвар',
    bg: 'Южен булевард', kk: 'Оңтүстік бульвар', pl: 'Bulwar Południowy', cs: 'Jižní bulvár',
    de: 'Südboulevard', nl: 'Zuidboulevard', da: 'Sydboulevarden', no: 'Sørbulevarden', sv: 'Södra Bulevarden',
    fi: 'Eteläbulevardi', fr: 'Boulevard Sud', es: 'Bulevar Sur', pt: 'Boulevard Sul', it: 'Viale Sud',
    ro: 'Bulevardul de Sud', hu: 'Déli sugárút', tr: 'Güney Bulvarı', el: 'Νότια Λεωφόρος',
    ar: 'الجادة الجنوبية', he: 'השדרה הדרומית', hi: 'दक्षिणी बुलेवार्ड', ja: 'サウス・ブールバード',
    ko: '사우스 불러바드', zh: '南林荫大道', th: 'เซาท์บูเลอวาร์ด', vi: 'Đại lộ Nam', id: 'Bulevar Selatan'
  },
  'North Gate': {
    en: 'North Gate', ru: 'Северные ворота', be: 'Паўночная брама', uk: 'Північна брама',
    bg: 'Северна порта', kk: 'Солтүстік қақпа', pl: 'Brama Północna', cs: 'Severní brána',
    de: 'Nordtor', nl: 'Noordpoort', da: 'Nørreport', no: 'Nordporten', sv: 'Norra Porten',
    fi: 'Pohjoisportti', fr: 'Porte Nord', es: 'Puerta Norte', pt: 'Portão Norte', it: 'Porta Nord',
    ro: 'Poarta de Nord', hu: 'Északi kapu', tr: 'Kuzey Kapısı', el: 'Βόρεια Πύλη',
    ar: 'البوابة الشمالية', he: 'השער הצפוני', hi: 'उत्तरी द्वार', ja: 'ノース・ゲート',
    ko: '노스 게이트', zh: '北门区', th: 'นอร์ทเกต', vi: 'Cổng Bắc', id: 'Gerbang Utara'
  },
  'East Pier': {
    en: 'East Pier', ru: 'Восточный пирс', be: 'Усходні пірс', uk: 'Східний пірс',
    bg: 'Източен кей', kk: 'Шығыс пирс', pl: 'Wschodnie Molo', cs: 'Východní molo',
    de: 'Ostpier', nl: 'Oostpier', da: 'Østmolen', no: 'Østpiren', sv: 'Östra Piren',
    fi: 'Itälaituri', fr: 'Jetée Est', es: 'Muelle Este', pt: 'Píer Leste', it: 'Molo Est',
    ro: 'Cheiul de Est', hu: 'Keleti móló', tr: 'Doğu İskelesi', el: 'Ανατολική Προβλήτα',
    ar: 'الرصيف الشرقي', he: 'המזח המזרחי', hi: 'पूर्वी घाट', ja: 'イースト・ピア',
    ko: '이스트 피어', zh: '东码头', th: 'อีสต์เพียร์', vi: 'Bến Đông', id: 'Dermaga Timur'
  }
};
