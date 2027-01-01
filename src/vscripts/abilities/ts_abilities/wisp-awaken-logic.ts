/** 小精灵 羁绊觉醒的纯计算：队友减伤后的承伤换算 */

export function calculateWispTetherDamageShare(
  postReductionDamage: number,
  damageReductionPct: number,
  damageSharePct: number,
): number {
  if (
    postReductionDamage <= 0 ||
    damageSharePct <= 0 ||
    damageReductionPct < 0 ||
    damageReductionPct >= 100
  ) {
    return 0;
  }
  return (postReductionDamage * damageSharePct) / (100 - damageReductionPct);
}
