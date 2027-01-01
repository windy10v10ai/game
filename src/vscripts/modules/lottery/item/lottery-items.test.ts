import { ItemLotteryHelper, ItemLotteryPool } from './item-lottery-helper';
import { itemTiers } from './lottery-items';

const ORIGINAL_ITEMS = ['item_bfury', 'item_radiance', 'item_blade_mail', 'item_heart'];
const BUNDLE_CONTENTS = [
  'item_ultimate_scepter',
  'item_ultimate_scepter_copy',
  'item_aghanims_shard',
];

function namesOf(level: number): string[] {
  return itemTiers.find((tier) => tier.level === level)?.names ?? [];
}

describe('itemTiers', () => {
  it('excludes the original versions from the whole reward pool', () => {
    const names = itemTiers.flatMap((tier) => tier.names);
    for (const name of ORIGINAL_ITEMS) {
      expect(names).not.toContain(name);
    }
  });

  it('only offers bundle contents through their bundles', () => {
    const names = itemTiers.flatMap((tier) => tier.names);
    for (const name of BUNDLE_CONTENTS) {
      expect(names).not.toContain(name);
    }
  });

  it('leaves out excluded names when drawing', () => {
    const originalRandomInt = globalThis.RandomInt;
    globalThis.RandomInt = (min) => min;
    try {
      const names = namesOf(5);
      const candidates = ItemLotteryHelper.getRandomItems(50, ItemLotteryPool.ULTRA, [names[0]]);
      expect(candidates.map(({ name }) => name)).not.toContain(names[0]);
      expect(candidates.length).toBeGreaterThan(0);
    } finally {
      globalThis.RandomInt = originalRandomInt;
    }
  });

  it('所有 tier 的名字不重复', () => {
    const all = itemTiers.reduce<string[]>((acc, tier) => acc.concat(tier.names), []);
    expect(new Set(all).size).toBe(all.length);
  });

  it('offers the new treasured items in tier 1', () => {
    const names = namesOf(1);
    expect(names).toContain('item_aether_lens_copy');
    expect(names).toContain('item_guardian_greaves_copy');
  });
});
