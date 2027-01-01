import { DragonWishFilter } from './dragon-wish-filter';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare let global: any;

describe('DragonWishFilter', () => {
  let orderFilter: (event: ExecuteOrderFilterEvent) => boolean;
  let entities: Record<number, unknown>;

  beforeEach(() => {
    entities = {};
    global.EntIndexToHScript = jest.fn((index: number) => entities[index]);
    global.GameRules = {
      GetGameModeEntity: jest.fn().mockReturnValue({
        SetExecuteOrderFilter: jest.fn((filter) => {
          orderFilter = filter;
        }),
      }),
    };

    new DragonWishFilter();
  });

  function createOrder(abilityIndex = 1, targetIndex = 2): ExecuteOrderFilterEvent {
    return {
      units: {},
      entindex_target: targetIndex as EntityIndex,
      entindex_ability: abilityIndex as EntityIndex,
      issuer_player_id_const: 0 as PlayerID,
      sequence_number_const: 0,
      queue: 0,
      order_type: UnitOrder.CAST_TARGET,
      position_x: 0,
      position_y: 0,
      position_z: 0,
      shop_item_name: '',
    };
  }

  it.each([
    ['item_berserkers_sabatons_copy', false],
    ['item_aether_lens_copy', false],
    ['item_guardian_greaves_copy', false],
    ['item_ultimate_scepter_copy', false],
    ['item_ultimate_scepter', true],
    ['item_recipe_ultimate_scepter_2', true],
  ])('handles the purchase of %s', (itemName, allowed) => {
    const order = {
      ...createOrder(),
      order_type: UnitOrder.PURCHASE_ITEM,
      shop_item_name: itemName,
    };

    expect(orderFilter(order)).toBe(allowed);
  });

  it('blocks Culling Blade against the Dragon immortality spirit state', () => {
    entities[1] = { GetAbilityName: () => 'axe_culling_blade' };
    entities[2] = {
      HasModifier: () => true,
    };

    expect(orderFilter(createOrder())).toBe(false);
  });

  it('allows Culling Blade when the target has no green immortality spirit state', () => {
    entities[1] = { GetAbilityName: () => 'axe_culling_blade' };
    entities[2] = { HasModifier: () => false };

    expect(orderFilter(createOrder())).toBe(true);
  });

  it('does not block other targeted abilities', () => {
    entities[1] = { GetAbilityName: () => 'lion_finger_of_death' };
    entities[2] = {
      HasModifier: () => true,
    };

    expect(orderFilter(createOrder())).toBe(true);
  });

  it('turns a click on an autocast shell into an autocast toggle and drops the order', () => {
    const toggleAutoCast = jest.fn();
    entities[1] = {
      GetAbilityName: () => 'legion_commander_auto_duel',
      ToggleAutoCast: toggleAutoCast,
    };

    const order = { ...createOrder(), order_type: UnitOrder.CAST_NO_TARGET };

    expect(orderFilter(order)).toBe(false);
    expect(toggleAutoCast).toHaveBeenCalledTimes(1);
  });

  it('lets other no-target casts through without toggling', () => {
    const toggleAutoCast = jest.fn();
    entities[1] = { GetAbilityName: () => 'item_blink', ToggleAutoCast: toggleAutoCast };

    const order = { ...createOrder(), order_type: UnitOrder.CAST_NO_TARGET };

    expect(orderFilter(order)).toBe(true);
    expect(toggleAutoCast).not.toHaveBeenCalled();
  });
});
