export type ShellId =
  | 'spherical_burst'
  | 'chrysanthemum'
  | 'saturn_ring'
  | 'weeping_willow'
  | 'strobe_finale';

export interface ShellBlueprint {
  id: ShellId;
  name: string;
  cost: number;
  particleCount: number;
  colors: number[];
  description: string;
}

export const SHELL_CATALOG: ShellBlueprint[] = [
  {
    id: 'spherical_burst',
    name: 'Сфера (Пион)',
    cost: 0,
    particleCount: 160,
    colors: [0xff3b5c, 0xffd000, 0x38b6ff],
    description: 'Равномерное псевдослучайное распределение частиц по сфере.'
  },
  {
    id: 'chrysanthemum',
    name: 'Хризантема',
    cost: 120,
    particleCount: 220,
    colors: [0x00ff88, 0x66ffcc, 0xffffff],
    description: 'Плотная сфера с долгим шлейфом искр.'
  },
  {
    id: 'saturn_ring',
    name: 'Кольцо Сатурна',
    cost: 300,
    particleCount: 240,
    colors: [0xffaa00, 0xff44aa, 0x88ddff],
    description: 'Центральное ядро и наклонное экваториальное кольцо.'
  },
  {
    id: 'weeping_willow',
    name: 'Плакучая ива',
    cost: 650,
    particleCount: 260,
    colors: [0xffcc44, 0xff9922],
    description: 'Тяжёлые золотые угли, плавно стекающие к крышам.'
  },
  {
    id: 'strobe_finale',
    name: 'Строб-каскад',
    cost: 1400,
    particleCount: 300,
    colors: [0xffffff, 0xffd000, 0x55ccff],
    description: 'Вторичные вспышки с ярким мерцанием.'
  }
];
