/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

jest.mock('../../modifiers/global/modifier_treasure_chest', () => ({
  modifier_treasure_chest: { name: 'modifier_treasure_chest' },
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

global.DotaTeam = { NEUTRALS: 5 };
global.ParticleAttachment = { ABSORIGIN: 0 };

global.Vector = jest.fn((x: number, y: number, z: number) => ({ x, y, z }));
global.RandomInt = jest.fn((min: number, _max: number) => min);

global.Timers = { CreateTimer: jest.fn() };
global.ParticleManager = {
  CreateParticle: jest.fn(() => 1),
  ReleaseParticleIndex: jest.fn(),
};
global.EmitSoundOn = jest.fn();
global.EmitSoundOnClient = jest.fn();
global.UTIL_Remove = jest.fn();

let entityIndexCounter = 1;
const createdUnits: any[] = [];
const entitiesByIndex = new Map<number, any>();

global.EntIndexToHScript = jest.fn((index: number) => entitiesByIndex.get(index));
global.CreateUnitByName = jest.fn(() => {
  const idx = entityIndexCounter++;
  let alive = true;

  const unit = {
    GetEntityIndex: () => idx,
    GetUnitName: () => 'npc_treasure_chest',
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
  };

  createdUnits.push(unit);
  entitiesByIndex.set(idx, unit);
  return unit;
});

let mockState: number = global.GameState.CUSTOM_GAME_SETUP;
global.CustomNetTables = { SetTableValue: jest.fn() };
global.GetWorldMinX = () => -8288;
global.GetWorldMinY = () => -8288;
global.GetWorldMaxX = () => 8288;
global.GetWorldMaxY = () => 8288;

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
    entityIndexCounter = 1;
    entitiesByIndex.clear();
    mockState = global.GameState.CUSTOM_GAME_SETUP;
    global.DOTA_MAX_TEAM_PLAYERS = 1;
    (global.CreateUnitByName as jest.Mock).mockClear();
    (global.Timers.CreateTimer as jest.Mock).mockClear();
    (global.GameRules.Lottery.Item.onTriggered as jest.Mock).mockClear();
    (global.CustomNetTables.SetTableValue as jest.Mock).mockClear();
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
      expect(global.CreateUnitByName).toHaveBeenCalledTimes(3);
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

  describe('minimap nettable sync', () => {
    const expectedBounds = { minX: -9472, minY: -9472, maxX: 9472, maxY: 9472 };

    it('does not publish before 180s, publishes when timer fires, and clears on open', () => {
      treasure.spawnOne();
      expect(global.CustomNetTables.SetTableValue).not.toHaveBeenCalled();

      const [delay, revealCb] = (global.Timers.CreateTimer as jest.Mock).mock.calls[0];
      expect(delay).toBe(Treasure.MINIMAP_REVEAL_DELAY_SECONDS);
      revealCb();

      expect(global.CustomNetTables.SetTableValue).toHaveBeenCalledWith(
        'treasure_chests',
        'state',
        expect.objectContaining({
          bounds: expectedBounds,
          chests: {
            '1': expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }),
          },
        }),
      );

      (global.CustomNetTables.SetTableValue as jest.Mock).mockClear();
      treasure.openChest(createdUnits[0], fakeOpener);
      expect(global.CustomNetTables.SetTableValue).toHaveBeenCalledWith(
        'treasure_chests',
        'state',
        {
          bounds: expectedBounds,
          chests: {},
        },
      );
    });

    it('does not sync or reveal when removed before 180s', () => {
      treasure.spawnOne();
      const [, revealCb] = (global.Timers.CreateTimer as jest.Mock).mock.calls[0];

      treasure.onChestRemoved(createdUnits[0].GetEntityIndex(), createdUnits[0]);
      expect(global.CustomNetTables.SetTableValue).not.toHaveBeenCalled();

      revealCb();
      expect(global.CustomNetTables.SetTableValue).not.toHaveBeenCalled();
    });

    it('clears revealed chest immediately on onChestRemoved', () => {
      treasure.spawnOne();
      const [, revealCb] = (global.Timers.CreateTimer as jest.Mock).mock.calls[0];
      revealCb();
      (global.CustomNetTables.SetTableValue as jest.Mock).mockClear();

      treasure.onChestRemoved(createdUnits[0].GetEntityIndex(), createdUnits[0]);
      expect(global.CustomNetTables.SetTableValue).toHaveBeenCalledWith(
        'treasure_chests',
        'state',
        {
          bounds: expectedBounds,
          chests: {},
        },
      );
    });

    it('ignores stale reveal timer when EntityIndex is reused by a new chest', () => {
      treasure.spawnOne();
      const firstChest = createdUnits[0];
      const [, firstRevealCb] = (global.Timers.CreateTimer as jest.Mock).mock.calls[0];

      treasure.onChestRemoved(firstChest.GetEntityIndex(), firstChest);
      (global.CustomNetTables.SetTableValue as jest.Mock).mockClear();

      // Simulate Source 2 reusing entity index 1 for a newly spawned chest
      entityIndexCounter = 1;
      treasure.spawnOne();
      expect(createdUnits[1].GetEntityIndex()).toBe(1);

      firstRevealCb();
      expect(global.CustomNetTables.SetTableValue).not.toHaveBeenCalled();
    });
  });
});
