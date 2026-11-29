/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

global.print = jest.fn();
global.RandomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));

import { AbilityLotteryHelper } from './ability-lottery-helper';
import { abilityTiersPassive, heroAbilityConflicts } from './lottery-abilities';

const makeHero = (owned: string[]) =>
  ({
    GetAbilityCount: () => owned.length,
    GetAbilityByIndex: (i: number) => ({ GetAbilityName: () => owned[i] }),
  }) as unknown as CDOTA_BaseNPC_Hero;

describe('AbilityLotteryHelper hero ability conflicts', () => {
  const conflicts = heroAbilityConflicts['luna_moon_glaive'];

  it('lists only abilities that exist in the passive pool', () => {
    const poolNames = abilityTiersPassive.flatMap((tier) => tier.names);
    for (const name of conflicts) {
      expect(poolNames).toContain(name);
    }
  });

  it('never offers conflicting abilities to a hero with Moon Glaive', () => {
    const hero = makeHero(['luna_moon_glaive']);
    for (let n = 0; n < 500; n++) {
      const names = AbilityLotteryHelper.getRandomAbilities(
        abilityTiersPassive,
        8,
        hero,
        [],
        true,
      ).map((r) => r.name);
      for (const name of conflicts) {
        expect(names).not.toContain(name);
      }
    }
  });

  it('keeps conflicting abilities for heroes without Moon Glaive', () => {
    const hero = makeHero(['other_ability']);
    const seen = new Set<string>();
    for (let n = 0; n < 2000; n++) {
      AbilityLotteryHelper.getRandomAbilities(abilityTiersPassive, 8, hero, [], true).forEach((r) =>
        seen.add(r.name),
      );
    }
    expect(conflicts.some((name) => seen.has(name))).toBe(true);
  });
});
