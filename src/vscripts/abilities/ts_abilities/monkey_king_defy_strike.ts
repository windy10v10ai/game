import { ModifierEventHub } from '../../modules/modifier-event/modifier-event-hub';
import { BaseModifier, registerModifier } from '../../utils/dota_ts_adapter';

const BOUNDLESS_STRIKE = 'monkey_king_boundless_strike';
const DEFY_MODIFIER = 'modifier_monkey_king_defy';

/** 累计一次命中，达到阈值时清零并要求触发一次棒击 */
export function advanceAttackCount(
  count: number,
  attacksPerStrike: number,
): { count: number; trigger: boolean } {
  const next = count + 1;
  if (next >= attacksPerStrike) return { count: 0, trigger: true };
  return { count: next, trigger: false };
}

@registerModifier('abilities/ts_abilities/monkey_king_defy_strike')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_monkey_king_defy_strike extends BaseModifier {
  private attacksPerStrike = 4;
  private attackCount = 0;
  private readonly strikeState = { resolving: false };

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  AllowIllusionDuplicate(): boolean {
    return false;
  }

  OnCreated(): void {
    this.attacksPerStrike = this.GetAbility()?.GetSpecialValueFor('attacks_per_strike') ?? 4;
    if (!IsServer()) return;
    this.attackCount = 0;
    this.showCount();
    const parent = this.GetParent();
    ModifierEventHub.RegisterAttackLandedByAttacker(parent, this, (event) =>
      this.OnParentAttackLanded(event),
    );
  }

  OnRefresh(): void {
    this.OnCreated();
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    ModifierEventHub.UnregisterAttackLandedByAttacker(this.GetParent(), this);
  }

  OnParentAttackLanded(event: ModifierAttackEvent): void {
    const caster = this.GetParent();
    const target = event.target;
    if (
      event.attacker !== caster ||
      event.no_attack_cooldown ||
      this.strikeState.resolving ||
      !caster.IsAlive() ||
      !caster.HasModifier(DEFY_MODIFIER) ||
      !target ||
      target.IsNull() ||
      target.GetTeamNumber() === caster.GetTeamNumber()
    ) {
      return;
    }

    const strike = caster.FindAbilityByName(BOUNDLESS_STRIKE);
    if (!strike || strike.IsNull() || strike.IsHidden() || strike.GetLevel() === 0) return;

    const advanced = advanceAttackCount(this.attackCount, this.attacksPerStrike);
    this.attackCount = advanced.count;
    this.showCount();
    if (!advanced.trigger) return;

    const origin = caster.GetAbsOrigin();
    const position = target.GetAbsOrigin();
    const direction = Vector(position.x - origin.x, position.y - origin.y, 0);
    const state = this.strikeState;

    // The native strike can change attack buffs or kill targets during attack resolution.
    Timers.CreateTimer(0, () => {
      if (
        caster.IsNull() ||
        !caster.IsAlive() ||
        strike.IsNull() ||
        strike.IsHidden() ||
        strike.GetLevel() === 0 ||
        caster.FindAbilityByName(BOUNDLESS_STRIKE) !== strike
      ) {
        return;
      }

      state.resolving = true;
      strikeAt(caster, strike, position, direction);
      state.resolving = false;
    });
  }

  // 进度显示在可见的斗战胜佛 buff 层数上，避免多出一个图标
  private showCount(): void {
    this.GetParent().FindModifierByName(DEFY_MODIFIER)?.SetStackCount(this.attackCount);
  }
}

function strikeAt(
  caster: CDOTA_BaseNPC,
  strike: CDOTABaseAbility,
  position: Vector,
  direction: Vector,
): void {
  const facing = caster.GetForwardVector();
  const cursor = caster.GetCursorPosition();
  const altCast = strike.GetAltCastState();

  const [ok, error] = pcall(() => {
    // Boundless Strike reads the caster's facing even with a valid cursor position.
    if (direction.Length2D() > 0) caster.SetForwardVector(direction.Normalized());
    caster.SetCursorPosition(position);
    if (altCast) strike.SetAltCastState(false);
    strike.OnSpellStart();
  });
  if (altCast && !strike.IsNull()) strike.SetAltCastState(true);
  if (!caster.IsNull()) {
    caster.SetCursorPosition(cursor);
    caster.SetForwardVector(facing);
  }

  if (!ok) print(`[monkey-king-defy] Boundless Strike failed: ${error}`);
}
