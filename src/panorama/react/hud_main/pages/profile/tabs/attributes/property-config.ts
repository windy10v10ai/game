/** 属性表的展示副本，网站 web/config/properties.ts 有同一张表，改属性数值或生效方式时一起改。 */

export const PROPERTY_MAX_LEVEL = 8;

/** instant 英雄 1 级拿到全部数值，scaling 英雄每 2 级解锁 1 级，skill 额外技能点每 4 级 1 个 */
export type PropertyGroup = 'instant' | 'scaling' | 'skill';

export const PROPERTY_GROUPS: PropertyGroup[] = ['instant', 'scaling', 'skill'];

export interface PropertyDef {
  /** 与服务端 properties[].name 一致 */
  name: string;
  /** content/panorama/images/custom_game/property/ 下的文件名，不含扩展名 */
  icon: string;
  /** 图标边框、进度格与数值的起始色，逐级向更亮的邻近色过渡 */
  color: string;
  group: PropertyGroup;
  valuePerLevel: number;
  /** 一次升几级，一次升满的四条是 8，额外技能点是 2 */
  levelPerStep: number;
  /** 进度条格数，额外技能点两级才多一个技能点所以只有 4 格 */
  barCells: number;
  unit?: string;
  /** 纯增益的属性数值前带 + */
  signed?: boolean;
}

export const PROPERTY_LIST: PropertyDef[] = [
  {
    name: 'property_cooldown_percentage',
    icon: 'cd',
    color: '#68d3db',
    group: 'instant',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_movespeed_bonus_constant',
    icon: 'move',
    color: '#5bc5ac',
    group: 'instant',
    valuePerLevel: 25,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_bonus_vision',
    icon: 'vision',
    color: '#e9bd48',
    group: 'instant',
    valuePerLevel: 50,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_aoe_bonus_constant_stacking',
    icon: 'aoe',
    color: '#ec983c',
    group: 'instant',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_health_regen_percentage',
    icon: 'hpregen',
    color: '#bb453b',
    group: 'instant',
    valuePerLevel: 0.3,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_mana_regen_total_percentage',
    icon: 'mpregen',
    color: '#4c8bd7',
    group: 'instant',
    valuePerLevel: 0.3,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_ignore_movespeed_limit',
    icon: 'mslimit',
    color: '#62cfcd',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_cannot_miss',
    icon: 'truestrike',
    color: '#f1973c',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_flying',
    icon: 'flying',
    color: '#68aae1',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_slow_immune',
    icon: 'slowimmune',
    color: '#62bbc7',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_cast_range_bonus_stacking',
    icon: 'castrange',
    color: '#a266d0',
    group: 'scaling',
    valuePerLevel: 25,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_spell_amplify_percentage',
    icon: 'amp',
    color: '#d566d4',
    group: 'scaling',
    valuePerLevel: 5,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_status_resistance_stacking',
    icon: 'statusres',
    color: '#db9662',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_evasion_constant',
    icon: 'evasion',
    color: '#6a9e55',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_magical_resistance_bonus',
    icon: 'magicres',
    color: '#715cc0',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_incoming_damage_percentage',
    icon: 'dmgreduce',
    color: '#587ca6',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_attack_range_bonus',
    icon: 'atkrange',
    color: '#dda14e',
    group: 'scaling',
    valuePerLevel: 25,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_physical_armor_bonus',
    icon: 'armor',
    color: '#557caa',
    group: 'scaling',
    valuePerLevel: 5,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_preattack_bonus_damage',
    icon: 'atk',
    color: '#e96c49',
    group: 'scaling',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_attackspeed_bonus_constant',
    icon: 'atkspeed',
    color: '#eac342',
    group: 'scaling',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_stats_strength_bonus',
    icon: 'str',
    color: '#e8524e',
    group: 'scaling',
    valuePerLevel: 10,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_stats_agility_bonus',
    icon: 'agi',
    color: '#74bf5c',
    group: 'scaling',
    valuePerLevel: 10,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_stats_intellect_bonus',
    icon: 'int',
    color: '#5b97d8',
    group: 'scaling',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_lifesteal',
    icon: 'lifesteal',
    color: '#dd4d5f',
    group: 'scaling',
    valuePerLevel: 10,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_spell_lifesteal',
    icon: 'spelllifesteal',
    color: '#c84576',
    group: 'scaling',
    valuePerLevel: 8,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_skill_points_bonus',
    icon: 'skillpoint',
    color: '#e5bc48',
    group: 'skill',
    valuePerLevel: 0.5,
    levelPerStep: 2,
    barCells: 4,
    signed: true,
  },
];

/** 一次升满、没有中间档位的属性只显示有没有激活 */
export function isOneShot(def: PropertyDef): boolean {
  return def.levelPerStep === PROPERTY_MAX_LEVEL;
}

export function cellsFilled(def: PropertyDef, level: number): number {
  return Math.round((level * def.barCells) / PROPERTY_MAX_LEVEL);
}

/** 小数只留一位，否则 0.3 逐级相乘会出现 0.8999999999999999 */
export function formatPropertyNumber(def: PropertyDef, level: number): string {
  const raw = def.valuePerLevel * level;
  return Number.isInteger(raw) ? String(raw) : raw.toFixed(1);
}

/** 展示用数值，只含符号与单位；额外技能点的「点」在本地化文案里 */
export function formatPropertyValue(def: PropertyDef, level: number): string {
  return `${def.signed ? '+' : ''}${formatPropertyNumber(def, level)}${def.unit ?? ''}`;
}

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) {
      h = ((g - b) / d + 6) % 6;
    } else if (max === g) {
      h = (b - r) / d + 2;
    } else {
      h = (r - g) / d + 4;
    }
    h *= 60;
  }
  return [h, s, l];
}

function toHex(value: number): string {
  return Math.round(value).toString(16).padStart(2, '0');
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const sector = Math.floor(h / 60) % 6;
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][sector];
  return `#${toHex((r + m) * 255)}${toHex((g + m) * 255)}${toHex((b + m) * 255)}`;
}

const levelColorCache: { [name: string]: string[] } = {};

/** 八档颜色：第 1 档是主色，第 8 档色相朝更亮的邻近色偏 38 度（青蓝区间反向）并抬高明度，中间逐档过渡 */
export function levelColors(def: PropertyDef): string[] {
  const cached = levelColorCache[def.name];
  if (cached) return cached;
  const [h, s, l] = hexToHsl(def.color);
  const direction = h >= 150 && h < 260 ? -1 : 1;
  const hueEnd = h + direction * 38;
  const lightEnd = Math.min(0.76, l + 0.15);
  const colors = Array.from({ length: PROPERTY_MAX_LEVEL }, (_, index) => {
    if (index === 0) return def.color;
    const t = index / (PROPERTY_MAX_LEVEL - 1);
    return hslToHex((((h + (hueEnd - h) * t) % 360) + 360) % 360, s, l + (lightEnd - l) * t);
  });
  levelColorCache[def.name] = colors;
  return colors;
}

/** 第 cell 格（从 0 数）的颜色 */
export function cellColor(def: PropertyDef, cell: number): string {
  return levelColors(def)[Math.round(((cell + 1) * PROPERTY_MAX_LEVEL) / def.barCells) - 1];
}

/** 把颜色按 ratio 混入底色，Panorama 没有 color-mix */
export function mixHex(color: string, base: string, ratio: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mixed = [0, 1, 2].map((i) =>
    toHex(channel(color, i) * ratio + channel(base, i) * (1 - ratio)),
  );
  return `#${mixed.join('')}`;
}

const VALUE_BASE_COLOR = '#f3ece0';

/** 数值文字颜色：随等级从偏白的浅色过渡到该等级的进度色 */
export function valueColor(def: PropertyDef, level: number): string {
  const k = Math.max(1, Math.min(PROPERTY_MAX_LEVEL, level));
  return mixHex(
    levelColors(def)[k - 1],
    VALUE_BASE_COLOR,
    (20 + (80 * k) / PROPERTY_MAX_LEVEL) / 100,
  );
}
