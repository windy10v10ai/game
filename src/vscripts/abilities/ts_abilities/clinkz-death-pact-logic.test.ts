import {
  calculateDeathPactBonus,
  canConsumeDeathPactCreep,
  getDeathPactBitModifiers,
} from './clinkz-death-pact-logic';

describe('calculateDeathPactBonus', () => {
  const injuredCreep = { GetHealth: () => 400, GetMaxHealth: () => 1200 };

  it('uses maximum health even when the target is injured', () => {
    expect(calculateDeathPactBonus(injuredCreep, 100, 25, 0)).toEqual({
      health: 1200,
      damage: 300,
    });
  });

  it('adds the level 15 talent only to health', () => {
    expect(calculateDeathPactBonus(injuredCreep, 100, 25, 300)).toEqual({
      health: 1500,
      damage: 300,
    });
  });

  it('uses the new target on a recast', () => {
    const nextCreep = { GetMaxHealth: () => 1600 };

    expect(calculateDeathPactBonus(nextCreep, 100, 25, 0)).toEqual({
      health: 1600,
      damage: 400,
    });
    expect(calculateDeathPactBonus(nextCreep, 100, 25, 300)).toEqual({
      health: 1900,
      damage: 400,
    });
  });
});

describe('canConsumeDeathPactCreep', () => {
  const ordinary = {
    IsAncient: () => false,
    IsNeutralUnitType: () => true,
    GetLevel: () => 5,
  };
  const ancient = {
    IsAncient: () => true,
    IsNeutralUnitType: () => true,
    GetLevel: () => 7,
  };

  it('keeps the level limit for ordinary creeps after learning the talent', () => {
    expect(canConsumeDeathPactCreep(ordinary, 4, true)).toBe(false);
    expect(canConsumeDeathPactCreep(ordinary, 5, false)).toBe(true);
  });

  it('allows ancient neutral creeps above the ordinary level limit after learning the talent', () => {
    expect(canConsumeDeathPactCreep(ancient, 6, false)).toBe(false);
    expect(canConsumeDeathPactCreep(ancient, 6, true)).toBe(true);
    expect(canConsumeDeathPactCreep({ ...ancient, IsNeutralUnitType: () => false }, 6, true)).toBe(
      false,
    );
  });
});

describe('getDeathPactBitModifiers', () => {
  const sum = (names: string[]) =>
    names.reduce((total, name) => total + 2 ** Number(name.split('_').pop()), 0);

  it('splits a value into binary bit modifiers that add up to it', () => {
    expect(getDeathPactBitModifiers('m_', 16, 1500)).toEqual([
      'm_2',
      'm_3',
      'm_4',
      'm_6',
      'm_7',
      'm_8',
      'm_9',
      'm_10',
    ]);
    expect(sum(getDeathPactBitModifiers('m_', 16, 1500))).toBe(1500);
    expect(sum(getDeathPactBitModifiers('m_', 14, 300))).toBe(300);
  });

  it('drops fractions and gives nothing for zero', () => {
    expect(getDeathPactBitModifiers('m_', 14, 0)).toEqual([]);
    expect(sum(getDeathPactBitModifiers('m_', 14, 70.9))).toBe(70);
  });

  it('clamps to what the bits can hold', () => {
    expect(sum(getDeathPactBitModifiers('m_', 14, 999999))).toBe(2 ** 14 - 1);
  });
});
