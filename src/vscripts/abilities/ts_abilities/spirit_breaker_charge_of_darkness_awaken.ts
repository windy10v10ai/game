import { modifier_spirit_breaker_awaken_boots } from './modifier_spirit_breaker_awaken_boots';
import { activeCharges } from '../../modules/filter/charge-redirect';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';
import { applyAwakenMagicImmunity } from './shared/awaken-magic-immunity';
import { getChargeBoundaryPoint } from './shared/charge-boundary';

const NATIVE = 'spirit_breaker_charge_of_darkness';
const NATIVE_CHARGE = 'modifier_spirit_breaker_charge_of_darkness';
const WRAPPER = 'spirit_breaker_charge_of_darkness_awaken';
const STOP = 'spirit_breaker_charge_of_darkness_stop';
const ARRIVE_RADIUS = 100;
// Keep the native target past the finish line so its impact cannot stop the hero early.
const GUIDE_LEAD = 512;
const THINK_INTERVAL = 0.1;
// Must outlast several think intervals so a late tick never leaves a gap in the immunity.
const IMMUNITY_WINDOW = 0.5;
const IMMUNITY_SLACK = 0.1;

@registerAbility(WRAPPER)
export class SpiritBreakerChargeOfDarknessAwaken extends BaseAbility {
  // The shell stays level 0 until Charge is learned and intrinsic modifiers need a level,
  // so the boots buff is attached next frame to show from the moment of awakening.
  Spawn(): void {
    if (!IsServer()) return;
    this.SetContextThink(
      'attach_awaken_modifier',
      () => {
        const caster = this.GetCaster();
        if (caster && !caster.HasModifier(modifier_spirit_breaker_awaken_boots.name)) {
          caster.AddNewModifier(caster, this, modifier_spirit_breaker_awaken_boots.name, {});
        }
        return undefined;
      },
      FrameTime(),
    );
  }

  // Stat recalculation runs whenever equipment changes, but before a newly added item takes effect,
  // so the count is refreshed one frame later; reusing the think name merges bursts into one.
  OnHeroCalculateStatBonus(): void {
    if (!IsServer()) return;
    this.SetContextThink(
      'recalculate_boots',
      () => {
        const modifier = this.GetCaster().FindModifierByName(
          modifier_spirit_breaker_awaken_boots.name,
        ) as modifier_spirit_breaker_awaken_boots | undefined;
        modifier?.Recalculate();
        return undefined;
      },
      FrameTime(),
    );
  }

  OnUpgrade(): void {
    if (IsServer()) this.GetCaster().FindAbilityByName(NATIVE)?.SetLevel(this.GetLevel());
  }

  OnAbilityPhaseStart(): boolean {
    const caster = this.GetCaster();
    return (
      !caster.HasModifier(NATIVE_CHARGE) &&
      !caster.HasModifier(modifier_spirit_breaker_awaken_charge.name)
    );
  }

  OnSpellStart(): void {
    const caster = this.GetCaster();
    const native = caster.FindAbilityByName(NATIVE);
    if (!native) return;
    const session = modifier_spirit_breaker_awaken_charge.apply(caster, caster, this);
    session.begin(native, this.GetCursorTarget(), this.GetCursorPosition());
  }
}

@registerAbility(STOP)
export class SpiritBreakerChargeOfDarknessStop extends BaseAbility {
  OnSpellStart(): void {
    modifier_spirit_breaker_awaken_charge.remove(this.GetCaster());
  }
}

@registerModifier('abilities/ts_abilities/spirit_breaker_charge_of_darkness_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_spirit_breaker_awaken_charge extends BaseModifier {
  private started = false;
  private guide?: CDOTA_BaseNPC;
  private edge?: Vector;
  private heading?: Vector;
  private immunity?: CDOTA_Buff;
  private stopAbility?: CDOTABaseAbility;

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  begin(native: CDOTABaseAbility, target: CDOTA_BaseNPC | undefined, point: Vector): void {
    const parent = this.GetParent();
    const wrapper = this.GetAbility()!;
    if (!target) {
      // A neutral thinker as the charge target lets the native charge handle movement and interruption.
      this.guide = CreateModifierThinker(
        parent,
        wrapper,
        'modifier_phased',
        {},
        parent.GetAbsOrigin(),
        DotaTeam.NEUTRALS,
        false,
      );
      this.redirect(point);
      target = this.guide;
    }
    const previous = parent.GetCursorCastTarget();
    parent.SetCursorCastTarget(target);
    native.OnSpellStart();
    parent.SetCursorCastTarget(previous);
    if (!parent.HasModifier(NATIVE_CHARGE)) {
      this.Destroy();
      return;
    }

    this.started = true;
    activeCharges.set(parent.entindex(), this);
    this.keepImmunity();
    wrapper.EndCooldown();
    this.stopAbility = parent.FindAbilityByName(STOP) ?? parent.AddAbility(STOP);
    if (this.stopAbility !== undefined) {
      this.stopAbility.SetLevel(1);
      parent.SwapAbilities(WRAPPER, STOP, false, true);
      wrapper.SetHidden(true);
      this.stopAbility.SetHidden(false);
    }
    this.StartIntervalThink(this.guide ? FrameTime() : THINK_INTERVAL);
  }

  // Returns false for a targeted charge, whose destination is the enemy itself.
  redirect(point: Vector): boolean {
    if (!this.guide || this.guide.IsNull()) return false;
    const parent = this.GetParent();
    const origin = parent.GetAbsOrigin();
    const edge = getChargeBoundaryPoint(origin, point, parent.GetForwardVector());
    this.heading = Vector(edge.x - origin.x, edge.y - origin.y, 0);
    this.edge = edge;
    const ahead = edge.__add(this.heading.Normalized().__mul(GUIDE_LEAD));
    this.guide.SetAbsOrigin(
      GetGroundPosition(
        Vector(
          Math.max(GetWorldMinX(), Math.min(ahead.x, GetWorldMaxX())),
          Math.max(GetWorldMinY(), Math.min(ahead.y, GetWorldMaxY())),
          edge.z,
        ),
        undefined,
      ),
    );
    if (this.started) this.StartIntervalThink(FrameTime());
    return true;
  }

  OnIntervalThink(): void {
    const parent = this.GetParent();
    const wrapper = this.GetAbility();
    if (
      !wrapper ||
      wrapper.IsNull() ||
      !parent.IsAlive() ||
      !parent.HasModifier(NATIVE_CHARGE) ||
      parent.IsTaunted() ||
      parent.IsFeared()
    ) {
      this.Destroy();
      return;
    }
    this.keepImmunity();
    if (!this.guide || !this.edge) return;
    if (this.guide.IsNull()) {
      this.Destroy();
      return;
    }
    // The native charge keeps chasing a thinker even after passing it between ticks.
    const edge = this.edge;
    const remaining = edge.__sub(parent.GetAbsOrigin());
    const distance = remaining.Length2D();
    if (distance <= ARRIVE_RADIUS || (this.heading && remaining.Dot(this.heading) <= 0)) {
      parent.SetAbsOrigin(edge);
      this.Destroy();
      return;
    }
    const timeToEdge = (distance - ARRIVE_RADIUS) / Math.max(1, parent.GetIdealSpeed());
    this.StartIntervalThink(Math.max(FrameTime(), Math.min(timeToEdge, THINK_INTERVAL)));
  }

  // The immunity only lives a short window and is renewed while charging, so it runs out on its own
  // even if the charge ends without cleanup. A player's own BKB is left to run first.
  private keepImmunity(): void {
    const own = this.immunity;
    if (own && !own.IsNull()) {
      // Activating BKB mid-charge refreshes this handle past the window, and it then belongs to the player.
      if (own.GetRemainingTime() > IMMUNITY_WINDOW + IMMUNITY_SLACK) {
        this.immunity = undefined;
      } else {
        own.SetDuration(IMMUNITY_WINDOW, true);
      }
      return;
    }
    this.immunity = applyAwakenMagicImmunity(
      this.GetParent(),
      this.GetAbility()!,
      IMMUNITY_WINDOW,
      false,
    );
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    const parent = this.GetParent();
    if (activeCharges.get(parent.entindex()) === this) activeCharges.delete(parent.entindex());
    const own = this.immunity;
    if (own && !own.IsNull() && own.GetRemainingTime() <= IMMUNITY_WINDOW + IMMUNITY_SLACK) {
      own.Destroy();
    }
    parent.RemoveModifierByName(NATIVE_CHARGE);
    if (this.guide) {
      if (!this.guide.IsNull()) UTIL_Remove(this.guide);
      if (parent.IsAlive()) FindClearSpaceForUnit(parent, parent.GetAbsOrigin(), true);
    }
    // Charge starts its effective cooldown on interruption or arrival, including cooldown reductions.
    const remaining = parent.FindAbilityByName(NATIVE)?.GetCooldownTimeRemaining() ?? 0;
    const wrapper = this.GetAbility();
    if (this.stopAbility && !this.stopAbility.IsNull()) {
      if (wrapper && !wrapper.IsNull()) {
        parent.SwapAbilities(STOP, WRAPPER, false, true);
        wrapper.SetHidden(false);
      }
      this.stopAbility.SetHidden(true);
    }
    if (!wrapper || wrapper.IsNull() || !this.started) return;
    if (remaining > 0) {
      wrapper.StartCooldown(remaining);
    } else if (parent.IsAlive()) {
      wrapper.UseResources(false, false, false, true);
    }
  }
}
