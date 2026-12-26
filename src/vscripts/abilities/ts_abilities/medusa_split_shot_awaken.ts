/** Native Split Shot stays on while hidden; this toggle turns every arrow into magic damage. */
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';

const SPLIT_SHOT = 'medusa_split_shot';
const STONE_GAZE = 'medusa_stone_gaze';

@registerAbility('medusa_split_shot_awaken')
export class MedusaSplitShotAwaken extends BaseAbility {
  OnUpgrade(): void {
    this.keepSplitShotOn();
  }

  // Covers an awakening applied while dead, when the hidden ability cannot be toggled yet
  OnOwnerSpawned(): void {
    this.keepSplitShotOn();
  }

  private keepSplitShotOn(): void {
    if (!IsServer()) return;
    const splitShot = this.GetCaster().FindAbilityByName(SPLIT_SHOT);
    if (!splitShot) return;
    splitShot.SetLevel(this.GetLevel());
    if (this.GetLevel() > 0 && !splitShot.GetToggleState()) splitShot.ToggleAbility();
  }

  // The engine only flips the toggle state when this callback exists
  OnToggle(): void {}

  ResetToggleOnRespawn(): boolean {
    return false;
  }

  GetIntrinsicModifierName(): string {
    return modifier_medusa_split_shot_awaken.name;
  }
}

@registerModifier('abilities/ts_abilities/medusa_split_shot_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_medusa_split_shot_awaken extends BaseModifier {
  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.TOTALDAMAGEOUTGOING_PERCENTAGE];
  }

  GetModifierTotalDamageOutgoing_Percentage(event: ModifierAttackEvent): number {
    if (!IsServer()) return 0;
    const parent = this.GetParent();
    if (event.attacker !== parent || event.damage_category !== DamageCategory.ATTACK) return 0;
    // Secondary arrows arrive with Split Shot as the inflictor, the main arrow with none
    if (event.inflictor && event.inflictor.GetAbilityName() !== SPLIT_SHOT) return 0;
    const ability = this.GetAbility();
    if (!ability) return 0;

    const target = event.target;
    const isMagicArrow = ability.GetToggleState() && !target.IsBuilding() && !target.IsOther();
    if (isMagicArrow) {
      parent.GiveMana((parent.GetMaxMana() * ability.GetSpecialValueFor('mana_restore_pct')) / 100);
    }
    // Six Paths converts the same hit, so it decides the damage type while active
    const converts =
      isMagicArrow && !parent.HasModifier('modifier_item_six_paths_reincarnation_gun_active');
    if (converts) {
      ApplyDamage({
        victim: target,
        attacker: parent,
        damage: (event.original_damage * ability.GetSpecialValueFor('magic_damage_pct')) / 100,
        damage_type: DamageTypes.MAGICAL,
        damage_flags: DamageFlag.NO_SPELL_AMPLIFICATION,
        ability,
      });
    }
    if (!event.inflictor) this.tryPetrify(target);
    return converts ? -100 : 0;
  }

  private tryPetrify(target: CDOTA_BaseNPC): void {
    const parent = this.GetParent();
    if (!parent.HasScepter() || parent.IsIllusion() || parent.PassivesDisabled()) return;
    if (!target.IsRealHero() || !target.IsAlive()) return;
    if (target.GetTeamNumber() === parent.GetTeamNumber()) return;
    if (parent.HasModifier(modifier_medusa_split_shot_awaken_stone_cooldown.name)) return;
    const gaze = parent.FindAbilityByName(STONE_GAZE);
    if (!gaze || gaze.GetLevel() === 0) return;

    const ability = this.GetAbility()!;
    modifier_medusa_split_shot_awaken_stone_cooldown.apply(parent, parent, ability, {
      duration: ability.GetSpecialValueFor('stone_cooldown'),
    });
    target.AddNewModifier(parent, gaze, 'modifier_medusa_stone_gaze_stone', {
      duration: calculateStatusResistedDuration(gaze.GetSpecialValueFor('stone_duration'), target),
    });
  }
}

// Kept off the toggle's own cooldown so arrows can still be switched while it runs
@registerModifier('abilities/ts_abilities/medusa_split_shot_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_medusa_split_shot_awaken_stone_cooldown extends BaseModifier {
  IsDebuff(): boolean {
    return true;
  }

  // Otherwise a buyback would ready the next petrify early
  RemoveOnDeath(): boolean {
    return false;
  }

  IsPurgable(): boolean {
    return false;
  }

  GetTexture(): string {
    return 'medusa_stone_gaze';
  }
}
