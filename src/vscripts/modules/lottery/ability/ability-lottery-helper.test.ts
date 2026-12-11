/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

// 档位掷骰 RandomInt(1, 100) 固定落首档，档内挑选 RandomInt(0, n-1) 按 nameIndexes 依次返回
let nameIndexes: number[] = [];
global.print = jest.fn();
global.RandomInt = (min: number) => (min === 0 ? (nameIndexes.shift() ?? 0) : min);

import { AbilityLotteryHelper } from './ability-lottery-helper';
import { abilityTiersPassive, heroAbilityConflicts } from './lottery-abilities';

const makeHero = (owned: string[]) =>
  ({
    GetAbilityCount: () => owned.length,
    GetAbilityByIndex: (i: number) => ({ GetAbilityName: () => owned[i] }),
  }) as unknown as CDOTA_BaseNPC_Hero;

describe('AbilityLotteryHelper hero ability conflicts', () => {
  const tiers = [{ level: 1, names: ['jakiro_double_trouble2', 'filler'] }];

  it('lists only abilities that exist in the passive pool', () => {
    const poolNames = abilityTiersPassive.flatMap((tier) => tier.names);
    for (const name of heroAbilityConflicts['luna_moon_glaive']) {
      expect(poolNames).toContain(name);
    }
  });

  it('rerolls a conflicting ability for a hero with Moon Glaive', () => {
    // 首次落在天生一对，第二次落在 filler
    nameIndexes = [0, 1];
    const results = AbilityLotteryHelper.getRandomAbilities(
      tiers,
      1,
      makeHero(['luna_moon_glaive']),
    );
    expect(results).toEqual([{ name: 'filler', level: 1 }]);
  });

  it('keeps the ability for a hero without Moon Glaive', () => {
    nameIndexes = [0];
    const results = AbilityLotteryHelper.getRandomAbilities(tiers, 1, makeHero(['other_ability']));
    expect(results).toEqual([{ name: 'jakiro_double_trouble2', level: 1 }]);
  });
});
