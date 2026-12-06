import { LotteryDto } from '../../../../common/dto/lottery';
import { itemTiers } from './lottery-items';

export enum ItemLotteryPool {
  INITIAL = 'initial',
  DEFAULT = 'default',
  PREMIUM = 'premium',
  ULTRA = 'ultra',
}

// Cumulative percentages aligned to itemTiers order (L6..L1)
const POOL_RATES: Record<ItemLotteryPool, number[]> = {
  [ItemLotteryPool.INITIAL]: [0, 0, 0, 0, 16, 100],
  [ItemLotteryPool.DEFAULT]: [1, 3, 7, 25, 37, 100],
  [ItemLotteryPool.PREMIUM]: [2, 6, 28, 58, 100, 100],
  [ItemLotteryPool.ULTRA]: [3, 11, 39, 100, 100, 100],
};

export class ItemLotteryHelper {
  static getRandomItems(
    count: number,
    pool: ItemLotteryPool = ItemLotteryPool.DEFAULT,
    excludedNames: string[] = [],
  ): LotteryDto[] {
    const rates = POOL_RATES[pool];
    const tiers = itemTiers.map(({ level, names }, index) => ({
      level,
      names: names.filter((name) => !excludedNames.includes(name)),
      weight: rates[index] - (rates[index - 1] ?? 0),
    }));
    const results: LotteryDto[] = [];
    for (let index = 0; index < count; index++) {
      const available = tiers.filter((tier) => tier.weight > 0 && tier.names.length > 0);
      if (available.length === 0) break;

      let roll = RandomInt(
        1,
        available.reduce((total, tier) => total + tier.weight, 0),
      );
      for (const tier of available) {
        roll -= tier.weight;
        if (roll > 0) continue;

        const nameIndex = RandomInt(0, tier.names.length - 1);
        const [name] = tier.names.splice(nameIndex, 1);
        results.push({ name, level: tier.level });
        break;
      }
    }
    return results;
  }
}
