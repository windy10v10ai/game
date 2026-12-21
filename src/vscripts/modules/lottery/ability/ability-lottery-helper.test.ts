/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

// 档位掷骰 RandomInt(1, 100) 固定落首档，档内挑选 RandomInt(0, n-1) 按 nameIndexes 依次返回
let nameIndexes: number[] = [];
global.print = jest.fn();
global.RandomInt = (min: number) => (min === 0 ? (nameIndexes.shift() ?? 0) : min);

import { AbilityLotteryHelper } from './ability-lottery-helper';
import { abilityTiersPassive, heroAbilityConflicts } from './lottery-abilities';

const makeHero = (owned: string[], hidden: string[] = []) =>
  ({
    GetAbilityCount: () => owned.length,
    GetAbilityByIndex: (i: number) => ({ GetAbilityName: () => owned[i] }),
    FindAbilityByName: (name: string) =>
      owned.includes(name) || hidden.includes(name) ? ({} as any) : undefined,
  }) as unknown as CDOTA_BaseNPC_Hero;

describe('AbilityLotteryHelper hero ability conflicts', () => {
  const tiers = [{ level: 1, names: ['jakiro_double_trouble2', 'filler'] }];

  it('lists only abilities that exist in the passive pool', () => {
    const poolNames = abilityTiersPassive.flatMap((tier) => tier.names);
    for (const name of heroAbilityConflicts['luna_moon_glaive']) {
      expect(poolNames).toContain(name);
    }
  });

  it('filters a conflicting ability for a hero with Moon Glaive', () => {
    nameIndexes = [0];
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

describe('AbilityLotteryHelper owned abilities', () => {
  it('treats awakened Split Shot as the original for draws and pending rewards', () => {
    const hero = makeHero(['medusa_split_shot_awaken']);
    expect(AbilityLotteryHelper.isOwnedByHero('medusa_split_shot', hero)).toBe(true);
    const pool = [{ level: 1, names: ['medusa_split_shot', 'filler'] }];
    expect(AbilityLotteryHelper.getRandomAbilities(pool, 1, hero)).toEqual([
      { name: 'filler', level: 1 },
    ]);
  });

  it('filters an exact hidden innate that ability enumeration does not expose', () => {
    nameIndexes = [0];
    const results = AbilityLotteryHelper.getRandomAbilities(
      [{ level: 1, names: ['riki_innate_backstab', 'filler'] }],
      1,
      makeHero([], ['riki_innate_backstab']),
    );
    expect(results).toEqual([{ name: 'filler', level: 1 }]);
  });

  it('filters a custom clone of an ability the hero already owns', () => {
    nameIndexes = [0];
    const results = AbilityLotteryHelper.getRandomAbilities(
      [{ level: 1, names: ['morphling_ebb_and_flow2', 'filler'] }],
      1,
      makeHero([], ['morphling_ebb_and_flow']),
    );
    expect(results).toEqual([{ name: 'filler', level: 1 }]);
  });

  it('keeps a custom clone for a hero that does not own the original ability', () => {
    nameIndexes = [0];
    const results = AbilityLotteryHelper.getRandomAbilities(
      [{ level: 1, names: ['morphling_ebb_and_flow2'] }],
      1,
      makeHero([]),
    );
    expect(results).toEqual([{ name: 'morphling_ebb_and_flow2', level: 1 }]);
  });

  it('does not repeat abilities within one draw', () => {
    nameIndexes = [];
    const results = AbilityLotteryHelper.getRandomAbilities(
      [{ level: 1, names: ['first', 'second', 'third'] }],
      3,
      makeHero([]),
    );
    expect(results.map((result) => result.name)).toEqual(['first', 'second', 'third']);
  });
});
