import {
  PROPERTY_LIST,
  PROPERTY_MAX_LEVEL,
  cellColor,
  cellsFilled,
  formatPropertyValue,
  isOneShot,
  levelColors,
  valueColor,
} from './property-config';

describe('property-config', () => {
  it('lists 26 unique properties', () => {
    expect(PROPERTY_LIST).toHaveLength(26);
    expect(new Set(PROPERTY_LIST.map((p) => p.name)).size).toBe(26);
  });

  it('formats values with at most one decimal', () => {
    const regen = PROPERTY_LIST.find((p) => p.name === 'property_health_regen_percentage')!;
    expect(formatPropertyValue(regen, 3)).toBe('0.9%');
    const move = PROPERTY_LIST.find((p) => p.name === 'property_movespeed_bonus_constant')!;
    expect(formatPropertyValue(move, 8)).toBe('+200');
  });

  it('draws skill points on four cells', () => {
    const skill = PROPERTY_LIST.find((p) => p.name === 'property_skill_points_bonus')!;
    expect(cellsFilled(skill, 2)).toBe(1);
    expect(cellsFilled(skill, PROPERTY_MAX_LEVEL)).toBe(4);
    expect(cellColor(skill, 3)).toBe(levelColors(skill)[PROPERTY_MAX_LEVEL - 1]);
  });

  it('marks only the four one-shot properties', () => {
    expect(PROPERTY_LIST.filter(isOneShot)).toHaveLength(4);
  });

  it('produces eight hex colors starting from the base color', () => {
    for (const def of PROPERTY_LIST) {
      const colors = levelColors(def);
      expect(colors).toHaveLength(PROPERTY_MAX_LEVEL);
      expect(colors[0]).toBe(def.color);
      colors.forEach((c) => expect(c).toMatch(/^#[0-9a-f]{6}$/));
      expect(valueColor(def, 5)).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});
