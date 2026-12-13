import { BaseAbility, BaseModifier } from '../../../utils/dota_ts_adapter';
import {
  butterflyChainGuard,
  ButterflyTrigger,
  collectCastableAbilities,
  freeCast,
  FreeCastResult,
} from './butterfly-cast';
import { InternalCooldown, pickTier, scaleChance } from './butterfly-logic';

/** 被动蝴蝶的共用骨架：子类只决定监听哪个事件、触发来源是谁。 */

const TRIGGER_SOUND = 'Hero_OgreMagi.Fireblast.x1';
const TRIGGER_PARTICLE =
  'particles/econ/items/ogre_magi/ogre_magi_jackpot/ogre_magi_jackpot_multicast.vpcf';

export abstract class ButterflyPassiveAbility extends BaseAbility {
  abstract GetIntrinsicModifierName(): string;
}

export interface ButterflyRollOptions {
  /** 橙影按位移放大概率。 */
  chanceMultiplier?: number;
  /** 掷中后隔多久再挑技能施放，挑选在施放那一刻进行。 */
  castDelay?: number;
}

export abstract class ButterflyPassiveModifier extends BaseModifier {
  private readonly internalCooldown = new InternalCooldown();

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  IsPermanent(): boolean {
    return true;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  /** 只在 canTrigger 通过后或技能存续期间的回调里调用。 */
  protected butterflyAbility(): CDOTABaseAbility {
    return this.GetAbility() as CDOTABaseAbility;
  }

  /** 终极、普通两档各用一条伪随机通道，各蝴蝶互不共用。 */
  protected abstract getPseudoRandomChannels(): [PseudoRandom, PseudoRandom];

  /** 延迟施放的蝴蝶在施放那一刻放弃施放的条件。 */
  protected isBlockedAtCast(_hero: CDOTA_BaseNPC): boolean {
    return false;
  }

  /** 被动此刻是否生效：已学、存活、未被破坏、不是幻象。 */
  protected isActive(): boolean {
    const ability = this.GetAbility();
    if (ability === undefined || ability.IsNull() || ability.GetLevel() <= 0) return false;
    const parent = this.GetParent();
    if (!parent.IsAlive() || parent.PassivesDisabled()) return false;
    return !parent.IsIllusion() && parent.IsRealHero();
  }

  /** 英雄此刻能否触发蝴蝶，不含内置冷却。 */
  protected canTrigger(): boolean {
    if (!this.isActive()) return false;
    const heroId = this.GetParent().GetEntityIndex();
    return !butterflyChainGuard.isGuarded(heroId, GameRules.GetGameTime());
  }

  protected isInternalCooldownReady(): boolean {
    return this.internalCooldown.isReady(GameRules.GetGameTime());
  }

  protected tryTrigger(trigger: ButterflyTrigger, options: ButterflyRollOptions = {}): void {
    if (!this.canTrigger() || !this.isInternalCooldownReady()) return;

    const ability = this.butterflyAbility();
    const parent = this.GetParent();
    const multiplier = options.chanceMultiplier ?? 1;
    const [ultimateChannel, basicChannel] = this.getPseudoRandomChannels();
    const rolledUltimate = RollPseudoRandomPercentage(
      scaleChance(ability.GetSpecialValueFor('ultimate_trigger_chance'), multiplier),
      ultimateChannel,
      parent,
    );
    const rolledBasic = RollPseudoRandomPercentage(
      scaleChance(ability.GetSpecialValueFor('basic_trigger_chance'), multiplier),
      basicChannel,
      parent,
    );
    if (!rolledUltimate && !rolledBasic) return;

    const castDelay = options.castDelay ?? 0;
    if (castDelay <= 0) {
      this.castRandomAbility(trigger, rolledUltimate, rolledBasic);
      return;
    }
    Timers.CreateTimer(castDelay, () => {
      if (this.IsNull() || !this.canTrigger() || !this.isInternalCooldownReady()) return;
      this.castRandomAbility(trigger, rolledUltimate, rolledBasic);
    });
  }

  private castRandomAbility(
    trigger: ButterflyTrigger,
    rolledUltimate: boolean,
    rolledBasic: boolean,
  ): void {
    const parent = this.GetParent();
    if (this.isBlockedAtCast(parent)) return;

    const ability = this.butterflyAbility();
    const castable = collectCastableAbilities(parent, ability);
    const tier = pickTier(
      rolledUltimate,
      rolledBasic,
      castable.ultimate.length,
      castable.basic.length,
    );
    if (tier === undefined) return;
    const pool = castable[tier];
    const picked = pool[RandomInt(0, pool.length - 1)];

    const result = freeCast(parent, picked, trigger);
    if (result === undefined) return;

    this.internalCooldown.start(GameRules.GetGameTime(), this.getInternalCooldown());
    this.playTriggerEffect(parent);
    this.logTrigger(trigger, result);
  }

  /** 触发成功后的内置冷却，KV 没写 cooldown_duration 时为 0。 */
  private getInternalCooldown(): number {
    return this.butterflyAbility().GetSpecialValueFor('cooldown_duration');
  }

  protected playTriggerEffect(hero: CDOTA_BaseNPC): void {
    EmitSoundOn(TRIGGER_SOUND, hero);
    const particle = ParticleManager.CreateParticle(
      TRIGGER_PARTICLE,
      ParticleAttachment.OVERHEAD_FOLLOW,
      hero,
    );
    ParticleManager.SetParticleControl(particle, 1, Vector(1, 1, 1));
    ParticleManager.ReleaseParticleIndex(particle);
  }

  private logTrigger(trigger: ButterflyTrigger, result: FreeCastResult): void {
    if (!IsInToolsMode()) return;
    print(
      `[Butterfly] ${this.butterflyAbility().GetAbilityName()} trigger=${trigger.label} cast=${result.ability.GetAbilityName()} target=${result.targetName} depth=${result.chainDepth}`,
    );
  }
}
