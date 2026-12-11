import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';
import { calculateDeathPactBonus, canConsumeDeathPactCreep } from './clinkz-death-pact-logic';

const DEATH_PACT_TEXTURE = 'clinkz_death_pact';
const AWAKENING = 'special_bonus_unique_clinkz_death_pact_awaken';
const SKELETON_ARCHER = 'npc_dota_clinkz_skeleton_archer';
const RECHARGE_BONUS = 'special_bonus_unique_clinkz_death_pact_recharge';

function updateAwakenedRecharge(pact: CDOTABaseAbility): void {
  const caster = pact.GetCaster();
  const bonus = caster.FindAbilityByName(RECHARGE_BONUS);
  if (pact.GetLevel() >= 4) {
    if (bonus === undefined) caster.AddAbility(RECHARGE_BONUS)?.SetLevel(1);
  } else if (bonus !== undefined) {
    caster.RemoveAbility(RECHARGE_BONUS);
  }
}

const scriptEnv = getfenv() as {
  UpdateClinkzAwakenedRecharge: (this: void, event: { caster: CDOTA_BaseNPC }) => void;
};
scriptEnv.UpdateClinkzAwakenedRecharge = ({ caster }) => {
  const pact = caster.FindAbilityByName('clinkz_death_pact');
  if (pact !== undefined) updateAwakenedRecharge(pact);
};

@registerAbility('clinkz_death_pact')
export class ClinkzDeathPactCustom extends BaseAbility {
  OnUpgrade(): void {
    if (IsServer() && this.GetCaster().FindAbilityByName(AWAKENING) !== undefined) {
      updateAwakenedRecharge(this);
    }
  }

  CastFilterResultTarget(target: CDOTA_BaseNPC): UnitFilterResult {
    const team = this.GetCaster().GetTeamNumber();
    const friendly = target.GetTeamNumber() === team;
    if (friendly && target.GetUnitName() !== SKELETON_ARCHER) {
      return UnitFilterResult.FAIL_FRIENDLY;
    }

    if (target.IsOutOfGame()) return UnitFilterResult.FAIL_OUT_OF_WORLD;
    if (target.IsInvulnerable()) return UnitFilterResult.FAIL_INVULNERABLE;
    if (target.IsHero()) return UnitFilterResult.FAIL_HERO;
    if (target.IsIllusion()) return UnitFilterResult.FAIL_ILLUSION;
    if (target.IsBuilding()) return UnitFilterResult.FAIL_BUILDING;
    if (target.IsBoss()) return UnitFilterResult.FAIL_OTHER;

    const canTargetAncient = this.GetSpecialValueFor('can_target_ancient') > 0;
    if (target.IsAncient() && !canTargetAncient) return UnitFilterResult.FAIL_ANCIENT;

    if (!IsServer()) {
      if (friendly || target.IsAncient()) return UnitFilterResult.SUCCESS;
      return UnitFilter(
        target,
        UnitTargetTeam.ENEMY,
        UnitTargetType.CREEP,
        UnitTargetFlags.NOT_CREEP_HERO + UnitTargetFlags.MAGIC_IMMUNE_ENEMIES,
        team,
      );
    }

    if (!target.IsAlive()) return UnitFilterResult.FAIL_DEAD;
    if (friendly) return UnitFilterResult.SUCCESS;
    if (target.IsCreepHero()) return UnitFilterResult.FAIL_CONSIDERED_HERO;
    if (target.IsBossCreature() || target.IsWard() || target.IsCourier()) {
      return UnitFilterResult.FAIL_OTHER;
    }

    if (!target.IsCreep() && !target.IsNeutralUnitType()) return UnitFilterResult.FAIL_CREEP;

    if (
      !canConsumeDeathPactCreep(target, this.GetSpecialValueFor('creep_level'), canTargetAncient)
    ) {
      return target.IsAncient() ? UnitFilterResult.FAIL_ANCIENT : UnitFilterResult.FAIL_CUSTOM;
    }
    return UnitFilterResult.SUCCESS;
  }

  GetCustomCastErrorTarget(): string {
    return '#dota_hud_error_clinkz_death_pact_creep_level';
  }

  OnSpellStart(): void {
    const target = this.GetCursorTarget();
    if (
      !target ||
      target.IsNull() ||
      this.CastFilterResultTarget(target) !== UnitFilterResult.SUCCESS
    ) {
      return;
    }

    const caster = this.GetCaster();
    const awaken = caster.FindAbilityByName(AWAKENING);
    const fixedHealth = this.GetSpecialValueFor('health_gain');
    const bonus =
      awaken && awaken.GetLevel() > 0
        ? calculateDeathPactBonus(
            target,
            awaken.GetSpecialValueFor('health_gain_pct'),
            awaken.GetSpecialValueFor('damage_gain_pct'),
            this.GetSpecialValueFor('awakening_talent_health'),
          )
        : { health: fixedHealth, damage: 0 };

    target.Kill(this, caster);
    if (!target.IsNull() && target.IsAlive()) return;

    const currentHealth = caster.GetHealth();
    caster.AddNewModifier(caster, this, modifier_clinkz_death_pact_custom.name, {
      duration: this.GetSpecialValueFor('duration'),
      health: bonus.health,
      damage: bonus.damage,
    });
    if (caster.IsRealHero()) caster.CalculateStatBonus(true);
    // Stat recalculation can rescale current health before the heal is applied.
    caster.SetHealth(math.min(caster.GetMaxHealth(), currentHealth));
    caster.Heal(bonus.health, this);
  }
}

type DeathPactBonus = { health: number; damage: number };

@registerModifier('abilities/ts_abilities/clinkz_death_pact_custom')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_clinkz_death_pact_custom extends BaseModifier {
  // Stats go straight into the unit's base values and are reverted on removal: a modifier that
  // declares EXTRA_HEALTH_BONUS / PREATTACK_BONUS_DAMAGE costs a Lua callback per query, which adds
  // up on every attack when many heroes carry it.
  private health = 0;
  private damage = 0;

  GetTexture(): string {
    return DEATH_PACT_TEXTURE;
  }

  IsPurgable(): boolean {
    return false;
  }

  AllowIllusionDuplicate(): boolean {
    return false;
  }

  OnCreated(data: Partial<DeathPactBonus>): void {
    if (!IsServer()) return;
    this.applyBonus(data);
  }

  OnRefresh(data: Partial<DeathPactBonus>): void {
    if (!IsServer()) return;
    this.revertBonus();
    this.applyBonus(data);
  }

  OnDestroy(): void {
    if (!IsServer()) return;
    this.revertBonus();
  }

  private applyBonus(data: Partial<DeathPactBonus>): void {
    const parent = this.GetParent();
    this.health = math.floor(data.health ?? 0);
    this.damage = math.floor(data.damage ?? 0);
    parent.SetBaseMaxHealth(parent.GetBaseMaxHealth() + this.health);
    parent.SetBaseDamageMin(parent.GetBaseDamageMin() + this.damage);
    parent.SetBaseDamageMax(parent.GetBaseDamageMax() + this.damage);
  }

  private revertBonus(): void {
    const parent = this.GetParent();
    if (parent === undefined || parent.IsNull()) return;
    parent.SetBaseMaxHealth(parent.GetBaseMaxHealth() - this.health);
    parent.SetBaseDamageMin(parent.GetBaseDamageMin() - this.damage);
    parent.SetBaseDamageMax(parent.GetBaseDamageMax() - this.damage);
    this.health = 0;
    this.damage = 0;
  }
}
