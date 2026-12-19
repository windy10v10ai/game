import { LotteryDto } from '../../../../common/dto/lottery';
import { ABILITY_REPLACEMENTS } from '../../awaken/awaken-config';
import { pickRandomTierByRate } from '../shared/random-tier';
import { Tier } from '../shared/tier';
import { heroAbilityConflicts } from './lottery-abilities';

export class AbilityLotteryHelper {
  private static readonly BASE_TIER_RATES = [2, 5, 25, 60, 100];
  private static readonly PREMIUM_TIER_RATES = [5, 25, 60, 100, 100];

  /**
   * 英雄是否已经拥有该技能。抽奖池里的自定义克隆在原版技能名后加 2，与原版视为同一个技能。
   */
  static isOwnedByHero(name: string, hero: CDOTA_BaseNPC_Hero | undefined): boolean {
    if (!hero) {
      return false;
    }
    return this.isOwned(name, hero, this.getOwnedNames(hero));
  }

  /**
   * 移除抽奖得到的技能并退还技能点。引擎移除技能不会带走它另外挂在英雄身上的 modifier（层数显示、法球、光环等），先一并销毁。
   */
  static removeAbility(hero: CDOTA_BaseNPC_Hero, ability: CDOTABaseAbility): void {
    const level = ability.GetLevel();
    for (const modifier of hero.FindAllModifiers()) {
      if (!modifier.IsNull() && modifier.GetAbility() === ability) {
        modifier.Destroy();
      }
    }
    hero.RemoveAbilityByHandle(ability);
    if (level > 0) {
      hero.SetAbilityPoints(hero.GetAbilityPoints() + level);
    }
  }

  private static getOwnedNames(hero: CDOTA_BaseNPC_Hero): Set<string> {
    const ownedNames = new Set<string>();
    for (let i = 0; i < hero.GetAbilityCount(); i++) {
      const ability = hero.GetAbilityByIndex(i);
      if (ability) {
        ownedNames.add(ability.GetAbilityName());
      }
    }
    return ownedNames;
  }

  private static isOwned(
    name: string,
    hero: CDOTA_BaseNPC_Hero | undefined,
    ownedNames: Set<string>,
  ): boolean {
    if (ownedNames.has(name) || hero?.FindAbilityByName(name) !== undefined) {
      return true;
    }
    const awakened = ABILITY_REPLACEMENTS.find((r) => r.targetAbility === name)?.newAbility;
    if (awakened !== undefined && this.isOwned(awakened, hero, ownedNames)) {
      return true;
    }
    return name.endsWith('2') && this.isOwned(name.slice(0, -1), hero, ownedNames);
  }

  static getRandomAbilities(
    tiers: Tier[],
    count: number,
    currentHero: CDOTA_BaseNPC_Hero | undefined,
    executedNames: string[] = [],
    isHighTier: boolean = false,
  ): LotteryDto[] {
    const rates = [...(isHighTier ? this.PREMIUM_TIER_RATES : this.BASE_TIER_RATES)];
    const ownedNames = currentHero ? this.getOwnedNames(currentHero) : new Set<string>();
    const isOwned = (name: string): boolean => this.isOwned(name, currentHero, ownedNames);

    const excludedNames = new Set(executedNames);
    if (currentHero) {
      for (const [ownedName, conflicts] of Object.entries(heroAbilityConflicts)) {
        if (isOwned(ownedName)) {
          for (const conflict of conflicts) {
            excludedNames.add(conflict);
          }
        }
      }
    }

    const availableTiers: Tier[] = tiers.map((tier) => ({
      level: tier.level,
      names: tier.names.filter((name) => !excludedNames.has(name) && !isOwned(name)),
    }));

    const lotteryResults: LotteryDto[] = [];
    while (lotteryResults.length < count && availableTiers.length > 0) {
      const tier = pickRandomTierByRate(availableTiers, rates);
      const tierIndex = availableTiers.indexOf(tier);
      if (tier.names.length === 0) {
        availableTiers.splice(tierIndex, 1);
        rates.splice(tierIndex, 1);
        continue;
      }
      const name = tier.names[RandomInt(0, tier.names.length - 1)];
      lotteryResults.push({ name, level: tier.level });
      executedNames.push(name);
      for (const candidateTier of availableTiers) {
        const nameIndex = candidateTier.names.indexOf(name);
        if (nameIndex >= 0) {
          candidateTier.names.splice(nameIndex, 1);
        }
      }
    }
    return lotteryResults;
  }
}
