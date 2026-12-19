import { needsPurchaserRebind } from './collectible-purchaser';

describe('needsPurchaserRebind', () => {
  const holder = {} as CBaseEntity;
  const other = {} as CBaseEntity;

  it('rebinds a collectible item bought by someone else', () => {
    expect(needsPurchaserRebind('item_treasure_attribute_fragment', other, holder, undefined)).toBe(
      true,
    );
    expect(needsPurchaserRebind('item_dragon_ball_7', undefined, holder, undefined)).toBe(true);
  });

  it('keeps a collectible item that already belongs to the holder', () => {
    expect(needsPurchaserRebind('item_fusion_life', holder, holder, undefined)).toBe(false);
  });

  it('rebinds once per holder even if the purchaser never changes', () => {
    expect(needsPurchaserRebind('item_dragon_ball_1', other, holder, holder)).toBe(false);
    expect(needsPurchaserRebind('item_dragon_ball_1', other, holder, other)).toBe(true);
  });

  it('never rebinds sellable gear', () => {
    expect(needsPurchaserRebind('item_blink', other, holder, undefined)).toBe(false);
  });
});
