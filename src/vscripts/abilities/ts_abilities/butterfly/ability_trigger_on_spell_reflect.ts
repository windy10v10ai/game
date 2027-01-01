import { ModifierEventHub } from '../../../modules/modifier-event/modifier-event-hub';
import { registerAbility, registerModifier } from '../../../utils/dota_ts_adapter';
import { butterflyChainGuard } from './butterfly-cast';
import { ReflectWindows } from './butterfly-logic';
import { ButterflyPassiveAbility, ButterflyPassiveModifier } from './butterfly-passive';

/**
 * 蝴蝶效应·绿莲：敌人对你施放指向性技能时掷一次，掷中就把这次施法打来的伤害反弹给施法者，
 * 再有概率免费释放一个已学技能，优先瞄准该施法者。
 */

// 即时技能的伤害常有短暂延迟，窗口要盖住；持续伤害只反弹开头几跳
const REFLECT_WINDOW_SECONDS = 1;
const REFLECT_PARTICLE = 'particles/units/heroes/hero_antimage/antimage_spellshield_reflect.vpcf';
const REFLECT_SOUND = 'Hero_Antimage.SpellShield.Reflect';

@registerAbility('ability_trigger_on_spell_reflect')
export class AbilityTriggerOnSpellReflect extends ButterflyPassiveAbility {
  GetIntrinsicModifierName(): string {
    return modifier_trigger_on_spell_reflect.name;
  }
}

@registerModifier('abilities/ts_abilities/butterfly/ability_trigger_on_spell_reflect')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_trigger_on_spell_reflect extends ButterflyPassiveModifier {
  private readonly reflectWindows = new ReflectWindows<CDOTA_BaseNPC>();

  // 引擎只在指向性技能落到本单位、判断能否吸收时询问，借这个时机得知「谁对我放了什么」
  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.ABSORB_SPELL];
  }

  OnCreated(): void {
    if (!IsServer()) return;
    ModifierEventHub.RegisterDamageByVictim(this.GetParent(), this, (event) =>
      this.onDamaged(event),
    );
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    ModifierEventHub.UnregisterDamageByVictim(this.GetParent(), this);
  }

  /** 只观察不吸收，技能照常生效。 */
  GetAbsorbSpell(event: ModifierAbilityEvent): 0 | 1 {
    if (IsServer()) this.onTargetedBySpell(event.ability);
    return 0;
  }

  private onTargetedBySpell(spell: CDOTABaseAbility | undefined): void {
    if (spell === undefined || spell.IsNull()) return;
    const caster = spell.GetCaster();
    const parent = this.GetParent();
    if (caster === undefined || caster.IsNull()) return;
    if (caster.GetTeamNumber() === parent.GetTeamNumber()) return;
    if (butterflyChainGuard.isGuarded(caster.GetEntityIndex(), GameRules.GetGameTime())) return;
    if (!this.isActive() || !this.isInternalCooldownReady()) return;

    const now = GameRules.GetGameTime();
    const spellId = spell.GetEntityIndex();
    if (!this.reflectWindows.beginRoll(spellId, now)) return;
    const reflectChance = this.butterflyAbility().GetSpecialValueFor('reflect_chance');
    if (!RollPseudoRandomPercentage(reflectChance, PseudoRandom.CUSTOM_GAME_7, parent)) return;

    this.reflectWindows.open(spellId, caster, now, REFLECT_WINDOW_SECONDS);
    if (IsInToolsMode()) {
      print(
        `[Butterfly] ${this.butterflyAbility().GetAbilityName()} reflect_window spell=${spell.GetAbilityName()} caster=${caster.GetUnitName()}`,
      );
    }
  }

  private onDamaged(event: ModifierInstanceEvent): void {
    const inflictor = event.inflictor;
    if (inflictor === undefined || inflictor.IsNull()) return;
    if ((event.damage_flags & DamageFlag.REFLECTION) !== 0) return;
    const caster = this.reflectWindows.sourceFor(
      inflictor.GetEntityIndex(),
      GameRules.GetGameTime(),
    );
    if (caster === undefined || caster.IsNull() || !caster.IsAlive()) return;
    if (!this.isActive()) return;

    const parent = this.GetParent();
    const ability = this.butterflyAbility();
    const damage = (event.original_damage * ability.GetSpecialValueFor('reflect_damage_pct')) / 100;
    ApplyDamage({
      victim: caster,
      attacker: parent,
      damage,
      damage_type: event.damage_type,
      damage_flags: DamageFlag.REFLECTION,
      ability,
    });
    this.playReflectEffect(parent, caster);
    // 先反弹成功，才有机会免费施放；不在伤害回调里直接施法，下一帧再放
    if (this.reflectWindows.markReflected(inflictor.GetEntityIndex())) {
      this.tryTrigger(
        { label: inflictor.GetAbilityName(), unit: caster },
        { castDelay: FrameTime() },
      );
    }
    if (IsInToolsMode()) {
      print(
        `[Butterfly] ${ability.GetAbilityName()} reflect spell=${inflictor.GetAbilityName()} damage=${Math.floor(damage)} to=${caster.GetUnitName()}`,
      );
    }
  }

  private playReflectEffect(parent: CDOTA_BaseNPC, caster: CDOTA_BaseNPC): void {
    const particle = ParticleManager.CreateParticle(
      REFLECT_PARTICLE,
      ParticleAttachment.CUSTOMORIGIN,
      undefined,
    );
    ParticleManager.SetParticleControl(particle, 0, parent.GetAbsOrigin());
    ParticleManager.SetParticleControl(particle, 1, caster.GetAbsOrigin());
    ParticleManager.ReleaseParticleIndex(particle);
    EmitSoundOn(REFLECT_SOUND, parent);
  }

  protected getPseudoRandomChannels(): [PseudoRandom, PseudoRandom] {
    return [PseudoRandom.CUSTOM_GAME_8, PseudoRandom.CUSTOM_GAME_9];
  }
}
