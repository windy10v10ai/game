import { registerAbility, registerModifier } from '../../../utils/dota_ts_adapter';
import { isInAttackBurst } from './butterfly-cast';
import { moveMultiplier, MoveTracker } from './butterfly-logic';
import { ButterflyPassiveAbility, ButterflyPassiveModifier } from './butterfly-passive';

/** 蝴蝶效应·橙影：移动时按跑过的距离掷概率，免费释放一个已学技能。 */
@registerAbility('ability_trigger_on_move')
export class AbilityTriggerOnMove extends ButterflyPassiveAbility {
  GetIntrinsicModifierName(): string {
    return modifier_trigger_on_move.name;
  }
}

@registerModifier('abilities/ts_abilities/butterfly/ability_trigger_on_move')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_trigger_on_move extends ButterflyPassiveModifier {
  private readonly tracker = new MoveTracker();

  OnCreated(): void {
    if (!IsServer()) return;
    this.StartIntervalThink(this.butterflyAbility().GetSpecialValueFor('check_interval'));
  }

  OnIntervalThink(): void {
    // 不能触发时照样记下位置，死亡、复活、被禁用期间的位移不攒到下一次；
    // 连续攻击技能的跳跃与回位同理，不算跑过的距离
    const hero = this.GetParent();
    const eligible = this.canTrigger() && !isInAttackBurst(hero);
    const distance = this.tracker.step(hero.GetAbsOrigin(), eligible);
    const multiplier = moveMultiplier(
      distance,
      this.butterflyAbility().GetSpecialValueFor('base_distance'),
    );
    if (multiplier <= 0) return;
    this.tryTrigger({ label: 'move' }, { chanceMultiplier: multiplier });
  }

  protected getPseudoRandomChannels(): [PseudoRandom, PseudoRandom] {
    return [PseudoRandom.CUSTOM_GAME_5, PseudoRandom.CUSTOM_GAME_6];
  }
}
