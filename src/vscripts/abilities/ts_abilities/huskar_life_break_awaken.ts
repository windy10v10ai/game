/** Point-target Life Break with an independent landing cost and a single Inner Fire pulse. */
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import {
  BaseAbility,
  BaseModifier,
  BaseModifierMotionHorizontal,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';

const NATIVE = 'huskar_life_break';

@registerAbility('huskar_life_break_awaken')
export class HuskarLifeBreakAwaken extends BaseAbility {
  Spawn(): void {
    if (!IsServer()) return;
    // An intrinsic modifier would wait until Life Break gets its first skill point.
    this.SetContextThink(
      'attach_awaken_modifier',
      () => {
        const hero = this.GetCaster();
        if (hero && !hero.HasModifier(modifier_huskar_awaken.name)) {
          modifier_huskar_awaken.apply(hero, hero, this);
        }
        return undefined;
      },
      0,
    );
  }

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
    modifier_huskar_life_break_leap.apply(hero, hero, this, { x: point.x, y: point.y });
  }

  land(center: Vector): void {
    const hero = this.GetCaster();
    const native = hero.FindAbilityByName(NATIVE) ?? this;
    const scepter = hero.HasScepter();
    const fire = scepter ? hero.FindAbilityByName('huskar_inner_fire') : undefined;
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

    ApplyDamage({
      attacker: hero,
      victim: hero,
      ability: this,
      damage: (hero.GetHealth() * this.GetSpecialValueFor('tooltip_health_cost_percent')) / 100,
      damage_type: DamageTypes.MAGICAL,
      damage_flags:
        DamageFlag.HPLOSS |
        DamageFlag.NON_LETHAL |
        DamageFlag.NO_SPELL_AMPLIFICATION |
        DamageFlag.NO_SPELL_LIFESTEAL,
    });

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

    if (!fire || fire.GetLevel() === 0) return;
    hero.EmitSound('Hero_Huskar.Inner_Fire');
    const pulse = ParticleManager.CreateParticle(
      'particles/units/heroes/hero_huskar/huskar_inner_fire.vpcf',
      ParticleAttachment.WORLDORIGIN,
      hero,
    );
    ParticleManager.SetParticleControl(pulse, 0, center);
    ParticleManager.SetParticleControl(pulse, 1, Vector(radius, 0, 0));
    ParticleManager.ReleaseParticleIndex(pulse);
    for (const { target } of hits) {
      if (target.IsNull() || !target.IsAlive()) continue;
      ApplyDamage({
        attacker: hero,
        victim: target,
        ability: fire,
        damage: fire.GetSpecialValueFor('damage'),
        damage_type: fire.GetAbilityDamageType(),
      });
      if (target.IsNull() || !target.IsAlive()) continue;
      target.AddNewModifier(hero, fire, 'modifier_silence', {
        duration: calculateStatusResistedDuration(
          fire.GetSpecialValueFor('disarm_duration'),
          target,
        ),
      });
      this.pull(target, center, fire);
    }
  }

  private pull(target: CDOTA_BaseNPC, center: Vector, fire: CDOTABaseAbility): void {
    const position = target.GetAbsOrigin();
    const delta = position.__sub(center);
    const distance = Math.min(delta.Length2D(), this.GetSpecialValueFor('pull_distance'));
    if (distance <= 0) return;
    // Reflect the source across the target so native knockback points towards the landing site.
    const origin = position.__add(delta);
    const time = fire.GetSpecialValueFor('min_knockback_duration');
    target.AddNewModifier(this.GetCaster(), fire, 'modifier_knockback', {
      center_x: origin.x,
      center_y: origin.y,
      center_z: position.z,
      duration: time,
      knockback_duration: time,
      knockback_distance: distance,
      knockback_height: 0,
      should_stun: 0,
    });
  }
}

@registerModifier('abilities/ts_abilities/huskar_life_break_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_huskar_life_break_leap extends BaseModifierMotionHorizontal {
  private center: Vector;
  private speed: number;
  private landed = false;

  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  OnCreated(params: { x: number; y: number }): void {
    if (!IsServer()) return;
    const hero = this.GetParent();
    this.center = GetGroundPosition(Vector(params.x, params.y, 0), hero);
    this.speed = this.GetAbility()!.GetSpecialValueFor('charge_speed');
    if (!this.ApplyHorizontalMotionController()) {
      this.Destroy();
      return;
    }
    hero.EmitSound('Hero_Huskar.Life_Break');
  }

  GetEffectName(): string {
    return 'particles/units/heroes/hero_huskar/huskar_life_break_cast.vpcf';
  }

  CheckState(): Partial<Record<ModifierState, boolean>> {
    return {
      [ModifierState.DEBUFF_IMMUNE]: true,
      [ModifierState.NO_UNIT_COLLISION]: true,
      [ModifierState.COMMAND_RESTRICTED]: true,
      [ModifierState.DISARMED]: true,
    };
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.MAGICAL_RESISTANCE_BONUS, ModifierFunction.OVERRIDE_ANIMATION];
  }

  // Keep the leap's resistance separate from any active Black King Bar.
  GetModifierMagicalResistanceBonus(): number {
    return this.GetAbility()!.GetSpecialValueFor('immunity_resist');
  }

  GetOverrideAnimation(): GameActivity {
    return GameActivity.DOTA_CAST_LIFE_BREAK_START;
  }

  UpdateHorizontalMotion(hero: CDOTA_BaseNPC, dt: number): void {
    if (!hero.IsAlive() || hero.IsStunned() || hero.IsHexed() || hero.IsOutOfGame()) {
      this.Destroy();
      return;
    }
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
    if (this.landed && ability && !ability.IsNull()) ability.land(this.center);
  }
}

@registerModifier('abilities/ts_abilities/huskar_life_break_awaken')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_huskar_awaken extends BaseModifier {
  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.TOTALDAMAGEOUTGOING_PERCENTAGE];
  }

  GetModifierTotalDamageOutgoing_Percentage(event: ModifierAttackEvent): number {
    if (!IsServer() || event.damage_type !== DamageTypes.MAGICAL || !event.inflictor) return 0;
    const hero = this.GetParent();
    if (event.attacker !== hero || event.target === hero || event.original_damage <= 0) return 0;
    // The native orb hardcodes magical damage, including ticks of stacks applied before awakening.
    const name = event.inflictor.GetAbilityName();
    if (name !== 'huskar_burning_spear_awaken' && name !== 'huskar_burning_spear') return 0;

    ApplyDamage({
      attacker: hero,
      victim: event.target,
      ability: event.inflictor,
      damage: event.original_damage,
      damage_type: DamageTypes.PURE,
      damage_flags: event.damage_flags,
    });
    // Outgoing bonuses add together. A flat -100 would leak magic damage with any positive bonus.
    return -10000;
  }
}
