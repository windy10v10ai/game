/** Point-target Life Break: one landing cost, hits every enemy in range. */
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import {
  BaseAbility,
  BaseModifierMotionHorizontal,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';

const NATIVE = 'huskar_life_break';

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
    modifier_huskar_life_break_leap.apply(hero, hero, this, { x: point.x, y: point.y });
  }

  land(center: Vector): void {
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
