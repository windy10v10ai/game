/** 小精灵 羁绊觉醒的纯计算：队友减伤后的承伤换算与移速跟随条件 */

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

export function shouldFollowWispTetherMoveSpeed(
  targetSpeed: number,
  threshold: number,
  targetHasFollowModifier: boolean,
): boolean {
  return !targetHasFollowModifier && targetSpeed > threshold;
}
