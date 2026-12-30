import {
  MAX_UNLOCKED_ITEM_SLOTS,
  MODIFIER_NAME as SLOT_UNLOCK,
} from '../../items/ts_items/item_inventory_slot_unlock';
import { BaseModifier, registerModifier } from '../../utils/dota_ts_adapter';

const WINGS = 'item_wings_of_haste';
const CONSUMED_WINGS = 'modifier_item_wings_of_haste_consumed';

interface Shoe {
  speed?: string;
  meleeRanged?: boolean;
  statsModifier?: string;
}

// Boots are not tagged in KV, so every new boot item must be added here or it grants no damage.
const sabatons: Shoe = { meleeRanged: true };
const shoes: Record<string, Shoe | undefined> = {
  item_boots: {},
  item_phase_boots: { meleeRanged: true },
  item_power_treads: { meleeRanged: true },
  item_travel_boots: {},
  item_travel_boots_2: {},
  item_tranquil_boots: {},
  item_arcane_boots: { speed: 'bonus_movement' },
  item_guardian_greaves: { speed: 'bonus_movement' },
  item_guardian_greaves_artifact: { speed: 'bonus_movement' },
  item_guardian_greaves_copy: { speed: 'bonus_movement' },
  item_boots_of_bearing: {},
  item_boots_of_bearing_2: {},
  item_force_boots: {},
  item_woodland_striders: {},
  item_berserkers_sabatons: sabatons,
  item_berserkers_sabatons_copy: sabatons,
  item_armlet_plus: sabatons,
  item_armlet_pro_max: sabatons,
  item_armlet_light: sabatons,
  item_armlet_dark: sabatons,
  item_armlet_artifact: sabatons,
  item_adi_king: { statsModifier: 'modifier_item_adi_king_stats' },
  item_adi_king_plus: { statsModifier: 'modifier_item_adi_king_plus_stats' },
  item_hawkeye_fighter: { statsModifier: 'modifier_item_hawkeye_fighter_stats' },
  item_wings_of_haste: {},
};

const statBonuses: Record<string, number | undefined> = {};

function dataDrivenSpeed(itemName: string, modifierName: string, property: string): number {
  let speed = statBonuses[modifierName];
  if (speed === undefined) {
    const kv = GetAbilityKeyValuesByName(itemName) as {
      Modifiers?: Record<string, { Properties?: Record<string, string | number> }>;
    };
    speed = tonumber(kv.Modifiers?.[modifierName]?.Properties?.[property]) ?? 0;
    statBonuses[modifierName] = speed;
  }
  return speed;
}

// Boots speed does not stack in Dota, so only the fastest pair counts.
function shoeSpeed(parent: CDOTA_BaseNPC, item: CDOTA_Item | undefined): number {
  if (!item) return 0;
  const name = item.GetAbilityName();
  const shoe = shoes[name];
  if (!shoe || item.GetItemState() !== 1 || !item.IsActivated() || item.IsMuted()) return 0;

  const modifierName = item.GetIntrinsicModifierName();
  const intrinsic = modifierName && modifierName !== '' ? modifierName : 'modifier_' + name;
  if (!parent.FindAllModifiersByName(intrinsic).some((modifier) => modifier.GetAbility() === item))
    return 0;

  if (shoe.statsModifier) {
    if (!parent.HasModifier(shoe.statsModifier)) return 0;
    return dataDrivenSpeed(
      'item_apply_modifiers',
      shoe.statsModifier,
      'MODIFIER_PROPERTY_MOVESPEED_BONUS_CONSTANT',
    );
  }
  let key = shoe.speed ?? 'bonus_movement_speed';
  if (shoe.meleeRanged) {
    key = parent.IsRangedAttacker() ? 'bonus_movement_speed_ranged' : 'bonus_movement_speed_melee';
  } else if (name === 'item_tranquil_boots' && !item.IsCooldownReady()) {
    key = 'broken_movement_speed';
  }
  return item.GetSpecialValueFor(key);
}

@registerModifier('abilities/ts_abilities/modifier_spirit_breaker_awaken_boots')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_spirit_breaker_awaken_boots extends BaseModifier {
  IsHidden(): boolean {
    return false;
  }

  IsPurgable(): boolean {
    return false;
  }

  RemoveOnDeath(): boolean {
    return false;
  }

  GetTexture(): string {
    return 'spirit_breaker_greater_bash';
  }

  OnCreated(): void {
    if (IsServer()) this.Recalculate();
  }

  Recalculate(): void {
    const parent = this.GetParent();
    let best = parent.HasModifier(CONSUMED_WINGS)
      ? dataDrivenSpeed(WINGS, CONSUMED_WINGS, 'MODIFIER_PROPERTY_MOVESPEED_BONUS_UNIQUE')
      : 0;
    const unlocked = Math.min(
      parent.GetModifierStackCount(SLOT_UNLOCK, parent),
      MAX_UNLOCKED_ITEM_SLOTS,
    );
    for (let slot = 0; slot < InventorySlot.SLOT_7 + unlocked; slot++) {
      best = math.max(best, shoeSpeed(parent, parent.GetItemInSlot(slot)));
    }
    best = math.max(
      best,
      shoeSpeed(parent, parent.GetItemInSlot(InventorySlot.NEUTRAL_ACTIVE_SLOT)),
    );
    if (best !== this.GetStackCount()) this.SetStackCount(best);
  }

  DeclareFunctions(): ModifierFunction[] {
    return [ModifierFunction.BASEDAMAGEOUTGOING_PERCENTAGE];
  }

  GetModifierBaseDamageOutgoing_Percentage(): number {
    return this.GetStackCount();
  }
}
