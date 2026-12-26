export const ASSIST_FALLBACK_RATE = 0.7;

/**
 * Compute fallback assist gold as a share of the killer's filtered HERO_KILL reward.
 */
export function computeFallbackAssistGold(
  killerGold: number,
  rate = ASSIST_FALLBACK_RATE,
): number {
  if (!(killerGold > 0)) {
    return 0;
  }
  return Math.floor(killerGold * rate);
}

/**
 * 击杀时分给未拿到击杀的队友的保底金币。
 *
 * @param victimLevel - 被击杀英雄的等级。
 * @param multiplayer - 是否多人局，多人局的队友更依赖这份补偿。
 * @returns 经过倍率前的金币。
 */
export function teamKillGold(victimLevel: number, multiplayer: boolean): number {
  let gold = 40;
  if (victimLevel <= 30) {
    gold = 5 + victimLevel * 0.5;
  } else if (victimLevel <= 50) {
    gold = 20 + (victimLevel - 30);
  }
  return Math.ceil(gold) * (multiplayer ? 2 : 1);
}
