export interface LocalizedEntry {
  en: string;
  ru: string;
}

// Мультинациональный пул топонимов с фонетической транслитерацией (используется только в dev-редакторе)
export const DEV_CITY_POOL: LocalizedEntry[] = new Array(
  { en: 'Oakhaven', ru: 'Оукхейвен' },
  { en: 'Vesterbro', ru: 'Вестербро' },
  { en: 'Kuroshio', ru: 'Куросио' },
  { en: 'Valparaiso', ru: 'Вальпараисо' },
  { en: 'Zelenograd', ru: 'Зеленоград' },
  { en: 'Solheim', ru: 'Сольхейм' },
  { en: 'Al-Manar', ru: 'Аль-Манар' },
  { en: 'Montclair', ru: 'Монклер' },
  { en: 'Tarragona', ru: 'Таррагона' },
  { en: 'Kolding', ru: 'Кольдинг' },
  { en: 'Sapporo', ru: 'Саппоро' },
  { en: 'Belogorsk', ru: 'Белогорск' },
  { en: 'Miraflores', ru: 'Мирафлорес' },
  { en: 'Nordvik', ru: 'Нордвик' },
  { en: 'Qasr-el-Noor', ru: 'Каср-эль-Нур' },
  { en: 'Branford', ru: 'Брэнфорд' },
  { en: 'Rovaniemi', ru: 'Рованиеми' },
  { en: 'Cartagena', ru: 'Картахена' },
  { en: 'Krasnoyar', ru: 'Краснояр' },
  { en: 'Hakodate', ru: 'Хакодате' },
  { en: 'Lindenburg', ru: 'Линденбург' },
  { en: 'Ashford', ru: 'Эшфорд' },
  { en: 'Tromsnes', ru: 'Тромснес' },
  { en: 'Zaragoza', ru: 'Сарагоса' },
  { en: 'Svetlogorsk', ru: 'Светлогорск' },
  { en: 'Naha', ru: 'Наха' },
  { en: 'Brampton', ru: 'Брэмптон' },
  { en: 'Almeria', ru: 'Альмерия' },
  { en: 'Ust-Kamen', ru: 'Усть-Камень' },
  { en: 'Kiruna', ru: 'Кируна' }
);

export const DEV_DISTRICT_POOL: LocalizedEntry[] = new Array(
  { en: 'Central Plaza', ru: 'Сентрал-Плаза' },
  { en: 'Old Quarter', ru: 'Олд-Квортер' },
  { en: 'Harborfront', ru: 'Харборфронт' },
  { en: 'Highland Park', ru: 'Хайленд-Парк' },
  { en: 'Midtown Core', ru: 'Мидтаун-Кор' },
  { en: 'South Boulevard', ru: 'Саут-Бульвар' },
  { en: 'North Gate', ru: 'Норт-Гейт' },
  { en: 'East Pier', ru: 'Ист-Пир' }
);
