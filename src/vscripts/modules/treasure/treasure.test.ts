/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

jest.mock('../../modifiers/global/modifier_treasure_chest', () => ({
  modifier_treasure_chest: { name: 'modifier_treasure_chest' },
}));

jest.mock('../../modifiers/global/modifier_treasure_courier', () => ({
  modifier_treasure_courier: { name: 'modifier_treasure_courier' },
}));

jest.mock('../../api/analytics/ga4/ga4-treasure-tracker', () => ({
  GA4TreasureTracker: { SendOpen: jest.fn() },
  TreasureTier: { UNKNOWN: 0, INITIAL: 1, EASY: 2, JUNGLE: 3, HARD: 4 },
}));

global.print = jest.fn();

const listeners: Record<string, (keys: any) => void> = {};
global.ListenToGameEvent = jest.fn((event: string, cb: (keys: any) => void) => {
  listeners[event] = cb;
});

// Const enum values inlined at compile time; values must match @moddota/dota-lua-types
global.GameState = {
  INIT: 0,
  WAIT_FOR_PLAYERS_TO_LOAD: 1,
  CUSTOM_GAME_SETUP: 2,
  PLAYER_DRAFT: 3,
  HERO_SELECTION: 4,
  STRATEGY_TIME: 5,
  TEAM_SHOWCASE: 6,
  WAIT_FOR_MAP_TO_LOAD: 7,
  PRE_GAME: 8,
  SCENARIO_SETUP: 9,
  GAME_IN_PROGRESS: 10,
  POST_GAME: 11,
  DISCONNECT: 12,
};

global.DotaTeam = { GOODGUYS: 2, NEUTRALS: 5 };
global.ParticleAttachment = { ABSORIGIN: 0 };

global.Vector = jest.fn((x: number, y: number, z: number) => ({ x, y, z }));
global.RandomInt = jest.fn((min: number, _max: number) => min);
global.RandomFloat = jest.fn((min: number, max: number) => (min + max) / 2);
global.GetGroundHeight = jest.fn(() => 128);
global.FrameTime = jest.fn(() => 1 / 30);

global.Timers = { CreateTimer: jest.fn() };
global.ParticleManager = {
  CreateParticle: jest.fn(() => 1),
  ReleaseParticleIndex: jest.fn(),
};
global.EmitSoundOn = jest.fn();
global.EmitSoundOnClient = jest.fn();
global.EmitGlobalSound = jest.fn();
global.UTIL_Remove = jest.fn();

let entityIndexCounter = 1;
const createdUnits: any[] = [];
const createdCouriers: Array<{ unit: any; start: any }> = [];
const entitiesByIndex = new Map<number, any>();

global.EntIndexToHScript = jest.fn((index: number) => entitiesByIndex.get(index));
global.CreateUnitByName = jest.fn((unitName: string, location: any) => {
  const idx = entityIndexCounter++;
  let alive = true;

  const unit = {
    GetEntityIndex: () => idx,
    GetUnitName: () => unitName,
    IsNull: () => false,
    IsBaseNPC: () => true,
    IsAlive: () => alive,
    Kill: jest.fn(() => {
      alive = false;
    }),
    SetIdleAcquire: jest.fn(),
    SetAcquisitionRange: jest.fn(),
    AddNewModifier: jest.fn(),
    GetAbsOrigin: () => ({ x: 0, y: 0, z: 256 }),
    SetAbsOrigin: jest.fn(),
    SetForwardVector: jest.fn(),
  };

  if (unitName === 'npc_treasure_courier') {
    createdCouriers.push({ unit, start: location });
  } else {
    createdUnits.push(unit);
  }
  entitiesByIndex.set(idx, unit);
  return unit;
});

let mockState: number = global.GameState.CUSTOM_GAME_SETUP;
global.GameRules = {
  State_Get: () => mockState,
  Lottery: { Item: { onTriggered: jest.fn() } },
};

// 单人类玩家即可覆盖 openChest 的全队广播分支，避免过度构造多玩家场景
global.DOTA_MAX_TEAM_PLAYERS = 1;
const fakeTeamHero = { GetUnitName: () => 'npc_dota_hero_axe' };
global.PlayerResource = {
  IsValidPlayer: () => true,
  GetPlayer: () => ({}),
  GetSteamAccountID: () => 1000,
  GetSelectedHeroEntity: () => fakeTeamHero,
};

import { ItemLotteryPool } from '../lottery/item/item-lottery-helper';
import { Treasure } from './treasure';

describe('Treasure', () => {
  let treasure: Treasure;
  const fakeOpener = {
    GetUnitName: () => 'npc_dota_hero_axe',
    GetPlayerOwner: () => ({}),
    GetPlayerOwnerID: () => 0,
  } as any;

  beforeEach(() => {
    Object.keys(listeners).forEach((k) => delete listeners[k]);
    createdUnits.length = 0;
    createdCouriers.length = 0;
    entityIndexCounter = 1;
    entitiesByIndex.clear();
    mockState = global.GameState.CUSTOM_GAME_SETUP;
    global.DOTA_MAX_TEAM_PLAYERS = 1;
    global.RandomInt = jest.fn((min: number, _max: number) => min);
    global.RandomFloat = jest.fn((min: number, max: number) => (min + max) / 2);
    (global.CreateUnitByName as jest.Mock).mockClear();
    (global.Timers.CreateTimer as jest.Mock).mockClear();
    (global.EmitSoundOn as jest.Mock).mockClear();
    (global.EmitGlobalSound as jest.Mock).mockClear();
    (global.UTIL_Remove as jest.Mock).mockClear();
    (global.GameRules.Lottery.Item.onTriggered as jest.Mock).mockClear();
    treasure = new Treasure();
  });

  describe('spawn 上限与计数', () => {
    it('场上无宝箱时正常 spawn', () => {
      treasure.spawnOne();
      expect(treasure.getActiveChestCount()).toBe(1);
      expect(treasure.getSpawnCount()).toBe(1);
    });

    it('场上未达到上限时仍可再刷 1 只（救济兜底），spawnCount 继续累加', () => {
      treasure.spawnOne();
      treasure.spawnOne();
      expect(treasure.getActiveChestCount()).toBe(Treasure.MAX_ACTIVE_CHESTS);
      expect(treasure.getSpawnCount()).toBe(Treasure.MAX_ACTIVE_CHESTS);
    });

    it('场上达到上限时跳过，且 spawnCount 不增', () => {
      treasure.spawnOne();
      treasure.spawnOne();
      treasure.spawnOne();
      expect(treasure.getActiveChestCount()).toBe(Treasure.MAX_ACTIVE_CHESTS);
      expect(treasure.getSpawnCount()).toBe(Treasure.MAX_ACTIVE_CHESTS);
    });
    it('被外部击杀的宝箱不会永久占用 active slot', () => {
      treasure.spawnOne();
      treasure.spawnOne();

      expect(treasure.getActiveChestCount()).toBe(Treasure.MAX_ACTIVE_CHESTS);
      expect(treasure.getSpawnCount()).toBe(2);

      // 模拟神龙赐福：毁灭等外部机制直接 Kill 宝箱，
      // 没有经过 Treasure.openChest()
      createdUnits[0].Kill();

      treasure.spawnOne();

      expect(treasure.getActiveChestCount()).toBe(Treasure.MAX_ACTIVE_CHESTS);
      expect(treasure.getSpawnCount()).toBe(3);
      expect(createdUnits).toHaveLength(3);
    });

    it('开启后允许下次 spawn', () => {
      treasure.spawnOne();
      treasure.openChest(createdUnits[0], fakeOpener);
      treasure.spawnOne();
      expect(treasure.getActiveChestCount()).toBe(1);
      expect(treasure.getSpawnCount()).toBe(2);
    });
  });

  describe('点位池切换', () => {
    // 每次 spawn 后立刻 open，让 activeChests 清空 + spawnCount 递增
    const advance = (n: number) => {
      for (let i = 0; i < n; i++) {
        treasure.spawnOne();
        treasure.openChest(createdUnits[createdUnits.length - 1], fakeOpener);
      }
    };

    it('spawnCount === 0 用 INITIAL 池', () => {
      const point = treasure.getRandomSpawnPoint();
      expect(Treasure.SPAWN_POINTS_INITIAL).toContain(point);
    });

    it('spawnCount === 1 切到 EASY 池', () => {
      advance(1);
      const point = treasure.getRandomSpawnPoint();
      expect(Treasure.SPAWN_POINTS_RADIANT_EASY).toContain(point);
    });

    it('spawnCount === 4 进入 EASY+JUNGLE 过渡池', () => {
      advance(4);
      const point = treasure.getRandomSpawnPoint();
      const merged = [
        ...Treasure.SPAWN_POINTS_RADIANT_EASY,
        ...Treasure.SPAWN_POINTS_RADIANT_JUNGLE,
      ];
      expect(merged).toContain(point);
    });

    // RandomInt 取 max 时选中池子最后一个点，用来判断 HARD 是否已并入
    const pickLastOfPool = () => {
      global.RandomInt = jest.fn((_min: number, max: number) => max);
      const point = treasure.getRandomSpawnPoint();
      global.RandomInt = jest.fn((min: number, _max: number) => min);
      return point;
    };

    it('spawnCount === 11 仍是 EASY+JUNGLE 池，不刷 HARD', () => {
      advance(11);
      const jungle = Treasure.SPAWN_POINTS_RADIANT_JUNGLE;
      expect(treasure.getRandomSpawnPoint()).toBe(Treasure.SPAWN_POINTS_RADIANT_EASY[0]);
      expect(pickLastOfPool()).toBe(jungle[jungle.length - 1]);
    });

    it('spawnCount === 12 进入 EASY+JUNGLE+HARD 全池', () => {
      advance(12);
      const hard = Treasure.SPAWN_POINTS_RADIANT_HARD;
      expect(treasure.getRandomSpawnPoint()).toBe(Treasure.SPAWN_POINTS_RADIANT_EASY[0]);
      expect(pickLastOfPool()).toBe(hard[hard.length - 1]);
    });
  });

  describe('物品抽奖池映射', () => {
    it('uses the initial pool for the opening chest', () => {
      expect(Treasure.mapToLotteryPool(1)).toBe(ItemLotteryPool.INITIAL);
    });

    it('第 2~ 个藏宝箱使用 DEFAULT 池', () => {
      expect(Treasure.mapToLotteryPool(2)).toBe(ItemLotteryPool.DEFAULT);
    });

    it('第 ~9 个藏宝箱使用 PREMIUM 池', () => {
      expect(Treasure.mapToLotteryPool(9)).toBe(ItemLotteryPool.PREMIUM);
    });

    it('第 10 个起使用 ULTRA 池', () => {
      expect(Treasure.mapToLotteryPool(10)).toBe(ItemLotteryPool.ULTRA);
    });
  });

  describe('lowerPoolByOne 降级映射', () => {
    it('ULTRA 降为 PREMIUM', () => {
      expect(Treasure.lowerPoolByOne(ItemLotteryPool.ULTRA)).toBe(ItemLotteryPool.PREMIUM);
    });

    it('PREMIUM 降为 DEFAULT', () => {
      expect(Treasure.lowerPoolByOne(ItemLotteryPool.PREMIUM)).toBe(ItemLotteryPool.DEFAULT);
    });

    it('DEFAULT 降为 INITIAL', () => {
      expect(Treasure.lowerPoolByOne(ItemLotteryPool.DEFAULT)).toBe(ItemLotteryPool.INITIAL);
    });

    it('INITIAL 已是最低档，保持 INITIAL', () => {
      expect(Treasure.lowerPoolByOne(ItemLotteryPool.INITIAL)).toBe(ItemLotteryPool.INITIAL);
    });
  });

  describe('openChest', () => {
    it('清空 active，不影响 spawnCount', () => {
      treasure.spawnOne();
      treasure.openChest(createdUnits[0], fakeOpener);
      expect(treasure.getActiveChestCount()).toBe(0);
      expect(treasure.getSpawnCount()).toBe(1);
    });

    it('未追踪的 chest 调用是 no-op（防重复 open）', () => {
      treasure.spawnOne();
      const fakeChest = {
        GetEntityIndex: () => 999,
        GetUnitName: () => 'npc_treasure_chest',
      } as any;
      treasure.openChest(fakeChest, fakeOpener);
      expect(treasure.getActiveChestCount()).toBe(1);
    });
  });

  describe('生命周期事件', () => {
    it('PRE_GAME 时触发 spawn', () => {
      mockState = global.GameState.PRE_GAME;
      listeners['game_rules_state_change']?.({});
      expect(treasure.getActiveChestCount()).toBe(1);
    });

    // GetHumamPlayerCount 遍历 DOTA_MAX_TEAM_PLAYERS 个槽位，mock 的每个槽位都是人类玩家
    const enterGameWithHumanCount = (count: number) => {
      global.DOTA_MAX_TEAM_PLAYERS = count;
      mockState = global.GameState.GAME_IN_PROGRESS;
      listeners['game_rules_state_change']?.({});
      return (global.Timers.CreateTimer as jest.Mock).mock.calls[0];
    };

    it('GAME_IN_PROGRESS 时立即刷新一次并挂上周期 timer', () => {
      const [delay, callback] = enterGameWithHumanCount(1);
      expect(delay).toBe(0);
      callback();
      expect(treasure.getActiveChestCount()).toBe(1);
    });

    it('单人局使用较短的刷新间隔', () => {
      const [, callback] = enterGameWithHumanCount(1);
      expect(callback()).toBe(Treasure.RESPAWN_INTERVAL_SINGLE);
    });

    it('多人局使用较长的刷新间隔', () => {
      const [, callback] = enterGameWithHumanCount(2);
      expect(callback()).toBe(Treasure.RESPAWN_INTERVAL_MULTI);
    });
  });

  describe('flight hint', () => {
    it('picks the farther flight origin on initial flight', () => {
      const nearRadiantBase = Vector(-7314, -5346, 256);
      const nearCenter = Vector(-89, -3109, 136);
      const inDire = Vector(3765, 7214, 262);

      expect(Treasure.pickInitialOriginIndex(nearRadiantBase)).toBe(0);
      expect(Treasure.pickInitialOriginIndex(nearCenter)).toBe(1);
      expect(Treasure.pickInitialOriginIndex(inDire)).toBe(1);

      treasure.debugSpawnAt(nearRadiantBase);
      expect(createdCouriers[0].start).toBe(Treasure.FLIGHT_ORIGINS[0]);

      treasure.debugSpawnAt(inDire);
      expect(createdCouriers[1].start).toBe(Treasure.FLIGHT_ORIGINS[1]);
    });

    it('retreats along the route and offsets laterally within configured bounds', () => {
      const start = Vector(0, 0, 0);
      const target = Vector(6000, 0, 128);

      global.RandomFloat = jest.fn((min: number) => min);
      global.RandomInt = jest.fn(() => 0);
      const minLeft = Treasure.computeFlightEndpoint(start, target);
      expect(minLeft.x).toBeCloseTo(6000 - 2400);
      expect(minLeft.y).toBeCloseTo(-1200 * 0.4);

      global.RandomFloat = jest.fn((_min: number, max: number) => max);
      global.RandomInt = jest.fn(() => 1);
      const maxRight = Treasure.computeFlightEndpoint(start, target);
      expect(maxRight.x).toBeCloseTo(6000 - 2400);
      expect(maxRight.y).toBeCloseTo(1200);

      // Short route clamps retreat to 60% of total distance
      const shortTarget = Vector(3000, 0, 128);
      const shortEnd = Treasure.computeFlightEndpoint(start, shortTarget);
      expect(shortEnd.x).toBeCloseTo(3000 - 3000 * 0.6);
      expect(Math.abs(shortEnd.y)).toBeCloseTo(1200);

      // Diagonal route preserves exact along-route retreat and perpendicular offset
      const diagStart = Vector(-6900, -6400, 0);
      const diagTarget = Vector(3000, 2000, 128);
      global.RandomFloat = jest.fn(() => 0.7);
      global.RandomInt = jest.fn(() => 1);
      const diagEnd = Treasure.computeFlightEndpoint(diagStart, diagTarget);
      const dx = diagTarget.x - diagStart.x;
      const dy = diagTarget.y - diagStart.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ux = dx / dist;
      const uy = dy / dist;
      const ex = diagEnd.x - diagTarget.x;
      const ey = diagEnd.y - diagTarget.y;
      const alongRoute = ex * ux + ey * uy;
      const lateral = Math.abs(ex * -uy + ey * ux);
      expect(alongRoute).toBeCloseTo(-2400);
      expect(lateral).toBeGreaterThanOrEqual(480);
      expect(lateral).toBeLessThanOrEqual(1200);
    });

    it('repeats flight for the oldest-flown chest and switches origin when slots are full', () => {
      // Both points are far enough from both origins, with different initial origins
      const pointA = Vector(-4500, -3000, 128); // closer to Radiant base -> initial origin 0
      const pointB = Vector(4761, -4554, 128); // closer to center -> initial origin 1

      treasure.debugSpawnAt(pointA);
      treasure.debugSpawnAt(pointB);
      expect(createdUnits).toHaveLength(2);
      expect(createdCouriers).toHaveLength(2);
      expect(createdCouriers[0].start).toBe(Treasure.FLIGHT_ORIGINS[0]);
      expect(createdCouriers[1].start).toBe(Treasure.FLIGHT_ORIGINS[1]);

      // First repeat targets chest A (oldest) and switches to origin 1 (flying northeast to A)
      treasure.spawnOne();
      expect(createdUnits).toHaveLength(2);
      expect(treasure.getSpawnCount()).toBe(2);
      expect(createdCouriers).toHaveLength(3);
      expect(createdCouriers[2].start).toBe(Treasure.FLIGHT_ORIGINS[1]);
      const forwardA = createdCouriers[2].unit.SetForwardVector.mock.calls[0][0];
      expect(forwardA.x).toBeGreaterThan(0);
      expect(forwardA.y).toBeGreaterThan(0);

      // Second repeat targets chest B (now oldest) and switches to origin 0 (flying southeast to B)
      treasure.spawnOne();
      expect(createdUnits).toHaveLength(2);
      expect(createdCouriers).toHaveLength(4);
      expect(createdCouriers[3].start).toBe(Treasure.FLIGHT_ORIGINS[0]);
      const forwardB = createdCouriers[3].unit.SetForwardVector.mock.calls[0][0];
      expect(forwardB.x).toBeGreaterThan(0);
      expect(forwardB.y).toBeLessThan(0);

      // Third repeat returns to chest A and switches back to origin 0 (flying southwest to A)
      treasure.spawnOne();
      expect(createdCouriers).toHaveLength(5);
      expect(createdCouriers[4].start).toBe(Treasure.FLIGHT_ORIGINS[0]);
      const forwardABack = createdCouriers[4].unit.SetForwardVector.mock.calls[0][0];
      expect(forwardABack.x).toBeLessThan(0);
      expect(forwardABack.y).toBeLessThan(0);
    });

    it('keeps the original origin on repeat flight when the other origin is too close', () => {
      const nearRadiantBase = Vector(-7314, -5346, 256); // ~1132 from Radiant base
      const farPoint = Vector(4761, -4554, 128);

      treasure.debugSpawnAt(nearRadiantBase);
      treasure.debugSpawnAt(farPoint);
      expect(createdCouriers[0].start).toBe(Treasure.FLIGHT_ORIGINS[0]);

      // Repeat picks nearRadiantBase (oldest), but origin 1 is too close so origin 0 is kept
      treasure.spawnOne();
      expect(createdCouriers).toHaveLength(3);
      expect(createdCouriers[2].start).toBe(Treasure.FLIGHT_ORIGINS[0]);
    });

    it('spawns a new chest instead of repeating flight when a slot is free', () => {
      const nearRadiantBase = Vector(-7314, -5346, 256);
      const farPoint = Vector(4761, -4554, 128);

      treasure.debugSpawnAt(nearRadiantBase);
      treasure.debugSpawnAt(farPoint);
      treasure.openChest(createdUnits[0], fakeOpener);
      expect(treasure.getActiveChestCount()).toBe(1);

      treasure.spawnOne();
      expect(treasure.getActiveChestCount()).toBe(2);
      expect(treasure.getSpawnCount()).toBe(3);
      expect(createdUnits).toHaveLength(3);
      expect(createdCouriers).toHaveLength(3);
    });

    it('never flies the initial high ground chest, even when slots are full', () => {
      treasure.spawnOne();
      expect(createdCouriers).toHaveLength(0);

      const other = Vector(4761, -4554, 128);
      treasure.debugSpawnAt(other);
      treasure.spawnOne();
      treasure.spawnOne();
      expect(createdUnits).toHaveLength(2);
      expect(createdCouriers).toHaveLength(3);
      for (const { unit, start } of createdCouriers) {
        const forward = unit.SetForwardVector.mock.calls[0][0];
        expect(forward.x * (other.x - start.x) + forward.y * (other.y - start.y)).toBeGreaterThan(
          0,
        );
      }
    });

    it('moves from the origin to the endpoint in 3 seconds and then removes the courier', () => {
      const target = Vector(3765, 7214, 262);
      treasure.debugSpawnAt(target);
      const { unit, start } = createdCouriers[0];
      const end = Treasure.computeFlightEndpoint(start, target);
      const tick = (global.Timers.CreateTimer as jest.Mock).mock.calls[0][1];
      const lastPosition = () => unit.SetAbsOrigin.mock.calls.at(-1)[0];

      for (let i = 0; i < 45; i++) tick();
      expect(lastPosition().x).toBeCloseTo((start.x + end.x) / 2);
      expect(lastPosition().y).toBeCloseTo((start.y + end.y) / 2);
      expect(global.UTIL_Remove).not.toHaveBeenCalled();

      let ticks = 45;
      while (tick() !== undefined && ticks < 200) ticks++;
      expect(ticks / 30).toBeCloseTo(3, 1);
      expect(lastPosition().x).toBeCloseTo(end.x);
      expect(lastPosition().y).toBeCloseTo(end.y);
      expect(global.UTIL_Remove).toHaveBeenCalledWith(unit);
    });

    it('plays both flight and open sounds globally', () => {
      treasure.spawnOne();
      treasure.spawnOne();
      expect(global.EmitGlobalSound).toHaveBeenCalledWith(Treasure.FLIGHT_SOUND);
      (global.EmitGlobalSound as jest.Mock).mockClear();

      // Repeat flight also plays the flight sound globally
      treasure.spawnOne();
      expect(global.EmitGlobalSound).toHaveBeenCalledTimes(1);
      expect(global.EmitGlobalSound).toHaveBeenCalledWith(Treasure.FLIGHT_SOUND);

      (global.EmitGlobalSound as jest.Mock).mockClear();
      treasure.openChest(createdUnits[0], fakeOpener);
      expect(global.EmitGlobalSound).toHaveBeenCalledTimes(1);
      expect(global.EmitGlobalSound).toHaveBeenCalledWith(Treasure.OPEN_SOUND);
      expect(global.EmitSoundOn).not.toHaveBeenCalled();
    });
  });
});
