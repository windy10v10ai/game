import { ModifierEventHub } from '../../../modules/modifier-event/modifier-event-hub';
import { registerAbility, registerModifier } from '../../../utils/dota_ts_adapter';
import { isInAttackBurst } from './butterfly-cast';
import { ButterflyPassiveAbility, ButterflyPassiveModifier } from './butterfly-passive';

/** 蝴蝶效应·蓝武：普攻命中时有概率免费释放一个已学技能，优先瞄准正在攻击的目标。 */
@registerAbility('ability_trigger_learned_skills')
export class AbilityTriggerLearnedSkills extends ButterflyPassiveAbility {
  GetIntrinsicModifierName(): string {
    return modifier_trigger_learned_skills.name;
  }
}

@registerModifier('abilities/ts_abilities/butterfly/ability_trigger_learned_skills')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_trigger_learned_skills extends ButterflyPassiveModifier {
  OnCreated(): void {
    if (!IsServer()) return;
    ModifierEventHub.RegisterAttackLandedByAttacker(this.GetParent(), this, (event) =>
      this.onAttackLanded(event),
    );
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    ModifierEventHub.UnregisterAttackLandedByAttacker(this.GetParent(), this);
  }

  private onAttackLanded(event: ModifierAttackEvent): void {
    const target = event.target;
    if (target.IsNull() || target.IsBuilding()) return;
    // 梦境缠绕（Puck 神杖）的攻击带着技能来源，不算普攻
    if (event.inflictor?.GetAbilityName() === 'puck_dream_coil') return;
    if (isInAttackBurst(event.attacker)) return;
    this.tryTrigger({ label: 'attack', unit: target });
  }

  protected getPseudoRandomChannels(): [PseudoRandom, PseudoRandom] {
    return [PseudoRandom.CUSTOM_GAME_1, PseudoRandom.CUSTOM_GAME_2];
  }
}
