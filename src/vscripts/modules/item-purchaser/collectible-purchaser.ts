export const COLLECTIBLE_ITEMS = new Set([
  'item_treasure_attribute_fragment',
  'item_treasure_inventory_fragment',
  'item_treasure_passive_fragment',
  'item_dragon_ball_1',
  'item_dragon_ball_2',
  'item_dragon_ball_3',
  'item_dragon_ball_4',
  'item_dragon_ball_5',
  'item_dragon_ball_6',
  'item_dragon_ball_7',
  'item_fusion_hawkeye',
  'item_fusion_forbidden',
  'item_fusion_brutal',
  'item_fusion_beast',
  'item_fusion_life',
  'item_fusion_shadow',
  'item_fusion_magic',
  'item_fusion_agile',
]);

export function needsPurchaserRebind(
  itemName: string,
  purchaser: CBaseEntity | undefined,
  holder: CBaseEntity,
): boolean {
  return COLLECTIBLE_ITEMS.has(itemName) && purchaser !== holder;
}

/**
 * 原版配方只认购买者是持有者的组件。碎片、龙珠、融合符文可共享且不可卖，
 * 队友转手后购买者仍是原主，会卡住合成，所以进包时改成持有者并重新入包，让引擎重新检查堆叠与配方。
 * 只处理这几类不可卖物品，普通装备改购买者会让接收者能卖掉换钱。
 */
export class CollectiblePurchaser {
  constructor() {
    ListenToGameEvent('dota_inventory_item_added', (keys) => this.onItemAdded(keys), this);
  }

  private onItemAdded(event: GameEventProvidedProperties & DotaInventoryItemAddedEvent): void {
    if (!COLLECTIBLE_ITEMS.has(event.itemname)) return;
    // 引擎还在处理入包，等下一帧再改，被并入堆叠的物品此时已经不存在。
    Timers.CreateTimer(0, () => this.rebind(event.item_entindex, event.inventory_parent_entindex));
  }

  private rebind(itemIndex: EntityIndex, holderIndex: EntityIndex): void {
    const item = EntIndexToHScript(itemIndex) as CDOTA_Item | undefined;
    const holder = EntIndexToHScript(holderIndex) as CDOTA_BaseNPC | undefined;
    if (!item || !IsValidEntity(item) || !holder || !holder.IsBaseNPC() || !holder.IsRealHero()) {
      return;
    }
    if (!needsPurchaserRebind(item.GetAbilityName(), item.GetPurchaser(), holder)) return;

    let inInventory = false;
    for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.SLOT_9; slot++) {
      if (holder.GetItemInSlot(slot) === item) {
        inInventory = true;
        break;
      }
    }
    if (!inInventory) return;

    item.SetPurchaser(holder);
    // 小熊和天穹守望者分身的购买者始终是主英雄，改不成功。重新入包又会触发入包事件，
    // 继续下去会无限重来，卡死整局。
    if (item.GetPurchaser() !== holder) return;

    holder.TakeItem(item);
    holder.AddItem(item);
  }
}
