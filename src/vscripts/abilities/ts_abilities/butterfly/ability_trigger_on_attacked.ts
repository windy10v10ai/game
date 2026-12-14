import { ModifierEventHub } from '../../../modules/modifier-event/modifier-event-hub';
import { registerAbility, registerModifier } from '../../../utils/dota_ts_adapter';
import { isInAttackBurst } from './butterfly-cast';
import { ButterflyPassiveAbility, ButterflyPassiveModifier } from './butterfly-passive';

/** 蝴蝶效应·金身：被普攻命中时有概率免费释放一个已学技能，优先瞄准攻击者。 */
@registerAbility('ability_trigger_on_attacked')
export class AbilityTriggerOnAttacked extends ButterflyPassiveAbility {
  GetIntrinsicModifierName(): string {
    return modifier_trigger_on_attacked.name;
  }
}

@registerModifier('abilities/ts_abilities/butterfly/ability_trigger_on_attacked')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_trigger_on_attacked extends ButterflyPassiveModifier {
  OnCreated(): void {
    if (!IsServer()) return;
    ModifierEventHub.RegisterAttackLandedByTarget(this.GetParent(), this, (event) =>
      this.onAttacked(event),
    );
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    ModifierEventHub.UnregisterAttackLandedByTarget(this.GetParent(), this);
  }

  private onAttacked(event: ModifierAttackEvent): void {
    const attacker = event.attacker;
    if (attacker.IsNull() || attacker.IsBuilding()) return;
    if (isInAttackBurst(attacker)) return;
    this.tryTrigger({ label: 'attacked', unit: attacker });
  }

  // 自定义伪随机通道只有 9 条，借一条只在德鲁伊熊灵身上掷的原版通道，英雄身上不会用到
  protected getPseudoRandomChannels(): [PseudoRandom, PseudoRandom] {
    return [PseudoRandom.CUSTOM_GENERIC, PseudoRandom.LONE_DRUID_ENTANGLE];
  }
}
