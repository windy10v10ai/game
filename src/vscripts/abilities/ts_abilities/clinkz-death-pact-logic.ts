export function calculateDeathPactBonus(
  target: Pick<CDOTA_BaseNPC, 'GetMaxHealth'>,
  healthPercent: number,
  damagePercent: number,
  talentHealth: number,
): { health: number; damage: number } {
  const maxHealth = target.GetMaxHealth();
  return {
    health: maxHealth * healthPercent * 0.01 + talentHealth,
    damage: maxHealth * damagePercent * 0.01,
  };
}

export function canConsumeDeathPactCreep(
  target: Pick<CDOTA_BaseNPC, 'IsAncient' | 'IsNeutralUnitType' | 'GetLevel'>,
  levelLimit: number,
  canTargetAncient: boolean,
): boolean {
  if (target.IsAncient()) {
    return canTargetAncient && target.IsNeutralUnitType();
  }
  return target.GetLevel() <= levelLimit;
}

export const DEATH_PACT_HEALTH_BITS = 16;
export const DEATH_PACT_DAMAGE_BITS = 14;

/** Names of the binary-bit modifiers whose properties sum to `value`, clamped to what the bits can hold. */
export function getDeathPactBitModifiers(
  prefix: string,
  bitCount: number,
  value: number,
): string[] {
  let rest = Math.min(Math.floor(value), 2 ** bitCount - 1);
  const names: string[] = [];
  for (let bit = 0; bit < bitCount; bit++) {
    if (rest % 2 >= 1) names.push(`${prefix}${bit}`);
    rest = Math.floor(rest / 2);
  }
  return names;
}
