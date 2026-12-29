import { SUPPORTED_LANGUAGES, type LocaleCode } from '../i18n';

const CYR_MAP: Record<string, string> = {
  shch: 'щ', sch: 'щ', zh: 'ж', kh: 'х', ts: 'ц', ch: 'ч', sh: 'ш',
  yu: 'ю', ya: 'я', yo: 'ё', ey: 'ей', ay: 'ай', oy: 'ой',
  a: 'а', ä: 'я', á: 'а', b: 'б', c: 'к', d: 'д', e: 'е', é: 'е', f: 'ф', g: 'г', h: 'х',
  i: 'и', í: 'и', j: 'й', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', ö: 'ё', ó: 'о', p: 'п',
  q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', ü: 'ю', ú: 'у', v: 'в', w: 'в', x: 'кс',
  y: 'й', z: 'з', '-': '-', ' ': ' '
};

const SCRIPT_TABLES: Record<string, Record<string, string>> = {
  el: { a: 'α', ä: 'α', á: 'ά', b: 'μπ', c: 'κ', d: 'ντ', e: 'ε', é: 'έ', f: 'φ', g: 'γκ', h: 'χ', i: 'ι', í: 'ί', j: 'τζ', k: 'κ', l: 'λ', m: 'μ', n: 'ν', o: 'ο', ö: 'ο', ó: 'ό', p: 'π', q: 'κ', r: 'ρ', s: 'σ', t: 'τ', u: 'ου', ü: 'ου', ú: 'ού', v: 'β', w: 'β', x: 'ξ', y: 'υ', z: 'ζ', '-': '-', ' ': ' ' },
  ar: { a: 'ا', ä: 'ا', á: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', é: 'ي', f: 'ف', g: 'غ', h: 'ه', i: 'ي', í: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', ö: 'و', ó: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', ü: 'و', ú: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز', '-': '-', ' ': ' ' },
  he: { a: 'א', ä: 'א', á: 'א', b: 'ב', c: 'ק', d: 'ד', e: 'ה', é: 'ה', f: 'פ', g: 'ג', h: 'ה', i: 'י', í: 'י', j: 'ג׳', k: 'ק', l: 'ל', m: 'מ', n: 'נ', o: 'ו', ö: 'ו', ó: 'ו', p: 'פ', q: 'ק', r: 'ר', s: 'ס', t: 'ט', u: 'ו', ü: 'ו', ú: 'ו', v: 'ו', w: 'ו', x: 'קס', y: 'י', z: 'ז', '-': '-', ' ': ' ' },
  hi: { a: 'आ', ä: 'आ', á: 'आ', b: 'ब', c: 'क', d: 'द', e: 'ए', é: 'ए', f: 'फ', g: 'ग', h: 'ह', i: 'इ', í: 'इ', j: 'ज', k: 'क', l: 'ल', m: 'म', n: 'न', o: 'ओ', ö: 'ओ', ó: 'ओ', p: 'प', q: 'क', r: 'र', s: 'स', t: 'त', u: 'उ', ü: 'उ', ú: 'उ', v: 'व', w: 'व', x: 'क्स', y: 'य', z: 'ज़', '-': '-', ' ': ' ' },
  ja: { a: 'ア', ä: 'ア', á: 'ア', b: 'ブ', c: 'ク', d: 'ド', e: 'エ', é: 'エ', f: 'フ', g: 'グ', h: 'ハ', i: 'イ', í: 'イ', j: 'ジ', k: 'ク', l: 'ル', m: 'ム', n: 'ン', o: 'オ', ö: 'オ', ó: 'オ', p: 'プ', q: 'ク', r: 'ル', s: 'ス', t: 'ト', u: 'ウ', ü: 'ウ', ú: 'ウ', v: 'ヴ', w: 'ワ', x: 'クス', y: 'ヤ', z: 'ズ', '-': '・', ' ': '・' },
  ko: { a: '아', ä: '아', á: '아', b: '브', c: '크', d: '드', e: '에', é: '에', f: '프', g: '그', h: '흐', i: '이', í: '이', j: '즈', k: '크', l: '르', m: '므', n: '느', o: '오', ö: '오', ó: '오', p: '프', q: '쿠', r: '르', s: '스', t: '트', u: '우', ü: '우', ú: '우', v: '브', w: '우', x: '크스', y: '이', z: '즈', '-': ' ', ' ': ' ' },
  zh: { a: '阿', ä: '阿', á: '阿', b: '布', c: '克', d: '德', e: '埃', é: '埃', f: '弗', g: '格', h: '赫', i: '伊', í: '伊', j: '杰', k: '克', l: '尔', m: '姆', n: '恩', o: '奥', ö: '奥', ó: '奥', p: '普', q: '库', r: '尔', s: '斯', t: '特', u: '乌', ü: '乌', ú: '乌', v: '维', w: '瓦', x: '克斯', y: '亚', z: '兹', '-': '·', ' ': '·' },
  th: { a: 'อา', ä: 'อา', á: 'อา', b: 'บ', c: 'ค', d: 'ด', e: 'เอ', é: 'เอ', f: 'ฟ', g: 'ก', h: 'ฮ', i: 'อี', í: 'อี', j: 'จ', k: 'ค', l: 'ล', m: 'ม', n: 'น', o: 'โอ', ö: 'โอ', ó: 'โอ', p: 'พ', q: 'ค', r: 'ร', s: 'ซ', t: 'ท', u: 'อู', ü: 'อู', ú: 'อู', v: 'ว', w: 'ว', x: 'กซ', y: 'ย', z: 'ซ', '-': '-', ' ': ' ' }
};

const CYRILLIC_LOCALES = new Set(['ru', 'be', 'uk', 'bg', 'kk']);

const CYR_TO_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', ґ: 'g', д: 'd', е: 'e', є: 'ye', ё: 'yo',
  ж: 'zh', з: 'z', и: 'i', і: 'i', ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ў: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '',
  э: 'e', ю: 'yu', я: 'ya', ә: 'a', ө: 'o', ү: 'u', ұ: 'u', қ: 'k', ғ: 'g', ң: 'n', һ: 'h'
};

function cyrillicToLatin(src: string): string {
  if (!/[а-яёіїєґәөүұқғңһ]/i.test(src)) return src;
  const lower = src.toLowerCase();
  let out = '';
  for (let i = 0; i < lower.length; i++) {
    const ch = lower[i];
    out += CYR_TO_LAT[ch] ?? ch;
  }
  return out.replace(/(^|[\s-])([^\s-])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

function foldDiacritics(src: string): string {
  return src
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L');
}

function transliterateByTable(src: string, table: Record<string, string>, capitalize: boolean): string {
  const lower = foldDiacritics(src).toLowerCase();
  let out = '';
  let i = 0;
  while (i < lower.length) {
    const four = lower.slice(i, i + 4);
    const two = lower.slice(i, i + 2);
    if (table[four]) { out += table[four]; i += 4; }
    else if (table[two]) { out += table[two]; i += 2; }
    else { out += table[lower[i]] ?? lower[i]; i += 1; }
  }
  if (!capitalize) return out;
  return out.replace(/(^|[\s-])([^\s-])/g, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

export function buildAllLocalesForToponym(
  baseName: string,
  overrides: Partial<Record<LocaleCode, string>> = {}
): Record<LocaleCode, string> {
  const isSourceCyr = /[а-яёіїєґәөүұқғңһ]/i.test(baseName);
  const latinBase = isSourceCyr ? cyrillicToLatin(baseName) : baseName;
  const result: Record<LocaleCode, string> = {};
  for (const lang of SUPPORTED_LANGUAGES) {
    const code = lang.code;
    if (overrides[code]) {
      result[code] = overrides[code]!;
    } else if (CYRILLIC_LOCALES.has(code)) {
      let cyr = isSourceCyr ? baseName : transliterateByTable(latinBase, CYR_MAP, true);
      if (code === 'uk') cyr = cyr.replace(/и/g, 'і').replace(/И/g, 'І');
      if (code === 'be') cyr = cyr.replace(/и/g, 'і').replace(/И/g, 'І');
      result[code] = cyr;
    } else if (SCRIPT_TABLES[code]) {
      result[code] = transliterateByTable(latinBase, SCRIPT_TABLES[code], code === 'el');
    } else {
      result[code] = foldDiacritics(latinBase);
    }
  }
  return result;
}
