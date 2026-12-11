import { reloadable } from '../../utils/tstl-utils';

const ABILITY_NAME = 'luna_lunar_orbit';

/**
 * 环月冷却缩减到短于持续时间后可以在持续期内重复施放，原版会让旧飞刃的特效消失而伤害判定还在（issue #2526），
 * 所以把冷却抬到不短于持续时间，重复施放只能发生在飞刃结束之后
 */
@reloadable
export class LunarOrbitCooldown {
  constructor() {
    ListenToGameEvent('dota_player_used_ability', (keys) => this.onAbilityUsed(keys), this);
  }

  private onAbilityUsed(keys: GameEventProvidedProperties & DotaPlayerUsedAbilityEvent): void {
    if (keys.abilityname !== ABILITY_NAME) {
      return;
    }
    const caster = EntIndexToHScript(keys.caster_entindex) as CDOTA_BaseNPC | undefined;
    if (!caster) {
      return;
    }
    // 引擎在施法后才结算冷却，下一帧再读剩余冷却
    Timers.CreateTimer(0, () => {
      const ability = caster.IsNull() ? undefined : caster.FindAbilityByName(ABILITY_NAME);
      if (!ability) {
        return;
      }
      const duration = ability.GetSpecialValueFor('rotating_glaives_duration');
      if (ability.GetCooldownTimeRemaining() < duration) {
        ability.EndCooldown();
        ability.StartCooldown(duration);
      }
    });
  }
}
