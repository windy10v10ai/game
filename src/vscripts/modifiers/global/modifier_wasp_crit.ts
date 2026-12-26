import { BaseModifier, registerModifier } from '../../utils/dota_ts_adapter';

interface WaspCritParams {
  crit_chance_key?: string;
  crit_multiplier_key?: string;
  source_modifier?: string;
}

// Cache item values on creation because the engine calls the crit callback on every attack.
// eslint-disable-next-line @typescript-eslint/naming-convention
@registerModifier('modifiers/global/modifier_wasp_crit')
export class modifier_wasp_crit extends BaseModifier {
  private critChance = 0;
  private critMultiplier = 0;
  private sourceModifier?: string;

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  IsPurgeException(): boolean {
    return false;
  }

  AllowIllusionDuplicate(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  GetAttributes(): ModifierAttribute {
    return (
      ModifierAttribute.PERMANENT +
      ModifierAttribute.MULTIPLE +
      ModifierAttribute.IGNORE_INVULNERABLE
    );
  }

  OnCreated(params?: WaspCritParams): void {
    const ability = this.GetAbility();
    const chanceKey = params?.crit_chance_key ?? 'crit_chance';
    const multiplierKey = params?.crit_multiplier_key ?? 'crit_multiplier';
    this.critChance = ability?.GetSpecialValueFor(chanceKey) ?? 0;
    this.critMultiplier = ability?.GetSpecialValueFor(multiplierKey) ?? 0;
    this.sourceModifier = params?.source_modifier;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.PREATTACK_CRITICALSTRIKE];
  }

  GetModifierPreAttack_CriticalStrike(): number {
    if (!IsServer()) return 0;
    if (this.IsOrphaned()) {
      this.Destroy();
      return 0;
    }
    if (this.critChance <= 0 || this.critMultiplier <= 0) return 0;
    if (this.critChance >= 100) return this.critMultiplier;
    if (RandomFloat(0, 100) <= this.critChance) return this.critMultiplier;
    return 0;
  }

  // Selling or combining the item removes it before the data-driven OnDestroy can unmount this.
  private IsOrphaned(): boolean {
    const ability = this.GetAbility();
    if (!ability || ability.IsNull()) return true;
    return this.sourceModifier !== undefined && !this.GetParent().HasModifier(this.sourceModifier);
  }
}
