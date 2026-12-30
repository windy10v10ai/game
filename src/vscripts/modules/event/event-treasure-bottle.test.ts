/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

jest.mock('../helper/modifier-helper', () => ({
  ModifierHelper: { applyItemDataDrivenModifier: jest.fn() },
}));

jest.mock('../../items/ts_items/item_inventory_slot_unlock', () => ({
  MODIFIER_NAME: 'modifier_item_inventory_slot_unlock',
}));

import { ModifierHelper } from '../helper/modifier-helper';
import { EventTreasureBottle } from './event-treasure-bottle';

const BOTTLE = 'item_treasure_bottle';
const POWER_RUNES = [0, 1, 2, 3, 4, 6, 9];
const OTHER_RUNES = [5, 7, 8];

function createHero(slots: Record<number, string>, unlockedSlots = 0) {
  let stacks: number | undefined;
  const display = { IncrementStackCount: () => (stacks = (stacks ?? 0) + 1) };
  const hero = {
    ModifyStrength: jest.fn(),
    ModifyAgility: jest.fn(),
    ModifyIntellect: jest.fn(),
    HasModifier: () => stacks !== undefined,
    FindModifierByName: () => display,
    GetModifierStackCount: (name: string) =>
      name === 'modifier_item_inventory_slot_unlock' ? unlockedSlots : 0,
    GetItemInSlot: (slot: number) =>
      slots[slot] ? { GetAbilityName: () => slots[slot], GetSpecialValueFor: () => 3 } : undefined,
  };
  (ModifierHelper.applyItemDataDrivenModifier as jest.Mock).mockImplementation(() => (stacks = 0));
  global.PlayerResource = { GetSelectedHeroEntity: () => hero };
  return { hero, stacks: () => stacks ?? 0 };
}

function activate(rune: number): void {
  const listeners: Record<string, (event: object) => void> = {};
  global.ListenToGameEvent = (name: string, callback: (event: object) => void) => {
    listeners[name] = callback;
  };
  new EventTreasureBottle();
  listeners.dota_rune_activated_server({ PlayerID: 0, rune });
}

describe('EventTreasureBottle rune absorb', () => {
  it.each(POWER_RUNES)('grants all attributes once for power rune %i', (rune) => {
    const { hero, stacks } = createHero({ 0: BOTTLE });

    activate(rune);

    expect(hero.ModifyStrength.mock.calls).toEqual([[3]]);
    expect(hero.ModifyAgility.mock.calls).toEqual([[3]]);
    expect(hero.ModifyIntellect.mock.calls).toEqual([[3]]);
    expect(stacks()).toBe(1);
  });

  it.each(OTHER_RUNES)('ignores non power rune %i', (rune) => {
    const { hero, stacks } = createHero({ 0: BOTTLE });

    activate(rune);

    expect(hero.ModifyStrength).not.toHaveBeenCalled();
    expect(stacks()).toBe(0);
  });

  it.each([
    ['without the bottle', {}],
    ['with the bottle in the backpack', { 6: BOTTLE }],
    ['with the bottle past the unlocked backpack slots', { 7: BOTTLE }, 1],
  ])('grants nothing %s', (_, slots, unlockedSlots = 0) => {
    const { hero, stacks } = createHero(slots, unlockedSlots);

    activate(0);

    expect(hero.ModifyStrength).not.toHaveBeenCalled();
    expect(stacks()).toBe(0);
  });

  it('grants attributes with the bottle in an unlocked backpack slot', () => {
    const { hero, stacks } = createHero({ 6: BOTTLE }, 1);

    activate(0);

    expect(hero.ModifyStrength.mock.calls).toEqual([[3]]);
    expect(stacks()).toBe(1);
  });

  it('grants nothing when the player has no hero', () => {
    const { hero, stacks } = createHero({ 0: BOTTLE });
    global.PlayerResource = { GetSelectedHeroEntity: () => undefined };

    expect(() => activate(0)).not.toThrow();
    expect(hero.ModifyStrength).not.toHaveBeenCalled();
    expect(stacks()).toBe(0);
  });

  it('grants only once with two bottles', () => {
    const { hero, stacks } = createHero({ 0: BOTTLE, 5: BOTTLE });

    activate(0);

    expect(hero.ModifyStrength).toHaveBeenCalledTimes(1);
    expect(stacks()).toBe(1);
  });

  it('stacks across consecutive runes on a single modifier', () => {
    (ModifierHelper.applyItemDataDrivenModifier as jest.Mock).mockClear();
    const { stacks } = createHero({ 0: BOTTLE });

    activate(0);
    activate(1);

    expect(stacks()).toBe(2);
    expect(ModifierHelper.applyItemDataDrivenModifier).toHaveBeenCalledTimes(1);
  });
});
