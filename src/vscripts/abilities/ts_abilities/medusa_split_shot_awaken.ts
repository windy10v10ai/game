/** Split Shot keeps firing in both modes. Each projectile carries its own launch state. */
import { Lifesteal } from '../../modules/lifesteal/lifesteal';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';
import { attachMedusaStone, tryMedusaStone } from './medusa_stone_gaze_awaken';

type Volley = { magical: boolean; damagePct: number; scepter: boolean };
type Arrow = { volley: Volley; split: boolean; impactDamage?: number };

@registerAbility('medusa_split_shot_awaken')
export class MedusaSplitShotAwaken extends BaseAbility {
  Spawn(): void {
    if (IsServer()) attachMedusaStone(this);
  }

  OnToggle(): void {
    // The engine only flips GetToggleState when this callback exists.
  }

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
  private readonly arrows: Record<number, Arrow> = {};
  private firing?: { target: CDOTA_BaseNPC; volley: Volley };

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [
      ModifierFunction.ON_ILLUSION_CREATED,
      ModifierFunction.ON_ATTACK_RECORD,
      ModifierFunction.ON_ATTACK,
      ModifierFunction.ON_ATTACK_RECORD_DESTROY,
      ModifierFunction.ON_HEAL_RECEIVED,
      ModifierFunction.DAMAGEOUTGOING_PERCENTAGE,
      ModifierFunction.TOTALDAMAGEOUTGOING_PERCENTAGE,
    ];
  }

  OnIllusionCreated(event: ModifierUnitEvent & { target: CDOTA_BaseNPC }): void {
    if (!IsServer() || event.target !== this.GetParent()) return;
    const copy = event.unit;
    const source = this.GetAbility();
    if (!source || !copy.IsIllusion() || copy.GetUnitName() !== event.target.GetUnitName()) return;
    // Dota builds illusions from the hero's native slots, including the old toggle.
    const native = copy.FindAbilityByName('medusa_split_shot');
    if (native) {
      if (native.GetToggleState()) native.ToggleAbility();
      copy.RemoveAbility('medusa_split_shot');
    }
    const name = MedusaSplitShotAwaken.name;
    const shot = copy.FindAbilityByName(name) ?? copy.AddAbility(name);
    if (!shot) return;
    shot.SetLevel(source.GetLevel());
    if (shot.GetToggleState() !== source.GetToggleState()) shot.ToggleAbility();
  }

  OnAttackRecord(event: ModifierAttackEvent): void {
    if (event.attacker !== this.GetParent()) return;
    if (this.firing?.target === event.target) {
      this.arrows[event.record] = { volley: this.firing.volley, split: true };
      return;
    }
    if (event.target.GetTeamNumber() === event.attacker.GetTeamNumber()) return;
    const ability = this.GetAbility();
    if (!ability || ability.GetLevel() <= 0) return;
    const magical = ability.GetToggleState();
    const damagePct = ability.GetSpecialValueFor(
      magical ? 'magical_damage_pct' : 'physical_damage_pct',
    );
    this.arrows[event.record] = {
      volley: { magical, damagePct, scepter: event.attacker.HasScepter() },
      split: false,
    };
  }

  OnAttack(event: ModifierAttackEvent): void {
    const parent = event.attacker;
    if (parent !== this.GetParent()) return;
    const arrow = this.arrows[event.record];
    if (!arrow || arrow.split) return;
    // The no-cooldown flag is only final at launch, not when the record is created.
    if (event.no_attack_cooldown) {
      delete this.arrows[event.record];
      return;
    }
    if (parent.PassivesDisabled()) return;
    const ability = this.GetAbility();
    if (!ability) return;
    const enemies = FindUnitsInRadius(
      parent.GetTeamNumber(),
      parent.GetAbsOrigin(),
      undefined,
      parent.Script_GetAttackRange() + ability.GetSpecialValueFor('split_shot_bonus_range'),
      UnitTargetTeam.ENEMY,
      UnitTargetType.HERO + UnitTargetType.BASIC,
      UnitTargetFlags.FOW_VISIBLE + UnitTargetFlags.NO_INVIS + UnitTargetFlags.MAGIC_IMMUNE_ENEMIES,
      FindOrder.CLOSEST,
      false,
    );
    const procs = arrow.volley.scepter;
    let remaining = ability.GetSpecialValueFor('arrow_count');
    for (const target of enemies) {
      if (target === event.target || target.IsAttackImmune()) continue;
      this.firing = { target, volley: arrow.volley };
      parent.PerformAttack(target, procs, procs, true, false, true, false, false);
      this.firing = undefined;
      if (--remaining <= 0) break;
    }
  }

  // Fate Roulette may see the record before our own OnAttackRecord runs.
  IsSplitAttack(record: number, target: CDOTA_BaseNPC): boolean {
    return this.arrows[record]?.split ?? this.firing?.target === target;
  }

  IsUnenhancedSplit(record: number): boolean {
    const arrow = this.arrows[record];
    return arrow !== undefined && arrow.split && !arrow.volley.scepter;
  }

  SkipsAttackConversion(record: number): boolean {
    return this.arrows[record]?.volley.magical === true || this.IsUnenhancedSplit(record);
  }

  GetModifierDamageOutgoing_Percentage(event: ModifierAttackEvent): number {
    const volley = this.arrows[event.record]?.volley;
    return volley && !volley.magical ? volley.damagePct - 100 : 0;
  }

  GetModifierTotalDamageOutgoing_Percentage(event: ModifierAttackEvent): number {
    if (event.damage_category !== DamageCategory.ATTACK || event.inflictor) return 0;
    const arrow = this.arrows[event.record];
    if (!arrow) return 0;
    // Secondary attacks without procs skip OnAttackLanded. Only hits reach damage calculation.
    arrow.impactDamage = event.original_damage;
    return arrow.volley.magical ? -100 : 0;
  }

  OnHealReceived(event: ModifierHealEvent): void {
    Lifesteal.OnMedusaHeal(this.GetParent(), event);
  }

  OnAttackRecordDestroy(event: ModifierAttackEvent): void {
    if (event.attacker !== this.GetParent()) return;
    const arrow = this.arrows[event.record];
    if (!arrow) return;
    delete this.arrows[event.record];
    // Resolve after the physical hit so a new petrification never amplifies its own arrow.
    if (arrow.impactDamage === undefined || !event.target || event.target.IsNull()) return;
    const { volley, impactDamage } = arrow;
    const ability = this.GetAbility();
    if (!ability) return;
    const target = event.target;
    const parent = event.attacker;
    if (volley.magical && impactDamage > 0 && target.IsAlive()) {
      Lifesteal.ApplyMedusaArrow({
        victim: target,
        attacker: parent,
        damage: (impactDamage * volley.damagePct) / 100,
        damage_type: DamageTypes.MAGICAL,
        damage_flags: DamageFlag.NO_SPELL_AMPLIFICATION,
        ability,
      });
    }
    if (volley.scepter) tryMedusaStone(parent, target, ability);
  }
}
