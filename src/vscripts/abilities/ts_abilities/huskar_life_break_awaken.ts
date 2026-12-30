/** Life Break that chases an enemy or leaps to a point: one landing cost, hits every enemy in range. */
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import {
  BaseAbility,
  BaseModifierMotionHorizontal,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';
import { applyAwakenMagicImmunity } from './shared/awaken-magic-immunity';

const NATIVE = 'huskar_life_break';
// Matches the native ability: a target displaced further than this in one tick is lost.
const TARGET_LOST_DISTANCE = 1400;
// Ends the chase before the immunity does, leaving no gap for a stun to cancel the leap.
const CHASE_END_MARGIN = 0.1;

@registerAbility('huskar_life_break_awaken')
export class HuskarLifeBreakAwaken extends BaseAbility {
  OnUpgrade(): void {
    if (!IsServer()) return;
    const native = this.GetCaster().FindAbilityByName(NATIVE);
    if (native && native.GetLevel() !== this.GetLevel()) native.SetLevel(this.GetLevel());
  }

  GetAOERadius(): number {
    return this.GetSpecialValueFor('radius');
  }

  OnSpellStart(): void {
    const hero = this.GetCaster();
    hero.Purge(false, true, false, false, false);
    const point = this.GetCursorPosition();
    const target = this.GetCursorTarget() ?? this.findHeroNear(point);
    const center = target?.GetAbsOrigin() ?? point;
    modifier_huskar_life_break_leap.apply(hero, hero, this, {
      x: center.x,
      y: center.y,
      target: target?.entindex(),
    });
  }

  /** Moving heroes are easy to misclick, so a ground cast locks onto the closest one it would cover. */
  private findHeroNear(point: Vector): CDOTA_BaseNPC | undefined {
    const radius = this.GetAOERadius();
    return FindUnitsInRadius(
      this.GetCaster().GetTeamNumber(),
      point,
      undefined,
      radius,
      this.GetAbilityTargetTeam(),
      UnitTargetType.HERO,
      // Locking onto an unseen hero would reveal its position.
      this.GetAbilityTargetFlags() + UnitTargetFlags.FOW_VISIBLE + UnitTargetFlags.NO_INVIS,
      FindOrder.CLOSEST,
      false,
    ).find((unit) => unit.GetAbsOrigin().__sub(point).Length2D() <= radius);
  }

  land(center: Vector, target?: CDOTA_BaseNPC): void {
    const hero = this.GetCaster();
    const native = hero.FindAbilityByName(NATIVE) ?? this;
    const scepter = hero.HasScepter();
    const damageFraction = this.GetSpecialValueFor('tooltip_health_damage') / 100;
    // Snapshot before any hit can trigger retaliation, healing or forced movement.
    const radius = this.GetAOERadius();
    const hits = FindUnitsInRadius(
      hero.GetTeamNumber(),
      center,
      undefined,
      radius,
      this.GetAbilityTargetTeam(),
      this.GetAbilityTargetType(),
      this.GetAbilityTargetFlags(),
      FindOrder.ANY,
      false,
    )
      // The engine query includes hulls touching the circle even when their centers lie outside.
      .filter((target) => target.GetAbsOrigin().__sub(center).Length2D() <= radius)
      .map((target) => ({ target, damage: target.GetHealth() * damageFraction }));

    // Removing the immunity to pay the cost would let pending stuns through, so offset its resistance.
    const immunity = hero.FindModifierByName('modifier_black_king_bar_immune');
    const costTaken =
      immunity?.GetAbility() === this ? 1 - this.GetSpecialValueFor('spell_reduce') / 100 : 1;
    ApplyDamage({
      attacker: hero,
      victim: hero,
      ability: this,
      damage:
        (hero.GetHealth() * this.GetSpecialValueFor('tooltip_health_cost_percent')) /
        100 /
        costTaken,
      damage_type: DamageTypes.MAGICAL,
      damage_flags:
        DamageFlag.HPLOSS |
        DamageFlag.NON_LETHAL |
        DamageFlag.NO_SPELL_AMPLIFICATION |
        DamageFlag.NO_SPELL_LIFESTEAL,
    });
    applyAwakenMagicImmunity(hero, this, this.GetSpecialValueFor('immunity_duration'), false);

    hero.EmitSound('Hero_Huskar.Life_Break.Impact');
    const burst = ParticleManager.CreateParticle(
      'particles/units/heroes/hero_huskar/huskar_life_break.vpcf',
      ParticleAttachment.WORLDORIGIN,
      hero,
    );
    ParticleManager.SetParticleControl(burst, 0, center);
    ParticleManager.ReleaseParticleIndex(burst);
    const slow = this.GetSpecialValueFor('slow_duration_tooltip');
    for (const { target, damage } of hits) {
      if (target.IsNull() || !target.IsAlive()) continue;
      if (target.GetUnitName() !== 'npc_dota_roshan') {
        ApplyDamage({
          attacker: hero,
          victim: target,
          ability: this,
          damage,
          damage_type: this.GetAbilityDamageType(),
          damage_flags: DamageFlag.NO_SPELL_AMPLIFICATION | DamageFlag.NO_SPELL_LIFESTEAL,
        });
      }
      if (target.IsNull() || !target.IsAlive()) continue;
      target.AddNewModifier(hero, native, 'modifier_huskar_life_break_slow', {
        duration: calculateStatusResistedDuration(slow, target),
      });
      if (scepter) {
        target.AddNewModifier(hero, native, 'modifier_huskar_life_break_taunt', {
          duration: calculateStatusResistedDuration(
            this.GetSpecialValueFor('taunt_duration'),
            target,
          ),
        });
      }
    }
    // The leap still restricts commands while its modifier is being destroyed.
    Timers.CreateTimer(FrameTime(), () =>
      this.attackAfterLanding(
        hits.map((hit) => hit.target),
        target,
      ),
    );
  }

  private attackAfterLanding(targets: CDOTA_BaseNPC[], preferred?: CDOTA_BaseNPC): void {
    const hero = this.GetCaster();
    if (hero.IsNull() || !hero.IsAlive()) return;
    const origin = hero.GetAbsOrigin();
    const attackable = targets
      .filter(
        (target) =>
          !target.IsNull() &&
          target.IsAlive() &&
          !target.IsAttackImmune() &&
          hero.CanEntityBeSeenByMyTeam(target),
      )
      .map((target) => ({
        target,
        isHero: target.IsHero(),
        distance: target.GetAbsOrigin().__sub(origin).Length2D(),
      }))
      .sort((a, b) => (a.isHero === b.isHero ? a.distance - b.distance : a.isHero ? -1 : 1));
    const chosen = attackable.find(({ target }) => target === preferred) ?? attackable[0];
    if (chosen !== undefined) hero.MoveToTargetToAttack(chosen.target);
  }
}

@registerModifier('abilities/ts_abilities/huskar_life_break_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_huskar_life_break_leap extends BaseModifierMotionHorizontal {
  private center: Vector;
  private speed: number;
  private target?: CDOTA_BaseNPC;
  private chaseEndTime = 0;
  private landed = false;

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  OnCreated(params: { x: number; y: number; target?: EntityIndex }): void {
    if (!IsServer()) return;
    const hero = this.GetParent();
    this.center = GetGroundPosition(Vector(params.x, params.y, 0), hero);
    this.speed = this.GetAbility()!.GetSpecialValueFor('charge_speed');
    if (!this.ApplyHorizontalMotionController()) {
      this.Destroy();
      return;
    }
    const immunityDuration = this.protectFlight(true);
    if (params.target !== undefined) {
      this.target = EntIndexToHScript(params.target) as CDOTA_BaseNPC | undefined;
      // A target faster than the leap must not keep Huskar flying forever.
      this.chaseEndTime = GameRules.GetGameTime() + immunityDuration - CHASE_END_MARGIN;
    }
    hero.EmitSound('Hero_Huskar.Life_Break');
  }

  GetEffectName(): string {
    return 'particles/units/heroes/hero_huskar/huskar_life_break_cast.vpcf';
  }

  CheckState(): Partial<Record<ModifierState, boolean>> {
    return {
      [ModifierState.NO_UNIT_COLLISION]: true,
      [ModifierState.COMMAND_RESTRICTED]: true,
      [ModifierState.DISARMED]: true,
    };
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.OVERRIDE_ANIMATION];
  }

  GetOverrideAnimation(): GameActivity {
    return GameActivity.DOTA_CAST_LIFE_BREAK_START;
  }

  UpdateHorizontalMotion(hero: CDOTA_BaseNPC, dt: number): void {
    if (!hero.IsAlive() || hero.IsStunned() || hero.IsHexed() || hero.IsOutOfGame()) {
      this.Destroy();
      return;
    }
    this.followTarget();
    const position = hero.GetAbsOrigin();
    const delta = this.center.__sub(position);
    const distance = delta.Length2D();
    const step = this.speed * dt;
    if (distance <= step) {
      hero.SetAbsOrigin(this.center);
      this.landed = true;
      this.Destroy();
      return;
    }
    hero.SetAbsOrigin(GetGroundPosition(position.__add(delta.__mul(step / distance)), hero));
  }

  /** Immunity for the remaining flight; outlasts it so an interrupted leap is still protected. */
  private protectFlight(playSound: boolean): number {
    const hero = this.GetParent();
    const ability = this.GetAbility()!;
    const flightTime = this.center.__sub(hero.GetAbsOrigin()).Length2D() / this.speed;
    const duration = flightTime + ability.GetSpecialValueFor('immunity_duration');
    applyAwakenMagicImmunity(hero, ability, duration, playSound);
    return duration;
  }

  private followTarget(): void {
    const target = this.target;
    if (!target) return;
    if (
      target.IsNull() ||
      !target.IsAlive() ||
      target.GetAbsOrigin().__sub(this.center).Length2D() > TARGET_LOST_DISTANCE
    ) {
      this.target = undefined;
      return;
    }
    if (GameRules.GetGameTime() >= this.chaseEndTime) {
      this.target = undefined;
      this.protectFlight(false);
      return;
    }
    this.center = GetGroundPosition(target.GetAbsOrigin(), this.GetParent());
  }

  OnHorizontalMotionInterrupted(): void {
    this.Destroy();
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    const hero = this.GetParent();
    hero.RemoveHorizontalMotionController(this);
    if (!hero.IsAlive()) return;
    FindClearSpaceForUnit(hero, hero.GetAbsOrigin(), true);
    const ability = this.GetAbility() as HuskarLifeBreakAwaken | undefined;
    if (this.landed && ability && !ability.IsNull()) {
      ability.land(this.center, this.target);
    }
  }
}
