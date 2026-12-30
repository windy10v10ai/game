import { MODIFIER_NAME as INVENTORY_SLOT_UNLOCK } from '../../items/ts_items/item_inventory_slot_unlock';
import { ModifierHelper } from '../helper/modifier-helper';

const BOTTLE = 'item_treasure_bottle';
const BOTTLE_REGEN = 'modifier_bottle_regeneration';
const SUPPLEMENTAL_REGEN = 'modifier_item_treasure_bottle_regen';
const REGEN_CHECK_INTERVAL = 1 / 30;
const RUNE_ABSORB = 'modifier_item_treasure_bottle_rune_absorb';

export class EventTreasureBottle {
  constructor() {
    ListenToGameEvent(
      'dota_item_used',
      (event) => {
        if (event.itemname !== BOTTLE) return;

        // The event precedes modifier creation and scripted casts may omit the player ID.
        Timers.CreateTimer(FrameTime(), () => this.ApplyMissingRegeneration());
      },
      this,
    );
    ListenToGameEvent(
      'dota_rune_activated_server',
      (event) => this.AbsorbRune(event.PlayerID, event.rune),
      this,
    );
  }

  private AbsorbRune(playerId: PlayerID, rune: RuneType): void {
    const powerRunes = [
      RuneType.DOUBLEDAMAGE,
      RuneType.HASTE,
      RuneType.ILLUSION,
      RuneType.INVISIBILITY,
      RuneType.REGENERATION,
      RuneType.ARCANE,
      RuneType.SHIELD,
    ];
    if (!powerRunes.includes(rune)) return;

    const hero = PlayerResource.GetSelectedHeroEntity(playerId);
    if (!hero) return;
    const bottle = this.FindCarriedBottle(hero);
    if (!bottle) return;

    const bonus = bottle.GetSpecialValueFor('permanent_all_stats');
    hero.ModifyStrength(bonus);
    hero.ModifyAgility(bonus);
    hero.ModifyIntellect(bonus);

    if (!hero.HasModifier(RUNE_ABSORB)) {
      ModifierHelper.applyItemDataDrivenModifier(hero, hero, RUNE_ABSORB, {});
    }
    hero.FindModifierByName(RUNE_ABSORB)?.IncrementStackCount();
  }

  private FindCarriedBottle(hero: CDOTA_BaseNPC_Hero): CDOTA_Item | undefined {
    const unlockedSlots = hero.GetModifierStackCount(INVENTORY_SLOT_UNLOCK, hero);
    for (let slot = InventorySlot.SLOT_1; slot < InventorySlot.SLOT_7 + unlockedSlots; slot++) {
      const item = hero.GetItemInSlot(slot);
      if (item?.GetAbilityName() === BOTTLE) return item;
    }
    return undefined;
  }

  private ApplyMissingRegeneration(): void {
    for (const hero of HeroList.GetAllHeroes()) {
      const nativeRegen = this.FindBottleRegeneration(hero);
      const duration = nativeRegen?.GetRemainingTime() ?? 0;
      if (duration <= 0) continue;

      const existing = hero.FindModifierByName(SUPPLEMENTAL_REGEN);
      if (existing) {
        existing.SetDuration(duration, false);
        continue;
      }

      ModifierHelper.applyItemDataDrivenModifier(hero, hero, SUPPLEMENTAL_REGEN, { duration });
      const applied = hero.FindModifierByName(SUPPLEMENTAL_REGEN);
      if (!applied) continue;

      Timers.CreateTimer(REGEN_CHECK_INTERVAL, () => {
        if (applied.IsNull()) return undefined;
        if (this.FindBottleRegeneration(hero)) return REGEN_CHECK_INTERVAL;
        applied.Destroy();
        return undefined;
      });
    }
  }

  private FindBottleRegeneration(hero: CDOTA_BaseNPC_Hero): CDOTA_Buff | undefined {
    if (hero.IsNull()) return undefined;
    return hero.FindAllModifiersByName(BOTTLE_REGEN).find((modifier) => {
      const item = modifier.GetAbility();
      return item !== undefined && !item.IsNull() && item.GetAbilityName() === BOTTLE;
    });
  }
}
