import { ModifierEventHub } from '../../modules/modifier-event/modifier-event-hub';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';
import { calculateWispTetherDamageShare } from './wisp-awaken-logic';

const TETHER_ABILITY = 'wisp_tether';
const TETHER_MODIFIER = 'modifier_wisp_tether';
const TETHER_HASTE_MODIFIER = 'modifier_wisp_tether_haste';
const SYNC_INTERVAL = 0.1;

/** 小精灵 羁绊觉醒 */
@registerAbility('special_bonus_unique_wisp_upgrade')
export class SpecialBonusUniqueWispUpgrade extends BaseAbility {
  GetIntrinsicModifierName(): string {
    return modifier_special_bonus_unique_wisp_upgrade.name;
  }
}

abstract class WispAwakenModifier extends BaseModifier {
  IsHidden(): boolean {
    return false;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  IsBuff(): boolean {
    return true;
  }

  GetTexture(): string {
    return TETHER_ABILITY;
  }
}

/** 觉醒常驻图标，羁绊连接期间驱动移速跟随和伤害分担 */
@registerModifier('abilities/ts_abilities/special_bonus_unique_wisp_upgrade')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_special_bonus_unique_wisp_upgrade extends WispAwakenModifier {
  private target?: CDOTA_BaseNPC;
  private targetIndex?: EntityIndex;
  private damageReductionPct = 0;
  private damageSharePct = 0;
  private regenBonusPct = 0;
  DeclareFunctions(): ModifierFunction[] {
    return [
      ModifierFunction.ON_ABILITY_FULLY_CAST,
      ModifierFunction.TOOLTIP,
      ModifierFunction.TOOLTIP2,
    ];
  }

  OnTooltip(): number {
    return this.damageReductionPct;
  }

  OnTooltip2(): number {
    return this.regenBonusPct;
  }

  OnCreated(): void {
    const ability = this.GetAbility();
    if (!ability) return;
    this.damageReductionPct = ability.GetSpecialValueFor('damage_reduction_pct');
    this.damageSharePct = ability.GetSpecialValueFor('damage_share_pct');
    this.regenBonusPct = ability.GetSpecialValueFor('tether_regen_bonus_pct');
  }

  OnDestroy(): void {
    if (IsServer()) this.detach();
  }

  OnAbilityFullyCast(event: ModifierAbilityEvent): void {
    if (
      !IsServer() ||
      event.unit !== this.GetParent() ||
      event.ability.GetAbilityName() !== TETHER_ABILITY
    )
      return;
    const target = event.target ?? event.ability.GetCursorTarget();
    if (target && !target.IsNull() && target !== this.GetParent()) this.attach(target);
  }

  OnIntervalThink(): void {
    if (!IsServer()) return;
    const target = this.target;
    const parent = this.GetParent();
    if (
      !target ||
      target.IsNull() ||
      !target.IsAlive() ||
      !parent.IsAlive() ||
      !parent.HasModifier(TETHER_MODIFIER) ||
      !target.HasModifier(TETHER_HASTE_MODIFIER)
    ) {
      this.detach();
      return;
    }
    const ability = this.GetAbility();
    if (ability) this.ensureTetherModifier(target, ability);
    this.syncSpeed(parent, target);
  }

  private attach(target: CDOTA_BaseNPC): void {
    if (this.target === target) return;
    this.detach();
    const ability = this.GetAbility();
    if (!ability) return;
    this.target = target;
    this.targetIndex = target.entindex();
    this.ensureTetherModifier(target, ability);
    ModifierEventHub.RegisterDamageByVictim(target, this, (event) =>
      this.onTargetTakeDamage(event),
    );
    this.StartIntervalThink(SYNC_INTERVAL);
  }

  private ensureTetherModifier(target: CDOTA_BaseNPC, ability: CDOTABaseAbility): void {
    const modifierName = modifier_special_bonus_unique_wisp_upgrade_tether.name;
    if (target.HasModifier(modifierName)) return;
    target.AddNewModifier(this.GetParent(), ability, modifierName, {});
  }

  private detach(): void {
    const target = this.target;
    const targetIndex = this.targetIndex;
    this.target = undefined;
    this.targetIndex = undefined;
    this.StartIntervalThink(-1);
    const parent = this.GetParent();
    parent
      .FindModifierByNameAndCaster(
        modifier_special_bonus_unique_wisp_upgrade_movespeed.name,
        parent,
      )
      ?.Destroy();
    if (target && !target.IsNull()) {
      ModifierEventHub.UnregisterDamageByVictim(target, this);
      target
        .FindModifierByNameAndCaster(modifier_special_bonus_unique_wisp_upgrade_tether.name, parent)
        ?.Destroy();
    } else if (targetIndex !== undefined) {
      ModifierEventHub.UnregisterDamageByVictimIndex(targetIndex, this);
    }
  }

  private syncSpeed(parent: CDOTA_BaseNPC, target: CDOTA_BaseNPC): void {
    const ability = this.GetAbility();
    if (!ability) return;
    const speed = Math.round(target.GetIdealSpeed());
    const followName = modifier_special_bonus_unique_wisp_upgrade_movespeed.name;
    const follow = parent.FindModifierByNameAndCaster(followName, parent);
    if (
      target.HasModifier(followName) ||
      speed <= ability.GetSpecialValueFor('move_speed_follow_threshold')
    ) {
      if (follow) follow.Destroy();
      return;
    }
    if (follow) follow.SetStackCount(speed);
    else parent.AddNewModifier(parent, ability, followName, {}).SetStackCount(speed);
  }

  private onTargetTakeDamage(event: ModifierInstanceEvent): void {
    if (!IsServer() || !this.isShareable(event)) return;
    const share = calculateWispTetherDamageShare(
      event.damage,
      this.damageReductionPct,
      this.damageSharePct,
    );
    if (share <= 0) return;
    ApplyDamage({
      victim: this.GetParent(),
      attacker: event.attacker,
      damage: share,
      damage_type: DamageTypes.PURE,
      damage_flags:
        DamageFlag.NON_LETHAL |
        DamageFlag.NO_SPELL_AMPLIFICATION |
        DamageFlag.NO_REFLECTION |
        DamageFlag.REFLECTION |
        DamageFlag.NO_DAMAGE_MULTIPLIERS,
      ability: this.GetAbility(),
    });
  }

  private isShareable(event: ModifierInstanceEvent): boolean {
    const target = this.target;
    const attacker = event.attacker;
    if (
      !target ||
      target.IsNull() ||
      event.unit !== target ||
      !attacker ||
      attacker.IsNull() ||
      !this.GetParent().IsAlive()
    )
      return false;
    if (attacker === target || attacker.GetTeamNumber() === target.GetTeamNumber()) return false;
    return (event.damage_flags & (DamageFlag.HPLOSS | DamageFlag.REFLECTION)) === 0;
  }
}

/** 被连接的队友状态：减伤与图标 */
@registerModifier('abilities/ts_abilities/special_bonus_unique_wisp_upgrade')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_special_bonus_unique_wisp_upgrade_tether extends WispAwakenModifier {
  private damageReductionPct = 0;
  RemoveOnDeath(): boolean {
    return true;
  }

  OnCreated(): void {
    this.damageReductionPct = this.GetAbility()?.GetSpecialValueFor('damage_reduction_pct') ?? 0;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.INCOMING_DAMAGE_PERCENTAGE, ModifierFunction.TOOLTIP];
  }

  OnTooltip(): number {
    return this.damageReductionPct;
  }

  GetModifierIncomingDamage_Percentage(): number {
    return -this.damageReductionPct;
  }
}

/** 羁绊期间把艾欧移速固定为队友移速，并忽略移速上限 */
@registerModifier('abilities/ts_abilities/special_bonus_unique_wisp_upgrade')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_special_bonus_unique_wisp_upgrade_movespeed extends WispAwakenModifier {
  IsHidden(): boolean {
    return true;
  }

  RemoveOnDeath(): boolean {
    return true;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.MOVESPEED_ABSOLUTE, ModifierFunction.IGNORE_MOVESPEED_LIMIT];
  }

  GetModifierMoveSpeed_Absolute(): number {
    return this.GetStackCount();
  }

  GetModifierIgnoreMovespeedLimit(): 0 | 1 {
    return 1;
  }
}
