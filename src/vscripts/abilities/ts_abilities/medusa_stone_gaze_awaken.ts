import { ModifierEventHub } from '../../modules/modifier-event/modifier-event-hub';
import { calculateStatusResistedDuration } from '../../utils/damage-calculation';
import { BaseModifier, registerModifier } from '../../utils/dota_ts_adapter';

/** Active gaze, Cold Blooded and awakened arrows share the native Stone Gaze debuff. */
const GAZE = 'medusa_stone_gaze';
const STONE = 'modifier_medusa_stone_gaze_stone';
const SCRIPT = 'abilities/ts_abilities/medusa_stone_gaze_awaken';

// Split Shot can still be unlearned when the first Stone Gaze is cast.
export function attachMedusaStone(ability: CDOTABaseAbility): void {
  if (!IsServer()) return;
  ability.SetContextThink(
    'attach_medusa_stone',
    () => {
      const caster = ability.GetCaster();
      if (
        caster &&
        !caster.IsNull() &&
        caster.IsRealHero() &&
        !caster.IsIllusion() &&
        !caster.HasModifier(modifier_medusa_awaken_gaze.name)
      ) {
        modifier_medusa_awaken_gaze.apply(caster, caster, ability);
      }
      return undefined;
    },
    FrameTime(),
  );
}

// Roll after each arrow deals damage so its own proc cannot increase that hit.
export function tryMedusaStone(
  caster: CDOTA_BaseNPC,
  target: CDOTA_BaseNPC,
  ability: CDOTABaseAbility,
): void {
  if (
    !caster.HasScepter() ||
    caster.IsIllusion() ||
    caster.PassivesDisabled() ||
    target.IsNull() ||
    !target.IsAlive() ||
    target.GetTeamNumber() === caster.GetTeamNumber() ||
    target.IsBuilding() ||
    target.IsWard() ||
    target.IsOther() ||
    target.IsInvulnerable()
  ) {
    return;
  }

  const gaze = caster.FindAbilityByName(GAZE);
  if (!gaze || gaze.GetLevel() === 0 || !RollPercentage(ability.GetSpecialValueFor('stone_chance')))
    return;

  const duration = calculateStatusResistedDuration(
    gaze.GetSpecialValueFor('stone_duration'),
    target,
  );
  if (duration <= 0) return;
  const stone = target.FindModifierByNameAndCaster(STONE, caster);
  if (stone && stone.GetAbility() === gaze) {
    // Extending an existing stun does not emit a new modifier-added event.
    if (stone.GetRemainingTime() < duration) stone.SetDuration(duration, true);
    extendVulnerability(caster, target, gaze, stone);
  } else {
    target.AddNewModifier(caster, gaze, STONE, { duration });
  }
}

function extendVulnerability(
  caster: CDOTA_BaseNPC,
  target: CDOTA_BaseNPC,
  gaze: CDOTABaseAbility,
  stone: CDOTA_Buff,
): void {
  const duration = stone.GetRemainingTime();
  if (duration <= 0) return;
  const bonus = modifier_medusa_awaken_stone_damage;
  const existing = target.FindModifierByNameAndCaster(bonus.name, caster);
  // A cast can refresh the native debuff before its previous remaining time can be read.
  if (existing && existing.GetRemainingTime() > duration) {
    stone.SetDuration(existing.GetRemainingTime(), true);
  } else if (existing) {
    existing.SetDuration(duration, true);
  } else {
    bonus.apply(target, caster, gaze, { duration });
  }
}

@registerModifier(SCRIPT)
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_medusa_awaken_gaze extends BaseModifier {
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
    const caster = this.GetParent();
    // Cold Blooded applies the same native debuff even while Stone Gaze is on cooldown.
    ModifierEventHub.RegisterModifierAddedByCaster(caster, this, ({ added_buff: stone, unit }) => {
      if (stone.GetName() !== STONE || !caster.HasScepter()) return;
      const gaze = stone.GetAbility();
      if (!gaze || gaze.GetAbilityName() !== GAZE || gaze.GetLevel() <= 0) return;
      extendVulnerability(caster, unit, gaze, stone);
    });
  }

  OnDestroy(): void {
    if (IsServer()) ModifierEventHub.UnregisterModifierAddedByCaster(this.GetParent(), this);
  }
}

@registerModifier(SCRIPT)
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_medusa_awaken_stone_damage extends BaseModifier {
  IsHidden(): boolean {
    return true;
  }

  IsPurgable(): boolean {
    return false;
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.INCOMING_DAMAGE_PERCENTAGE];
  }

  GetModifierIncomingDamage_Percentage(event: ModifierAttackEvent): number {
    if (event.damage_type !== DamageTypes.MAGICAL && event.damage_type !== DamageTypes.PURE)
      return 0;
    return this.GetAbility()?.GetSpecialValueFor('bonus_physical_damage') ?? 0;
  }
}
