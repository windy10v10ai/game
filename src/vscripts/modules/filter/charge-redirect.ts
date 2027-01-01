import type { modifier_spirit_breaker_awaken_charge } from '../../abilities/ts_abilities/spirit_breaker_charge_of_darkness_awaken';

const FREE_CHARGE = 'modifier_spirit_breaker_awaken_charge';

// A free charge has no enemy to steer by, so a ground order becomes its new destination instead.
// Returns true when the order was consumed.
export function redirectFreeCharge(args: ExecuteOrderFilterEvent): boolean {
  if (args.order_type !== UnitOrder.MOVE_TO_POSITION) return false;
  // Mixed selections keep their order so the other units still move.
  if (args.units['1'] !== undefined) return false;
  const unit = EntIndexToHScript(args.units['0']) as CDOTA_BaseNPC | undefined;
  const charge = unit?.FindModifierByName(FREE_CHARGE) as
    | modifier_spirit_breaker_awaken_charge
    | undefined;
  return charge?.redirect(Vector(args.position_x, args.position_y, args.position_z)) ?? false;
}
