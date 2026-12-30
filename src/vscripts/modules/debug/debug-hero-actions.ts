/** Shared hero debug actions and input validation used by chat commands and the debug panel. */

export type DebugControlKind = 'stun' | 'silence' | 'root';

const CONTROL_MODIFIER_MAP: Record<DebugControlKind, string> = {
  stun: 'modifier_stunned',
  silence: 'modifier_silence',
  root: 'modifier_rooted',
};

/**
 * Parses a positive finite numeric string, falling back to defaultValue when blank.
 * Returns undefined for non-numeric, NaN, Infinity, or <= 0 inputs.
 */
export function parsePositiveNumber(
  raw: string | undefined,
  defaultValue: number,
): number | undefined {
  const trimmed = raw?.trim() ?? '';
  if (trimmed === '') {
    return defaultValue;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return value;
}

export function applyDebugControl(
  unit: CDOTA_BaseNPC,
  kind: DebugControlKind,
  duration: number,
): void {
  const modifierName = CONTROL_MODIFIER_MAP[kind];
  unit.AddNewModifier(unit, undefined, modifierName, { duration });
}

export function setUnitHealthFraction(unit: CDOTA_BaseNPC, fraction: number, ofMax: boolean): void {
  if (!unit.IsAlive()) return;
  const base = ofMax ? unit.GetMaxHealth() : unit.GetHealth();
  unit.SetHealth(Math.max(1, Math.floor(base * fraction)));
}

export function setUnitManaFraction(unit: CDOTA_BaseNPC, fraction: number, ofMax: boolean): void {
  const base = ofMax ? unit.GetMaxMana() : unit.GetMana();
  unit.SetMana(Math.max(0, Math.floor(base * fraction)));
}

export function applyDebugPureDamage(unit: CDOTA_BaseNPC, damage: number, noSpellAmp = true): void {
  ApplyDamage({
    attacker: unit,
    victim: unit,
    damage,
    damage_type: DamageTypes.PURE,
    ability: undefined,
    damage_flags: noSpellAmp ? DamageFlag.NO_SPELL_AMPLIFICATION : DamageFlag.NONE,
  });
}

export function killDebugUnit(unit: CDOTA_BaseNPC): void {
  unit.Kill(undefined, unit);
}
