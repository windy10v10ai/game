/** Pure derived combat stat calculations and account property formatting for the debug panel. */

interface PropertyDisplaySpec {
  valuePerLevel: number;
  unit?: string;
  signed?: boolean;
  oneShot?: boolean;
  skillPoints?: boolean;
}

const PROPERTY_DISPLAY_SPECS: Record<string, PropertyDisplaySpec> = {
  property_cooldown_percentage: { valuePerLevel: 4, unit: '%' },
  property_movespeed_bonus_constant: { valuePerLevel: 25, signed: true },
  property_bonus_vision: { valuePerLevel: 50, signed: true },
  property_aoe_bonus_constant_stacking: { valuePerLevel: 15, signed: true },
  property_health_regen_percentage: { valuePerLevel: 0.3, unit: '%' },
  property_mana_regen_total_percentage: { valuePerLevel: 0.3, unit: '%' },
  property_ignore_movespeed_limit: { valuePerLevel: 0.125, oneShot: true },
  property_cannot_miss: { valuePerLevel: 0.125, oneShot: true },
  property_flying: { valuePerLevel: 0.125, oneShot: true },
  property_slow_immune: { valuePerLevel: 0.125, oneShot: true },
  property_cast_range_bonus_stacking: { valuePerLevel: 25, signed: true },
  property_spell_amplify_percentage: { valuePerLevel: 5, unit: '%' },
  property_status_resistance_stacking: { valuePerLevel: 4, unit: '%' },
  property_evasion_constant: { valuePerLevel: 4, unit: '%' },
  property_magical_resistance_bonus: { valuePerLevel: 4, unit: '%' },
  property_incoming_damage_percentage: { valuePerLevel: 4, unit: '%' },
  property_attack_range_bonus: { valuePerLevel: 25, signed: true },
  property_physical_armor_bonus: { valuePerLevel: 5, signed: true },
  property_preattack_bonus_damage: { valuePerLevel: 15, signed: true },
  property_attackspeed_bonus_constant: { valuePerLevel: 15, signed: true },
  property_stats_strength_bonus: { valuePerLevel: 10, signed: true },
  property_stats_agility_bonus: { valuePerLevel: 10, signed: true },
  property_stats_intellect_bonus: { valuePerLevel: 15, signed: true },
  property_lifesteal: { valuePerLevel: 10, unit: '%' },
  property_spell_lifesteal: { valuePerLevel: 8, unit: '%' },
  property_skill_points_bonus: { valuePerLevel: 0.5, signed: true, skillPoints: true },
};

/** Resolves a KV property value that is either a numeric literal or a %ability_value reference. */
export function resolveKvNumber(raw: unknown, getSpecialValue: (key: string) => number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (trimmed === '') return 0;
  if (trimmed.startsWith('%')) {
    const value = getSpecialValue(trimmed.slice(1));
    return Number.isFinite(value) ? value : 0;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Effective HP against physical damage using Dota's armor formula and incoming damage percentage. */
export function calculatePhysicalEhp(
  maxHealth: number,
  armor: number,
  incomingDamagePct = 0,
): number | undefined {
  if (!Number.isFinite(maxHealth) || maxHealth <= 0) return 0;
  const armorMultiplier = 1 - (armor * 0.06) / (1 + Math.abs(armor) * 0.06);
  const incomingMultiplier = 1 + incomingDamagePct / 100;
  const totalMultiplier = armorMultiplier * incomingMultiplier;
  if (totalMultiplier <= 0.0001) return undefined;
  return Math.round(maxHealth / totalMultiplier);
}

/** Effective HP against magical damage; returns undefined when total mitigation reaches >= 100%. */
export function calculateMagicalEhp(
  maxHealth: number,
  magicResist: number,
  incomingDamagePct = 0,
): number | undefined {
  if (!Number.isFinite(maxHealth) || maxHealth <= 0) return 0;
  const magicMultiplier = 1 - magicResist;
  const incomingMultiplier = 1 + incomingDamagePct / 100;
  if (magicMultiplier <= 0.0001 || incomingMultiplier <= 0.0001) return undefined;
  const totalMultiplier = magicMultiplier * incomingMultiplier;
  if (totalMultiplier <= 0.0001) return undefined;
  return Math.round(maxHealth / totalMultiplier);
}

/** Attack interval in seconds rounded to 2 decimal places. */
export function calculateAttackInterval(
  secondsPerAttack: number,
  attacksPerSecond: number,
): number {
  if (Number.isFinite(secondsPerAttack) && secondsPerAttack > 0) {
    return Math.round(secondsPerAttack * 100) / 100;
  }
  if (Number.isFinite(attacksPerSecond) && attacksPerSecond > 0) {
    return Math.round((1 / attacksPerSecond) * 100) / 100;
  }
  return 0;
}

/** Converts GetCooldownReduction()'s remaining multiplier (e.g. 0.75) to reduction percentage (25). */
export function calculateCooldownReductionPct(remainingMultiplier: number): number {
  if (!Number.isFinite(remainingMultiplier)) return 0;
  return Math.round((1 - remainingMultiplier) * 1000) / 10;
}

/** Formats an active account property bonus value; returns undefined when not yet effective. */
export function formatAccountPropertyBonus(name: string, activeLevel: number): string | undefined {
  if (activeLevel <= 0) return undefined;
  const spec = PROPERTY_DISPLAY_SPECS[name];
  if (!spec) return `Lv${activeLevel}`;
  if (spec.oneShot) {
    return activeLevel >= 8 ? '' : undefined;
  }
  if (spec.skillPoints) {
    const points = Math.floor(activeLevel / 2);
    return points > 0 ? `+${points}` : undefined;
  }
  const raw = spec.valuePerLevel * activeLevel;
  // Round to 1 decimal place to avoid binary float artifacts like 0.8999999999999999.
  const rounded = Math.round(raw * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${spec.signed ? '+' : ''}${text}${spec.unit ?? ''}`;
}
