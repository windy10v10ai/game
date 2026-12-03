import { ModifierEventHub } from '../../modules/modifier-event/modifier-event-hub';
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';
import { applyAwakenMagicImmunity } from './shared/awaken-magic-immunity';

const NATIVE = 'spirit_breaker_charge_of_darkness';
const NATIVE_CHARGE = 'modifier_spirit_breaker_charge_of_darkness';
const WRAPPER = 'spirit_breaker_charge_of_darkness_awaken';

@registerAbility(WRAPPER)
export class SpiritBreakerChargeOfDarknessAwaken extends BaseAbility {
  private freeCast = false;

  GetIntrinsicModifierName(): string {
    return modifier_spirit_breaker_charge_mode.name;
  }

  GetBehavior(): AbilityBehavior {
    const caster = this.GetCaster();
    const free = IsServer()
      ? this.GetAutoCastState()
      : caster?.GetModifierStackCount(modifier_spirit_breaker_charge_mode.name, caster) === 1;
    const target = free ? AbilityBehavior.POINT : AbilityBehavior.UNIT_TARGET;
    return (
      target +
      AbilityBehavior.AUTOCAST +
      AbilityBehavior.ROOT_DISABLES +
      AbilityBehavior.DONT_ALERT_TARGET
    );
  }

  OnUpgrade(): void {
    if (IsServer()) this.GetCaster().FindAbilityByName(NATIVE)?.SetLevel(this.GetLevel());
  }

  OnAbilityPhaseStart(): boolean {
    const caster = this.GetCaster();
    this.freeCast = this.GetAutoCastState();
    return (
      !caster.HasModifier(NATIVE_CHARGE) &&
      !caster.HasModifier(modifier_spirit_breaker_awaken_charge.name)
    );
  }

  OnSpellStart(): void {
    const caster = this.GetCaster();
    const native = caster.FindAbilityByName(NATIVE);
    if (!native) return;
    const target = this.freeCast ? undefined : this.GetCursorTarget();
    if (!this.freeCast && !target) return;
    const session = modifier_spirit_breaker_awaken_charge.apply(caster, caster, this);
    session.begin(native, target, this.GetCursorPosition());
  }
}

// The client-side Lua ability has no access to the native autocast bit.
@registerModifier('abilities/ts_abilities/spirit_breaker_charge_of_darkness_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_spirit_breaker_charge_mode extends BaseModifier {
  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  OnCreated(): void {
    if (!IsServer()) return;
    this.OnIntervalThink();
    this.StartIntervalThink(0.1);
  }

  OnIntervalThink(): void {
    const mode = this.GetAbility()?.GetAutoCastState() ? 1 : 0;
    if (mode !== this.GetStackCount()) this.SetStackCount(mode);
  }
}

function headingTo(origin: Vector, target: Vector, fallback: number): number {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  return dx === 0 && dy === 0 ? fallback : math.deg(math.atan2(dy, dx));
}

function guidePosition(parent: CDOTA_BaseNPC, heading: number, lead: number): Vector {
  const origin = parent.GetAbsOrigin();
  const radians = math.rad(heading);
  return Vector(origin.x + math.cos(radians) * lead, origin.y + math.sin(radians) * lead, origin.z);
}

@registerModifier('abilities/ts_abilities/spirit_breaker_charge_of_darkness_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_spirit_breaker_awaken_charge extends BaseModifier {
  private started = false;
  private immunity?: CDOTA_Buff;
  private guide?: CDOTA_BaseNPC;
  private destination?: Vector;
  private heading = 0;
  private lastThink = 0;
  private listener?: CustomGameEventListenerID;
  private peakSpeed = 0;
  private freeTurnSpeed: number;
  private mediumTurnSpeed: number;
  private mediumRadius: number;
  private highRadius: number;
  private maxTurnRate?: number;
  private guideLead = 4096;
  private previous?: Vector;
  private hit: Record<number, CDOTA_BaseNPC> = {};
  private bash?: CDOTABaseAbility;
  private bashRadius = 0;

  DeclareFunctions(): ModifierFunction[] {
    return [
      ModifierFunction.OVERRIDE_ABILITY_SPECIAL,
      ModifierFunction.OVERRIDE_ABILITY_SPECIAL_VALUE,
    ];
  }

  GetModifierOverrideAbilitySpecial(event: ModifierOverrideAbilitySpecialEvent): 0 | 1 {
    return this.guide !== undefined &&
      event.ability_special_value === 'bash_radius' &&
      event.ability.GetAbilityName() === NATIVE
      ? 1
      : 0;
  }

  GetModifierOverrideAbilitySpecialValue(): number {
    return 0;
  }

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  begin(native: CDOTABaseAbility, target: CDOTA_BaseNPC | undefined, initial: Vector): void {
    const parent = this.GetParent();
    const wrapper = this.GetAbility()!;
    this.bash = parent.FindAbilityByName('spirit_breaker_greater_bash');
    if (target && this.bash) {
      // Native Charge owns collision, retargeting and the final impact.
      ModifierEventHub.RegisterDamageByAttacker(parent, this, (event) => this.onNativeBash(event));
    }
    if (!target) {
      this.destination = initial;
      this.previous = parent.GetAbsOrigin();
      this.bashRadius = native.GetSpecialValueFor('bash_radius');
      this.heading = headingTo(
        parent.GetAbsOrigin(),
        initial,
        VectorToAngles(parent.GetForwardVector()).y,
      );
      this.freeTurnSpeed = wrapper.GetSpecialValueFor('free_turn_speed');
      this.mediumTurnSpeed = wrapper.GetSpecialValueFor('medium_turn_speed');
      this.mediumRadius = wrapper.GetSpecialValueFor('medium_turn_radius');
      this.highRadius = wrapper.GetSpecialValueFor('high_turn_radius');
      // The neutral destination keeps native terrain traversal and interruption in both modes.
      this.guide = CreateModifierThinker(
        parent,
        wrapper,
        'modifier_phased',
        {},
        guidePosition(parent, this.heading, this.guideLead),
        DotaTeam.NEUTRALS,
        false,
      );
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
    this.ensureImmunity(parent, wrapper);
    wrapper.EndCooldown();
    if (this.guide) {
      this.updatePeakSpeed(parent.GetIdealSpeed());
      const player = parent.GetPlayerOwner();
      if (player !== undefined && !player.IsNull()) {
        this.listener = CustomGameEventManager.RegisterListener(
          'spirit_breaker_charge_cursor',
          (_, data) => {
            if (data.PlayerID !== parent.GetPlayerOwnerID() || data.hero !== parent.entindex())
              return;
            if (typeof data.x !== 'number' || typeof data.y !== 'number') return;
            if (!(math.abs(data.x) <= 32768 && math.abs(data.y) <= 32768)) return;
            this.destination = Vector(data.x, data.y, 0);
          },
        );
        CustomGameEventManager.Send_ServerToPlayer(player, 'spirit_breaker_charge_tracking', {
          hero: parent.entindex(),
          active: 1,
        });
      }
    }
    this.lastThink = GameRules.GetGameTime();
    this.StartIntervalThink(this.guide ? FrameTime() : 0.03);
  }

  OnIntervalThink(): void {
    const parent = this.GetParent();
    const wrapper = this.GetAbility();
    if (!wrapper || wrapper.IsNull() || !parent.HasModifier(NATIVE_CHARGE)) {
      this.Destroy();
      return;
    }
    this.ensureImmunity(parent, wrapper);
    if (!this.guide || !this.destination) return;
    if (this.guide.IsNull()) {
      this.Destroy();
      return;
    }
    const now = GameRules.GetGameTime();
    const elapsed = now - this.lastThink;
    this.lastThink = now;
    const position = parent.GetAbsOrigin();
    this.bashAlongPath(parent, position);
    this.updatePeakSpeed(parent.GetIdealSpeed());
    const desired = headingTo(position, this.destination, this.heading);
    if (this.maxTurnRate === undefined) {
      this.heading = desired;
    } else {
      const limit = this.maxTurnRate * elapsed;
      this.heading += math.max(-limit, math.min(AngleDiff(desired, this.heading), limit));
    }
    this.guide.SetAbsOrigin(guidePosition(parent, this.heading, this.guideLead));
  }

  private updatePeakSpeed(speed: number): void {
    if (speed <= this.peakSpeed) return;
    this.peakSpeed = speed;
    this.guideLead = math.max(this.guideLead, speed * FrameTime() * 3);
    if (speed > this.freeTurnSpeed) {
      const radius = speed <= this.mediumTurnSpeed ? this.mediumRadius : this.highRadius;
      this.maxTurnRate = math.deg(speed / radius);
    }
  }

  private bashAlongPath(parent: CDOTA_BaseNPC, position: Vector): void {
    const start = this.previous;
    this.previous = position;
    const bash = this.bash;
    const hit = this.hit;
    if (!start || !bash || bash.IsNull() || bash.GetLevel() === 0) return;
    const dx = position.x - start.x;
    const dy = position.y - start.y;
    const length = math.sqrt(dx * dx + dy * dy);
    if (length === 0) return;
    const enemies = FindUnitsInLine(
      parent.GetTeamNumber(),
      start,
      position,
      undefined,
      this.bashRadius,
      UnitTargetTeam.ENEMY,
      UnitTargetType.HERO + UnitTargetType.BASIC,
      UnitTargetFlags.MAGIC_IMMUNE_ENEMIES,
    );
    for (const enemy of enemies) {
      const id = enemy.entindex();
      if (enemy === this.guide || enemy.IsCourier() || hit[id] === enemy) continue;
      hit[id] = enemy;
      // The contact point precedes the target even if a single motion tick crossed it.
      const target = enemy.GetAbsOrigin();
      const tx = target.x - start.x;
      const ty = target.y - start.y;
      const projection = (tx * dx + ty * dy) / length;
      const lateral = (tx * dy - ty * dx) / length;
      const entry = math.max(
        0,
        math.min(
          length,
          projection -
            math.sqrt(math.max(0, this.bashRadius * this.bashRadius - lateral * lateral)),
        ),
      );
      const center = Vector(
        start.x + (dx * entry) / length,
        start.y + (dy * entry) / length,
        start.z,
      );
      this.bashTarget(parent, bash, enemy, center);
    }
  }

  private bashTarget(
    parent: CDOTA_BaseNPC,
    bash: CDOTABaseAbility,
    enemy: CDOTA_BaseNPC,
    center: Vector,
  ): void {
    const duration = calculateStatusResistedDuration(bash.GetSpecialValueFor('duration'), enemy);
    const knockback = calculateStatusResistedDuration(
      bash.GetSpecialValueFor('knockback_duration'),
      enemy,
    );
    const creepFactor = enemy.IsHero() ? 1 : bash.GetSpecialValueFor('creep_multiplier');
    const damage = (parent.GetIdealSpeed() * bash.GetSpecialValueFor('damage') * creepFactor) / 100;
    enemy.AddNewModifier(parent, bash, 'modifier_stunned', { duration });
    enemy.AddNewModifier(parent, bash, 'modifier_knockback', {
      // The separate bash stun already grants Empowering Haste for this hit.
      should_stun: 0,
      duration: knockback,
      knockback_duration: knockback,
      knockback_distance: bash.GetSpecialValueFor('knockback_distance'),
      knockback_height: bash.GetSpecialValueFor('knockback_height'),
      center_x: center.x,
      center_y: center.y,
      center_z: center.z,
    });
    ApplyDamage({
      attacker: parent,
      victim: enemy,
      ability: bash,
      damage_type: bash.GetAbilityDamageType(),
      damage,
    });
    if (parent.HasScepter() && enemy.IsAlive()) {
      enemy.AddNewModifier(parent, bash, 'modifier_spirit_breaker_greater_bash_cascading_bashes', {
        duration: knockback,
      });
    }
    EmitSoundOn('Hero_Spirit_Breaker.GreaterBash', enemy);
    this.applyChargeBonus(parent, enemy);
  }

  private ensureImmunity(parent: CDOTA_BaseNPC, wrapper: CDOTABaseAbility): void {
    // Let an existing item BKB expire naturally before taking over for the rest of the charge.
    if (!this.immunity || this.immunity.IsNull()) {
      this.immunity = applyAwakenMagicImmunity(parent, wrapper, -1, false);
    }
  }

  private onNativeBash(event: ModifierInstanceEvent): void {
    const parent = this.GetParent();
    if (
      event.inflictor !== this.bash ||
      (event.damage_flags & DamageFlag.REFLECTION) !== 0 ||
      !parent.HasModifier(NATIVE_CHARGE)
    )
      return;
    const enemy = event.unit;
    const id = enemy.entindex();
    if (this.hit[id] === enemy) return;
    this.hit[id] = enemy;
    this.applyChargeBonus(parent, enemy);
  }

  private applyChargeBonus(parent: CDOTA_BaseNPC, enemy: CDOTA_BaseNPC): void {
    if (!enemy.IsAlive()) return;
    // A separate damage instance avoids rolling attack crits and other on-hit effects.
    ApplyDamage({
      attacker: parent,
      victim: enemy,
      ability: this.GetAbility(),
      damage: parent.GetAverageTrueAttackDamage(enemy),
      damage_type: DamageTypes.PHYSICAL,
      damage_flags: DamageFlag.NO_SPELL_AMPLIFICATION,
    });
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    const parent = this.GetParent();
    if (!this.guide && this.bash) ModifierEventHub.UnregisterDamageByAttacker(parent, this);
    // Item activation may refresh the same native handle with a timed duration.
    if (this.immunity && !this.immunity.IsNull() && this.immunity.GetDuration() < 0) {
      this.immunity.Destroy();
    }
    if (this.listener !== undefined) {
      CustomGameEventManager.UnregisterListener(this.listener);
      const player = parent.GetPlayerOwner();
      if (player !== undefined && !player.IsNull())
        CustomGameEventManager.Send_ServerToPlayer(player, 'spirit_breaker_charge_tracking', {
          hero: parent.entindex(),
          active: 0,
        });
    }
    parent.RemoveModifierByName(NATIVE_CHARGE);
    if (this.guide && !this.guide.IsNull()) UTIL_Remove(this.guide);
    // Charge starts its effective cooldown on interruption or arrival, including cooldown reductions.
    const remaining = parent.FindAbilityByName(NATIVE)?.GetCooldownTimeRemaining() ?? 0;
    const wrapper = this.GetAbility();
    if (!wrapper || wrapper.IsNull() || !this.started) return;
    if (remaining > 0) {
      wrapper.StartCooldown(remaining);
    } else if (parent.IsAlive()) {
      wrapper.UseResources(false, false, false, true);
    }
  }
}
