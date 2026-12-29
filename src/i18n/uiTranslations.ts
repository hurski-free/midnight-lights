import { getLocale } from './index';
import { AR_UI_DICT } from './locales/ar';
import { BE_UI_DICT } from './locales/be';
import { BG_UI_DICT } from './locales/bg';
import { CS_UI_DICT } from './locales/cs';
import { DA_UI_DICT } from './locales/da';
import { DE_UI_DICT } from './locales/de';
import { EL_UI_DICT } from './locales/el';
import { EN_UI_DICT } from './locales/en';
import { ES_UI_DICT } from './locales/es';
import { FI_UI_DICT } from './locales/fi';
import { FR_UI_DICT } from './locales/fr';
import { HE_UI_DICT } from './locales/he';
import { HI_UI_DICT } from './locales/hi';
import { HU_UI_DICT } from './locales/hu';
import { ID_UI_DICT } from './locales/id';
import { IT_UI_DICT } from './locales/it';
import { JA_UI_DICT } from './locales/ja';
import { KK_UI_DICT } from './locales/kk';
import { KO_UI_DICT } from './locales/ko';
import { NL_UI_DICT } from './locales/nl';
import { NO_UI_DICT } from './locales/no';
import { PL_UI_DICT } from './locales/pl';
import { PT_UI_DICT } from './locales/pt';
import { RO_UI_DICT } from './locales/ro';
import { RU_UI_DICT } from './locales/ru';
import { SV_UI_DICT } from './locales/sv';
import { TH_UI_DICT } from './locales/th';
import { TR_UI_DICT } from './locales/tr';
import { UK_UI_DICT } from './locales/uk';
import { VI_UI_DICT } from './locales/vi';
import { ZH_UI_DICT } from './locales/zh';
import type { UiKey } from './types';

const UI_DICTS: Record<string, Partial<Record<UiKey, string>>> = {
  ar: AR_UI_DICT,
  be: BE_UI_DICT,
  bg: BG_UI_DICT,
  cs: CS_UI_DICT,
  da: DA_UI_DICT,
  de: DE_UI_DICT,
  el: EL_UI_DICT,
  en: EN_UI_DICT,
  es: ES_UI_DICT,
  fi: FI_UI_DICT,
  fr: FR_UI_DICT,
  he: HE_UI_DICT,
  hi: HI_UI_DICT,
  hu: HU_UI_DICT,
  id: ID_UI_DICT,
  it: IT_UI_DICT,
  ja: JA_UI_DICT,
  kk: KK_UI_DICT,
  ko: KO_UI_DICT,
  nl: NL_UI_DICT,
  no: NO_UI_DICT,
  pl: PL_UI_DICT,
  pt: PT_UI_DICT,
  ro: RO_UI_DICT,
  ru: RU_UI_DICT,
  sv: SV_UI_DICT,
  th: TH_UI_DICT,
  tr: TR_UI_DICT,
  uk: UK_UI_DICT,
  vi: VI_UI_DICT,
  zh: ZH_UI_DICT
};

export function tUi(key: UiKey, params?: Record<string, string | number>): string {
  const loc = getLocale();
  let template = UI_DICTS[loc]?.[key] ?? EN_UI_DICT[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}
