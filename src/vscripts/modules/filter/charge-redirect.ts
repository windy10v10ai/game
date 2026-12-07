import type { modifier_spirit_breaker_awaken_charge } from '../../abilities/ts_abilities/spirit_breaker_charge_of_darkness_awaken';
import { GetAbilityBehaviorBits } from '../../ai/action/cast-condition';

export const activeCharges = new Map<EntityIndex, modifier_spirit_breaker_awaken_charge>();

// Planar Pocket can be cast during native charge, but walking into cast range would cancel it.
function canCastPlanarPocket(args: ExecuteOrderFilterEvent, unit: CDOTA_BaseNPC): boolean {
  if (args.entindex_ability <= 0 || args.entindex_target <= 0) return false;
  const ability = EntIndexToHScript(args.entindex_ability) as CDOTABaseAbility | undefined;
  if (
    ability?.GetAbilityName() !== 'spirit_breaker_planar_pocket' ||
    ability.GetCaster() !== unit
  ) {
    return false;
  }
  const target = EntIndexToHScript(args.entindex_target);
  if (!target?.IsBaseNPC()) return false;
  const range = ability.GetEffectiveCastRange(unit.GetAbsOrigin(), target);
  return (
    unit.IsPositionInRange(target.GetAbsOrigin(), range) &&
    UnitFilter(
      target,
      ability.GetAbilityTargetTeam(),
      ability.GetAbilityTargetType(),
      ability.GetAbilityTargetFlags(),
      unit.GetTeamNumber(),
    ) === UnitFilterResult.SUCCESS
  );
}

function consumeChargeOrder(args: ExecuteOrderFilterEvent, unitIndex: EntityIndex): boolean {
  const charge = activeCharges.get(unitIndex);
  if (!charge) return false;
  const unit = charge.GetParent();
  if (unit.IsFeared() || unit.IsTaunted()) return false;

  switch (args.order_type) {
    case UnitOrder.STOP:
    case UnitOrder.HOLD_POSITION:
      charge.Destroy();
      return false;
    case UnitOrder.MOVE_TO_POSITION:
      charge.redirect(Vector(args.position_x, args.position_y, args.position_z));
      return true;
    case UnitOrder.CAST_TARGET:
      return !canCastPlanarPocket(args, unit);
    case UnitOrder.CAST_NO_TARGET:
    case UnitOrder.CAST_TOGGLE: {
      if (args.entindex_ability <= 0) return true;
      const ability = EntIndexToHScript(args.entindex_ability) as CDOTABaseAbility | undefined;
      if (!ability) return true;
      const flags = GetAbilityBehaviorBits(ability);
      return (
        (flags & AbilityBehavior.IMMEDIATE) === 0 ||
        (flags & AbilityBehavior.CHANNELLED) !== 0 ||
        ability.GetCastPoint() > 0
      );
    }
    case UnitOrder.MOVE_TO_DIRECTION:
    case UnitOrder.MOVE_RELATIVE:
    case UnitOrder.MOVE_TO_TARGET:
    case UnitOrder.ATTACK_MOVE:
    case UnitOrder.ATTACK_TARGET:
    case UnitOrder.PATROL:
    case UnitOrder.CAST_POSITION:
    case UnitOrder.CAST_TARGET_TREE:
    case UnitOrder.CAST_RUNE:
    case UnitOrder.CAST_RIVER_PAINT:
    case UnitOrder.VECTOR_TARGET_POSITION:
    case UnitOrder.DROP_ITEM:
    case UnitOrder.GIVE_ITEM:
    case UnitOrder.PICKUP_ITEM:
    case UnitOrder.PICKUP_RUNE:
      return true;
    default:
      return false;
  }
}

/** Preserve native charge while allowing the rest of a selection to act on the same order. */
export function interceptChargeOrder(args: ExecuteOrderFilterEvent): boolean {
  if (activeCharges.size === 0 || args.issuer_player_id_const < 0) return false;
  let kept = 0;
  let total = 0;
  while (args.units[String(total)] !== undefined) {
    const unitIndex = args.units[String(total)];
    if (!consumeChargeOrder(args, unitIndex)) {
      if (kept !== total) args.units[String(kept)] = unitIndex;
      kept++;
    }
    total++;
  }
  for (let slot = kept; slot < total; slot++) delete args.units[String(slot)];
  return total > 0 && kept === 0;
}
