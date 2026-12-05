import {
  MAX_UNLOCKED_ITEM_SLOTS,
  MODIFIER_NAME as SLOT_UNLOCK,
} from '../../items/ts_items/item_inventory_slot_unlock';
import {
  BaseAbility,
  BaseModifier,
  registerAbility,
  registerModifier,
} from '../../utils/dota_ts_adapter';

const PASSIVE = 'special_bonus_unique_spirit_breaker_upgrade';
const BASH = 'spirit_breaker_greater_bash';
const WINGS = 'item_wings_of_haste';
const CONSUMED_WINGS = 'modifier_item_wings_of_haste_consumed';

interface Shoe {
  family?: string;
  speed?: string;
  meleeRanged?: boolean;
  statsModifier?: string;
}

const sabatons: Shoe = { family: 'item_berserkers_sabatons', meleeRanged: true };
const shoes: Record<string, Shoe | undefined> = {
  item_boots: {},
  item_phase_boots: { meleeRanged: true },
  item_power_treads: { meleeRanged: true },
  item_travel_boots: {},
  item_travel_boots_2: { family: 'item_travel_boots' },
  item_tranquil_boots: {},
  item_arcane_boots: { speed: 'bonus_movement' },
  item_guardian_greaves: { speed: 'bonus_movement' },
  item_guardian_greaves_artifact: { family: 'item_guardian_greaves', speed: 'bonus_movement' },
  item_boots_of_bearing: {},
  item_boots_of_bearing_2: { family: 'item_boots_of_bearing' },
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
  item_adi_king_plus: {
    family: 'item_adi_king',
    statsModifier: 'modifier_item_adi_king_plus_stats',
  },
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

function collectShoe(
  parent: CDOTA_BaseNPC,
  item: CDOTA_Item | undefined,
  bonuses: Record<string, number>,
): void {
  if (!item) return;
  const name = item.GetAbilityName();
  const shoe = shoes[name];
  if (!shoe || item.GetItemState() !== 1 || !item.IsActivated() || item.IsMuted()) return;

  const family = shoe.family ?? name;
  const modifierName = item.GetIntrinsicModifierName();
  const intrinsic = modifierName && modifierName !== '' ? modifierName : 'modifier_' + family;
  if (!parent.FindAllModifiersByName(intrinsic).some((modifier) => modifier.GetAbility() === item))
    return;

  let speed: number;
  if (shoe.statsModifier) {
    if (!parent.HasModifier(shoe.statsModifier)) return;
    speed = dataDrivenSpeed(
      'item_apply_modifiers',
      shoe.statsModifier,
      'MODIFIER_PROPERTY_MOVESPEED_BONUS_CONSTANT',
    );
  } else {
    let key = shoe.speed ?? 'bonus_movement_speed';
    if (shoe.meleeRanged) {
      key = parent.IsRangedAttacker()
        ? 'bonus_movement_speed_ranged'
        : 'bonus_movement_speed_melee';
    } else if (name === 'item_tranquil_boots' && !item.IsCooldownReady()) {
      key = 'broken_movement_speed';
    }
    speed = item.GetSpecialValueFor(key);
  }
  bonuses[family] = Math.max(bonuses[family] ?? 0, speed);
}

@registerAbility(PASSIVE)
export class SpecialBonusUniqueSpiritBreakerUpgrade extends BaseAbility {
  GetIntrinsicModifierName(): string {
    return modifier_special_bonus_unique_spirit_breaker_upgrade.name;
  }

  OnHeroCalculateStatBonus(): void {
    if (!IsServer()) return;
    const modifier = this.GetCaster().FindModifierByName(this.GetIntrinsicModifierName()) as
      | modifier_special_bonus_unique_spirit_breaker_upgrade
      | undefined;
    modifier?.RefreshBashRatio();
  }
}

@registerModifier('abilities/ts_abilities/special_bonus_unique_spirit_breaker_upgrade')
// eslint-disable-next-line @typescript-eslint/naming-convention
export class modifier_special_bonus_unique_spirit_breaker_upgrade extends BaseModifier {
  private bashRatio?: number;
  private killsAtAwakening?: number;
  private speedPerKill = 0;
  private killSpeed = 0;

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
    if (!IsServer()) return;
    const parent = this.GetParent();
    if (parent.IsRealHero() && parent.GetPlayerOwnerID() >= 0) {
      this.killsAtAwakening = PlayerResource.GetKills(parent.GetPlayerOwnerID());
      this.speedPerKill = this.GetAbility()!.GetSpecialValueFor('speed_per_kill');
      this.SetHasCustomTransmitterData(true);
    }
    Timers.CreateTimer(0, () => {
      if (!this.IsNull()) this.RefreshBashRatio(true);
    });
    this.OnIntervalThink();
    this.StartIntervalThink(0.25);
  }

  // Greater Bash caches its ratio, including any talent already learned.
  RefreshBashRatio(force = false): void {
    const parent = this.GetParent();
    const bash = parent.FindAbilityByName(BASH);
    if (!bash || bash.GetLevel() === 0) return;
    const ratio = bash.GetSpecialValueFor('damage');
    if (!force && this.bashRatio === ratio) return;
    const intrinsic = parent.FindModifierByName(bash.GetIntrinsicModifierName());
    if (intrinsic) {
      this.bashRatio = ratio;
      intrinsic.ForceRefresh();
    }
  }

  OnIntervalThink(): void {
    this.RefreshBashRatio();
    const parent = this.GetParent();
    // Use credited hero kills so assists, illusions and reincarnation don't grant speed.
    if (this.killsAtAwakening !== undefined) {
      const kills = PlayerResource.GetKills(parent.GetPlayerOwnerID()) - this.killsAtAwakening;
      const speed = kills * this.speedPerKill;
      if (speed > this.killSpeed) {
        this.killSpeed = speed;
        this.SendBuffRefreshToClients();
      }
    }
    const bonuses: Record<string, number> = {};
    if (parent.HasModifier(CONSUMED_WINGS)) {
      bonuses[WINGS] = dataDrivenSpeed(
        WINGS,
        CONSUMED_WINGS,
        'MODIFIER_PROPERTY_MOVESPEED_BONUS_UNIQUE',
      );
    }
    const unlocked = Math.min(
      parent.GetModifierStackCount(SLOT_UNLOCK, parent),
      MAX_UNLOCKED_ITEM_SLOTS,
    );
    for (let slot = 0; slot < InventorySlot.SLOT_7 + unlocked; slot++) {
      collectShoe(parent, parent.GetItemInSlot(slot), bonuses);
    }
    collectShoe(parent, parent.GetItemInSlot(InventorySlot.NEUTRAL_ACTIVE_SLOT), bonuses);

    let total = 0;
    for (const [, speed] of pairs(bonuses)) total += speed;
    if (total !== this.GetStackCount()) this.SetStackCount(total);
  }

  DeclareFunctions(): ModifierFunction[] {
    return [
      ModifierFunction.IGNORE_MOVESPEED_LIMIT,
      ModifierFunction.MOVESPEED_BONUS_CONSTANT,
      ModifierFunction.BASEDAMAGEOUTGOING_PERCENTAGE,
      ModifierFunction.OVERRIDE_ABILITY_SPECIAL,
      ModifierFunction.OVERRIDE_ABILITY_SPECIAL_VALUE,
    ];
  }

  AddCustomTransmitterData(): { killSpeed: number } {
    return { killSpeed: this.killSpeed };
  }

  HandleCustomTransmitterData(data: { killSpeed: number }): void {
    this.killSpeed = data.killSpeed;
  }

  GetModifierMoveSpeedBonus_Constant(): number {
    return this.killSpeed;
  }

  GetModifierIgnoreMovespeedLimit(): 1 {
    return 1;
  }

  GetModifierBaseDamageOutgoing_Percentage(): number {
    return this.GetStackCount();
  }

  GetModifierOverrideAbilitySpecial(event: ModifierOverrideAbilitySpecialEvent): 0 | 1 {
    return IsServer() &&
      event.ability_special_value === 'damage' &&
      event.ability.GetAbilityName() === BASH
      ? 1
      : 0;
  }

  GetModifierOverrideAbilitySpecialValue(event: ModifierOverrideAbilitySpecialEvent): number {
    const level = event.ability_special_level;
    return (
      event.ability.GetLevelSpecialValueNoOverride('damage', level) +
      event.ability.GetLevelSpecialValueNoOverride('awaken_damage_bonus', level)
    );
  }
}
