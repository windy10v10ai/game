import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../../utils/dota_ts_adapter';
import {
  ButterflyTrigger,
  collectCastableAbilities,
  collectOffensiveItems,
  findNearestEnemy,
  freeCast,
  FreeCastResult,
} from './butterfly-cast';
import { rotateAfter } from './butterfly-logic';

/** 蝴蝶效应·紫啸：开启后一段时间内轮流对身边的敌人免费施放已学技能与攻击类物品，期间技能冷却缩短。 */
@registerAbility('ability_trigger_on_active')
export class AbilityTriggerOnActive extends BaseAbility {
  OnSpellStart(): void {
    const caster = this.GetCaster();
    caster.AddNewModifier(caster, this, modifier_trigger_on_active.name, {
      duration: this.GetSpecialValueFor('duration'),
    });
    EmitSoundOn('goku.3', caster);
    EmitSoundOn('Hero_OgreMagi.Fireblast.x3', caster);
    EmitSoundOn('Hero_Silencer.Curse.Cast', caster);
  }
}

@registerModifier('abilities/ts_abilities/butterfly/ability_trigger_on_active')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_trigger_on_active extends BaseModifier {
  private cooldownReduction = 0;
  private lastCastId: EntityIndex | undefined;

  IsPurgable(): boolean {
    return false;
  }

  // 冷却缩短只在开启期间生效，buff 随窗口结束移除，不常驻
  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.COOLDOWN_PERCENTAGE];
  }

  OnCreated(): void {
    this.refreshValues();
    if (!IsServer()) return;
    const ability = this.GetAbility();
    if (ability === undefined) return;
    this.StartIntervalThink(ability.GetSpecialValueFor('cast_interval'));
  }

  OnRefresh(): void {
    this.refreshValues();
  }

  GetModifierPercentageCooldown(): number {
    return this.cooldownReduction;
  }

  GetEffectName(): string {
    return 'particles/units/heroes/hero_invoker/invoker_wex_instance.vpcf';
  }

  GetEffectAttachType(): ParticleAttachment {
    return ParticleAttachment.ABSORIGIN_FOLLOW;
  }

  OnIntervalThink(): void {
    const hero = this.GetParent();
    const butterfly = this.GetAbility();
    if (butterfly === undefined || butterfly.IsNull()) return;
    // 不打断玩家自己的持续施法
    if (!hero.IsAlive() || hero.IsStunned() || hero.IsChanneling()) return;
    const nearest = findNearestEnemy(hero);
    if (nearest === undefined) return;

    const candidates: CDOTABaseAbility[] = [];
    if (!hero.IsSilenced()) {
      const castable = collectCastableAbilities(hero, butterfly);
      candidates.push(...castable.basic, ...castable.ultimate);
    }
    if (!hero.IsMuted()) candidates.push(...collectOffensiveItems(hero));

    // 施法距离内没有敌人时，点目标技能朝最近的敌人方向放
    const trigger: ButterflyTrigger = { label: 'active', point: nearest.GetAbsOrigin() };
    const ordered = rotateAfter(candidates, (c) => c.GetEntityIndex(), this.lastCastId);
    for (const candidate of ordered) {
      const result = freeCast(hero, candidate, trigger);
      if (result === undefined) continue;
      this.lastCastId = candidate.GetEntityIndex();
      this.logCast(butterfly, trigger, result);
      return;
    }
  }

  /** 客户端显示冷却与 buff 说明时也要读冷却缩短，在服务端判断之前缓存。 */
  private refreshValues(): void {
    const ability = this.GetAbility();
    if (ability === undefined) return;
    this.cooldownReduction = ability.GetSpecialValueFor('cd_reduction');
  }

  private logCast(
    butterfly: CDOTABaseAbility,
    trigger: ButterflyTrigger,
    result: FreeCastResult,
  ): void {
    if (!IsInToolsMode()) return;
    print(
      `[Butterfly] ${butterfly.GetAbilityName()} trigger=${trigger.label} cast=${result.ability.GetAbilityName()} target=${result.targetName} depth=${result.chainDepth}`,
    );
  }
}
