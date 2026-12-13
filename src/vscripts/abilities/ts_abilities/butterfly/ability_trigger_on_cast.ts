import { HasAbilityBehavior, GetAbilityBehaviorBits } from '../../../ai/action/cast-condition';
import { registerAbility, registerModifier } from '../../../utils/dota_ts_adapter';
import { RED_TRIGGER_EXCLUDED_ABILITIES } from './butterfly-blacklist';
import { InternalCooldown } from './butterfly-logic';
import { ButterflyPassiveAbility, ButterflyPassiveModifier } from './butterfly-passive';

/** 蝴蝶效应·红魔：施放技能后有概率免费再释放一个已学技能，优先瞄准刚才的施法目标。 */

// 一次施法会连带多个施放事件（多段技能、联动技能），短时间内只算一次
const CAST_EVENT_DEBOUNCE_SECONDS = 0.5;
// 等原技能出手、持续施法结束后再掷骰，免费施放不打断原技能
const ROLL_DELAY_SECONDS = 0.2;
const CAST_DELAY_SECONDS = 0.5;

@registerAbility('ability_trigger_on_cast')
export class AbilityTriggerOnCast extends ButterflyPassiveAbility {
  GetIntrinsicModifierName(): string {
    return modifier_trigger_on_cast.name;
  }
}

@registerModifier('abilities/ts_abilities/butterfly/ability_trigger_on_cast')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_trigger_on_cast extends ButterflyPassiveModifier {
  private readonly castEventDebounce = new InternalCooldown();

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.ON_ABILITY_EXECUTED];
  }

  OnAbilityExecuted(event: ModifierAbilityEvent): void {
    if (!IsServer()) return;
    const parent = this.GetParent();
    if (event.unit !== parent) return;
    const executed = event.ability;
    if (executed === undefined || !this.countsAsCast(executed)) return;
    if (!this.canTrigger()) return;

    const now = GameRules.GetGameTime();
    if (!this.castEventDebounce.isReady(now)) return;
    this.castEventDebounce.start(now, CAST_EVENT_DEBOUNCE_SECONDS);

    const behavior = GetAbilityBehaviorBits(executed);
    const isChannelled = HasAbilityBehavior(behavior, AbilityBehavior.CHANNELLED);
    const delay = ROLL_DELAY_SECONDS + (isChannelled ? executed.GetChannelTime() : 0);
    const trigger = {
      label: executed.GetAbilityName(),
      unit: event.target,
      point: this.getCastPoint(executed, behavior),
    };
    Timers.CreateTimer(delay, () => {
      if (this.IsNull() || parent.IsChanneling()) return;
      this.tryTrigger(trigger, { castDelay: CAST_DELAY_SECONDS });
    });
  }

  protected isBlockedAtCast(hero: CDOTA_BaseNPC): boolean {
    return hero.IsStunned() || hero.IsSilenced();
  }

  protected getPseudoRandomChannels(): [PseudoRandom, PseudoRandom] {
    return [PseudoRandom.CUSTOM_GAME_3, PseudoRandom.CUSTOM_GAME_4];
  }

  private countsAsCast(ability: CDOTABaseAbility): boolean {
    if (ability.IsItem() || ability.IsPassive() || ability.IsHidden()) return false;
    if (RED_TRIGGER_EXCLUDED_ABILITIES.has(ability.GetAbilityName())) return false;
    // 多重施法连放出的后续几次不算新的施法
    const multicast = (ability as unknown as { multicast?: number }).multicast;
    return multicast === undefined || multicast <= 1;
  }

  private getCastPoint(ability: CDOTABaseAbility, behavior: number): Vector | undefined {
    if (
      !HasAbilityBehavior(behavior, AbilityBehavior.POINT) &&
      !HasAbilityBehavior(behavior, AbilityBehavior.AOE)
    ) {
      return undefined;
    }
    const point = ability.GetCursorPosition();
    return point.Length2D() > 0 ? point : undefined;
  }
}
