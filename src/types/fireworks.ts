export type ShellId =
  | 'spherical_burst'
  | 'chrysanthemum'
  | 'saturn_ring'
  | 'palm_tree'
  | 'comet_sphere'
  | 'ring_bouquet'
  | 'weeping_willow'
  | 'strobe_finale';

export type RocketTrailId = 'color_stream' | 'sparkle_flash' | 'double_spiral';

export interface RocketTrailBlueprint {
  id: RocketTrailId;
  cost: number;
}

export const ROCKET_TRAIL_CATALOG: RocketTrailBlueprint[] = [
  { id: 'color_stream', cost: 25000 },
  { id: 'sparkle_flash', cost: 25000 },
  { id: 'double_spiral', cost: 25000 }
];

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
    particleCount: 520,
    colors: [0xff1a1a, 0xffd000, 0x38b6ff, 0xff2a3c, 0x9b5de5],
    description: 'Равномерное псевдослучайное распределение частиц по сфере.'
  },
  {
    id: 'chrysanthemum',
    name: 'Хризантема',
    cost: 5000,
    particleCount: 720,
    colors: [0xff1a1a, 0x00ff88, 0xffd000, 0x00bbff, 0xff2a3c],
    description: 'Плотная сфера с долгим шлейфом искр.'
  },
  {
    id: 'saturn_ring',
    name: 'Кольцо Сатурна',
    cost: 5000,
    particleCount: 800,
    colors: [0xffaa00, 0xff44aa, 0x88ddff, 0xffe066],
    description: 'Центральное ядро и наклонное экваториальное кольцо.'
  },
  {
    id: 'palm_tree',
    name: 'Пальма',
    cost: 5000,
    particleCount: 840,
    colors: [0xffc857, 0x52b788, 0xff9f1c, 0x95d5b2],
    description: 'Асимметричные раскидистые ветви с густыми шлейфами, плавно поникающие вниз.'
  },
  {
    id: 'comet_sphere',
    name: 'Комета-сфера',
    cost: 5000,
    particleCount: 900,
    colors: [0xff3344, 0x33ff66, 0x3377ff, 0xffcc33],
    description: 'Двухслойная сфера из десятков мини-ракет с плотными цветными шлейфами.'
  },
  {
    id: 'ring_bouquet',
    name: 'Каскадный букет',
    cost: 5000,
    particleCount: 1100,
    colors: [0xff4d6d, 0xffd166, 0x06d6a0, 0x4cc9f0],
    description: 'Четыре дочерних заряда разлетаются по кругу и взрываются отдельными сферами.'
  },
  {
    id: 'weeping_willow',
    name: 'Плакучая ива',
    cost: 5000,
    particleCount: 880,
    colors: [0xffd166, 0xff9f1c, 0xffe8a3],
    description: 'Тяжёлые золотые угли, плавно стекающие к крышам.'
  },
  {
    id: 'strobe_finale',
    name: 'Строб-каскад',
    cost: 5000,
    particleCount: 1050,
    colors: [0xff1a1a, 0xffd000, 0x55ccff, 0xff2424, 0xffffff],
    description: 'Вторичные вспышки с ярким мерцанием.'
  }
];
