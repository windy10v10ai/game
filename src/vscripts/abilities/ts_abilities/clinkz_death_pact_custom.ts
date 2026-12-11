import { BaseAbility, registerAbility } from '../../utils/dota_ts_adapter';
import {
  calculateDeathPactBonus,
  canConsumeDeathPactCreep,
  DEATH_PACT_DAMAGE_BITS,
  DEATH_PACT_HEALTH_BITS,
  getDeathPactBitModifiers,
} from './clinkz-death-pact-logic';

const BUFF_MODIFIER = 'modifier_clinkz_death_pact_custom';
const HEALTH_BIT_PREFIX = 'modifier_clinkz_death_pact_health_';
const DAMAGE_BIT_PREFIX = 'modifier_clinkz_death_pact_damage_';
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

// The bonus is a sum of binary-bit DataDriven modifiers (KV, resolved natively) instead of a Lua
// modifier: a Lua modifier declaring health / attack damage callbacks costs a Lua call per query,
// which adds up on every attack when many heroes carry it.
let modifierItem: CDOTA_Item_DataDriven | undefined;

function clearBonus(caster: CDOTA_BaseNPC): void {
  caster.RemoveModifierByName(BUFF_MODIFIER);
  for (let bit = 0; bit < DEATH_PACT_HEALTH_BITS; bit++) {
    caster.RemoveModifierByName(`${HEALTH_BIT_PREFIX}${bit}`);
  }
  for (let bit = 0; bit < DEATH_PACT_DAMAGE_BITS; bit++) {
    caster.RemoveModifierByName(`${DAMAGE_BIT_PREFIX}${bit}`);
  }
}

function applyBonus(
  caster: CDOTA_BaseNPC,
  bonus: { health: number; damage: number },
  duration: number,
): void {
  if (modifierItem === undefined || modifierItem.IsNull()) {
    modifierItem = CreateItem(
      'item_player_modifiers',
      undefined,
      undefined,
    ) as CDOTA_Item_DataDriven;
  }
  const names = [BUFF_MODIFIER];
  names.push(...getDeathPactBitModifiers(HEALTH_BIT_PREFIX, DEATH_PACT_HEALTH_BITS, bonus.health));
  names.push(...getDeathPactBitModifiers(DAMAGE_BIT_PREFIX, DEATH_PACT_DAMAGE_BITS, bonus.damage));
  for (const name of names) {
    modifierItem.ApplyDataDrivenModifier(caster, caster, name, { duration });
  }
}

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
    clearBonus(caster);
    applyBonus(caster, bonus, this.GetSpecialValueFor('duration'));
    if (caster.IsRealHero()) caster.CalculateStatBonus(true);
    // Stat recalculation can rescale current health before the heal is applied.
    caster.SetHealth(math.min(caster.GetMaxHealth(), currentHealth));
    caster.Heal(bonus.health, this);
  }
}
