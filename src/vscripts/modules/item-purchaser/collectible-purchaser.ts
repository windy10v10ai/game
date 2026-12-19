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
  reboundTo: CBaseEntity | undefined,
): boolean {
  // 重新入包会再次触发入包事件。只比较购买者的话，改购买者不生效时会无限重来。
  return COLLECTIBLE_ITEMS.has(itemName) && purchaser !== holder && reboundTo !== holder;
}

/**
 * 原版配方只认购买者是持有者的组件。碎片、龙珠、融合符文可共享且不可卖，
 * 队友转手后购买者仍是原主，会卡住合成，所以进包时改成持有者并重新入包，让引擎重新检查堆叠与配方。
 * 只处理这几类不可卖物品，普通装备改购买者会让接收者能卖掉换钱。
 */
export class CollectiblePurchaser {
  private readonly reboundTo = new WeakMap<CDOTA_Item, CDOTA_BaseNPC>();

  constructor() {
    ListenToGameEvent('dota_inventory_item_added', (keys) => this.onItemAdded(keys), this);
  }

  private onItemAdded(event: GameEventProvidedProperties & DotaInventoryItemAddedEvent): void {
    if (!COLLECTIBLE_ITEMS.has(event.itemname)) return;
    // 引擎还在处理入包，等下一帧再改，被并入堆叠的物品此时已经不存在。
    // 延迟不能是 0：实际生效的 Timers 可能在同一帧里接着执行新建的 0 秒定时器。
    Timers.CreateTimer(FrameTime(), () =>
      this.rebind(event.item_entindex, event.inventory_parent_entindex),
    );
  }

  private rebind(itemIndex: EntityIndex, holderIndex: EntityIndex): void {
    const item = EntIndexToHScript(itemIndex) as CDOTA_Item | undefined;
    const holder = EntIndexToHScript(holderIndex) as CDOTA_BaseNPC | undefined;
    if (!item || !IsValidEntity(item) || !holder || !holder.IsBaseNPC() || !holder.IsRealHero()) {
      return;
    }
    const reboundTo = this.reboundTo.get(item);
    // 玩家反馈日志用：改过一次仍对不上，说明这类持有者改购买者不生效
    if (reboundTo === holder && item.GetPurchaser() !== holder) {
      print(
        `[CollectiblePurchaser] purchaser not applied: ${item.GetAbilityName()} on ${holder.GetUnitName()}`,
      );
    }
    if (!needsPurchaserRebind(item.GetAbilityName(), item.GetPurchaser(), holder, reboundTo))
      return;

    let inInventory = false;
    for (let slot = InventorySlot.SLOT_1; slot <= InventorySlot.SLOT_9; slot++) {
      if (holder.GetItemInSlot(slot) === item) {
        inInventory = true;
        break;
      }
    }
    if (!inInventory) return;

    this.reboundTo.set(item, holder);
    item.SetPurchaser(holder);
    holder.TakeItem(item);
    holder.AddItem(item);
  }
}
