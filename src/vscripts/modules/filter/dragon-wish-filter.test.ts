import { DragonWishFilter } from './dragon-wish-filter';
import { activeCharges } from './charge-redirect';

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

  describe('awakened charge orders', () => {
    const hero = 7 as EntityIndex;
    const summon = 9 as EntityIndex;
    const session = {
      GetParent: () => entities[hero] as CDOTA_BaseNPC,
      redirect: jest.fn(),
      Destroy: jest.fn(),
    };

    beforeEach(() => {
      jest.clearAllMocks();
      global.Vector = (x: number, y: number, z: number) => ({ x, y, z });
      entities[hero] = {
        IsFeared: () => false,
        IsTaunted: () => false,
      };
      activeCharges.set(
        hero,
        session as unknown as NonNullable<ReturnType<typeof activeCharges.get>>,
      );
    });

    afterEach(() => activeCharges.clear());

    it('redirects the hero and retains the rest of a group move in the original order', () => {
      const order = {
        ...createOrder(),
        order_type: UnitOrder.MOVE_TO_POSITION,
        units: { '0': hero, '1': summon, '2': 11 as EntityIndex },
        position_x: 80,
      };
      expect(orderFilter(order)).toBe(true);
      expect(order.units).toEqual({ '0': summon, '1': 11 });
      expect(session.redirect).toHaveBeenCalledWith({ x: 80, y: 0, z: 0 });
    });

    it('keeps a targeted charge locked on its enemy after a ground order', () => {
      session.redirect.mockReturnValue(false);
      expect(
        orderFilter({
          ...createOrder(),
          units: { '0': hero },
          order_type: UnitOrder.MOVE_TO_POSITION,
        }),
      ).toBe(false);
    });

    it('leaves a forced attack to the engine and suppresses the same player order', () => {
      const order = { ...createOrder(), units: { '0': hero }, order_type: UnitOrder.ATTACK_TARGET };
      expect(orderFilter({ ...order, issuer_player_id_const: -1 as PlayerID })).toBe(true);
      expect(orderFilter(order)).toBe(false);
    });

    it('allows rearranging inventory while blocking an order to walk to a dropped item', () => {
      const order = { ...createOrder(), units: { '0': hero } };
      expect(orderFilter({ ...order, order_type: UnitOrder.MOVE_ITEM })).toBe(true);
      expect(orderFilter({ ...order, order_type: UnitOrder.PICKUP_ITEM })).toBe(false);
    });

    it.each([
      ['spirit_breaker_planar_pocket', 800, UnitFilterResult.SUCCESS, true],
      ['spirit_breaker_planar_pocket', 801, UnitFilterResult.SUCCESS, false],
      ['spirit_breaker_planar_pocket', 800, UnitFilterResult.FAIL_DEAD, false],
      ['spirit_breaker_nether_strike', 800, UnitFilterResult.SUCCESS, false],
    ])(
      'filters %s at distance %i with target result %i',
      (name, distance, targetResult, allowed) => {
        Object.assign(entities[hero] as CDOTA_BaseNPC, {
          GetTeamNumber: () => DotaTeam.GOODGUYS,
          GetAbsOrigin: () => ({ x: 0 }),
          IsPositionInRange: (position: Vector, range: number) => position.x <= range,
        });
        entities[1] = {
          GetAbilityName: () => name,
          GetCaster: () => entities[hero],
          GetEffectiveCastRange: () => 800,
          GetAbilityTargetTeam: () => UnitTargetTeam.BOTH,
          GetAbilityTargetType: () => UnitTargetType.HERO,
          GetAbilityTargetFlags: () => UnitTargetFlags.NONE,
        };
        entities[2] = { IsBaseNPC: () => true, GetAbsOrigin: () => ({ x: distance }) };
        global.UnitFilter = () => targetResult;
        expect(orderFilter({ ...createOrder(), units: { '0': hero } })).toBe(allowed);
      },
    );

    it.each([UnitOrder.STOP, UnitOrder.HOLD_POSITION])('ends the charge for order %i', (type) => {
      const order = { ...createOrder(), units: { '0': hero, '1': summon }, order_type: type };
      expect(orderFilter(order)).toBe(true);
      expect(order.units).toEqual({ '0': hero, '1': summon });
      expect(session.Destroy).toHaveBeenCalledTimes(1);
    });

    it.each([
      [AbilityBehavior.IMMEDIATE, 0, true],
      [{ toString: () => String(2 ** 40 + AbilityBehavior.IMMEDIATE) }, 0, true],
      [AbilityBehavior.IMMEDIATE | AbilityBehavior.CHANNELLED, 0, false],
      [2 ** 40 + AbilityBehavior.IMMEDIATE + AbilityBehavior.CHANNELLED, 0, false],
      [AbilityBehavior.NO_TARGET, 0.5, false],
    ])(
      'handles no-target casts with behavior %i and cast point %f',
      (behavior, castPoint, allowed) => {
        global.type = (value: unknown) => typeof value;
        global.tostring = String;
        global.tonumber = Number;
        entities[1] = {
          GetAbilityName: () => 'charge_test_ability',
          GetBehavior: () => behavior,
          GetCastPoint: () => castPoint,
        };
        expect(
          orderFilter({
            ...createOrder(),
            units: { '0': hero },
            order_type: UnitOrder.CAST_NO_TARGET,
          }),
        ).toBe(allowed);
      },
    );
  });
});
