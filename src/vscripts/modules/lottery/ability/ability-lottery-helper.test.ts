/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

global.print = jest.fn();
global.RandomInt = () => 1;

import { AbilityLotteryHelper } from './ability-lottery-helper';
import { abilityTiersPassive, heroAbilityConflicts } from './lottery-abilities';

const makeHero = (owned: string[]) =>
  ({
    GetAbilityCount: () => owned.length,
    GetAbilityByIndex: (i: number) => ({ GetAbilityName: () => owned[i] }),
  }) as unknown as CDOTA_BaseNPC_Hero;

describe('AbilityLotteryHelper hero ability conflicts', () => {
  const tiers = [{ level: 1, names: ['jakiro_double_trouble2', 'filler'] }];

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lists only abilities that exist in the passive pool', () => {
    const poolNames = abilityTiersPassive.flatMap((tier) => tier.names);
    for (const name of heroAbilityConflicts['luna_moon_glaive']) {
      expect(poolNames).toContain(name);
    }
  });

  it('rerolls a conflicting ability for a hero with Moon Glaive', () => {
    // 首次落在天生一对，第二次落在 filler
    const sequence = [0, 0.9];
    jest.spyOn(Math, 'random').mockImplementation(() => sequence.shift() ?? 0.9);
    const results = AbilityLotteryHelper.getRandomAbilities(
      tiers,
      1,
      makeHero(['luna_moon_glaive']),
    );
    expect(results).toEqual([{ name: 'filler', level: 1 }]);
  });

  it('keeps the ability for a hero without Moon Glaive', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const results = AbilityLotteryHelper.getRandomAbilities(tiers, 1, makeHero(['other_ability']));
    expect(results).toEqual([{ name: 'jakiro_double_trouble2', level: 1 }]);
  });
});
