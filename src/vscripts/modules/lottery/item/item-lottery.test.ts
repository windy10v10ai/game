/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

global.print = jest.fn();
global.RandomInt = jest.fn((min: number, _max: number) => min);

const eventListeners: Record<string, (userId: number, event: any) => void> = {};
global.CustomGameEventManager = {
  RegisterListener: jest.fn((name: string, cb: any) => {
    eventListeners[name] = cb;
  }),
};

const netTable: Record<string, Record<string, any>> = {};
global.CustomNetTables = {
  SetTableValue: jest.fn((table: string, key: string, value: any) => {
    if (!netTable[table]) netTable[table] = {};
    if (value === undefined || value === null) {
      delete netTable[table][key];
    } else {
      netTable[table][key] = value;
    }
  }),
  GetTableValue: jest.fn((table: string, key: string) => netTable[table]?.[key]),
};

global.GameRules = { GetGameTime: () => 100, GetDOTATime: () => 100 };

const mockHero = {
  AddItem: jest.fn(),
  GetUnitName: () => 'npc_dota_hero_axe',
  FindAbilityByName: jest.fn(() => undefined),
  GetTeamNumber: () => 2,
};
global.PlayerResource = {
  GetSelectedHeroEntity: jest.fn(() => mockHero),
  GetPlayer: jest.fn(() => ({})),
  GetSteamAccountID: jest.fn(() => 12345),
};

// CreateItem 全局函数 mock：返回一个带 name 字段的伪 item 用于断言
global.CreateItem = jest.fn((name: string) => ({
  name,
  SetPurchaser: jest.fn(),
  IsNull: () => false,
}));
global.IsValidEntity = jest.fn(() => true);

jest.mock('../../helper/player-helper', () => ({
  PlayerHelper: {
    IsHumanPlayer: jest.fn((npc: any) => npc?._human === true),
    IsHumanPlayerByPlayerId: jest.fn(() => true),
  },
}));

jest.mock('../../../api/analytics/lottery-round-stats', () => ({
  LotteryRoundStats: { OnShown: jest.fn(), OnPicked: jest.fn() },
}));

const mockGetMemberLevel = jest.fn((_steamId: number) => 1); // 默认 NORMAL
const mockGetUseableMemberPoint = jest.fn((_steamId: number) => 0);
const mockDeductUseableMemberPoint = jest.fn();
jest.mock('../../../api/player', () => ({
  MemberLevel: { NORMAL: 1, PREMIUM: 2 },
  Player: {
    GetMemberLevel: (steamId: number) => mockGetMemberLevel(steamId),
    GetUseableMemberPoint: (steamId: number) => mockGetUseableMemberPoint(steamId),
    DeductUseableMemberPoint: (steamId: number, point: number) =>
      mockDeductUseableMemberPoint(steamId, point),
  },
}));

jest.mock('../../../api/api-client', () => ({
  ApiClient: {
    IsLocalhost: () => true,
  },
}));

const mockUseMemberPoint = jest.fn();
jest.mock('../../../api/player-member-point', () => ({
  PlayerMemberPointApi: {
    UseMemberPoint: (steamId: number, memberPoint: number, reason: string) =>
      mockUseMemberPoint(steamId, memberPoint, reason),
  },
}));

import { ItemLottery } from './item-lottery';
import { ItemLotteryPool } from './item-lottery-helper';

describe('ItemLottery', () => {
  let lottery: ItemLottery;
  const humanOpener = { _human: true, GetPlayerOwnerID: () => 3 } as any;
  const botOpener = { _human: false, GetPlayerOwnerID: () => 5 } as any;
  const activeRound = () => netTable['lottery_item']?.['3'];
  const activeRoundId = () => activeRound()?.roundId ?? 0;
  const pick = (round = activeRound()) =>
    lottery.pickItem(3 as PlayerID, { ...round.candidates[0], roundId: round.roundId });

  const passiveTomeStub = { isShowing: jest.fn(() => false), showQueued: jest.fn(() => false) };

  beforeEach(() => {
    for (const k of Object.keys(netTable)) delete netTable[k];
    passiveTomeStub.isShowing.mockReturnValue(false);
    passiveTomeStub.showQueued.mockClear();
    global.GameRules.Lottery = { PassiveTome: passiveTomeStub };
    mockHero.AddItem.mockClear();
    mockGetMemberLevel.mockReturnValue(1); // 默认 NORMAL
    mockGetUseableMemberPoint.mockReturnValue(0);
    mockDeductUseableMemberPoint.mockClear();
    mockUseMemberPoint.mockClear();
    global.RandomInt = jest.fn((min: number, _max: number) => min);
    lottery = new ItemLottery();
  });

  describe('onTriggered', () => {
    it('人类玩家触发时写入 { candidates, isRefreshed, paidRefreshCount, poolType } 到 net table', () => {
      lottery.onTriggered(humanOpener);
      const entry = netTable['lottery_item']?.['3'];
      expect(entry).toBeDefined();
      expect(entry.isRefreshed).toBe(false);
      expect(entry.paidRefreshCount).toBe(0);
      expect(entry.poolType).toBeDefined();
      expect(entry.candidates).toHaveLength(ItemLottery.CANDIDATE_COUNT);
      expect(entry.candidates[0]).toMatchObject({
        name: expect.any(String),
        level: expect.any(Number),
      });
    });

    it('bot/中立触发直接 noop，不写表', () => {
      lottery.onTriggered(botOpener);
      expect(netTable['lottery_item']).toBeUndefined();
    });

    it('opener 为 undefined 直接 noop', () => {
      lottery.onTriggered(undefined);
      expect(netTable['lottery_item']).toBeUndefined();
    });

    describe('珍藏规则', () => {
      const names = () =>
        (activeRound().candidates as { name: string }[]).map((candidate) => candidate.name);
      const isTreasure = (name: string) => name.endsWith('_copy') || name.endsWith('_bundle');
      const treasures = () => names().filter(isTreasure);
      const pickName = (match: (name: string) => boolean) => {
        const round = activeRound();
        const candidate = round.candidates.find((c: { name: string }) => match(c.name));
        expect(candidate).toBeDefined();
        lottery.pickItem(3 as PlayerID, { ...candidate, roundId: round.roundId });
        expect(activeRoundId()).not.toBe(round.roundId);
      };
      // 落在 T1 和 T2，档内取最后一件
      const useLowTiers = () => {
        global.RandomInt = jest.fn((min: number, max: number) => max);
      };

      it('首次选择全是珍藏，刷新后仍是', () => {
        useLowTiers();
        mockGetMemberLevel.mockReturnValue(2);
        lottery.onTriggered(humanOpener);
        expect(treasures()).toHaveLength(4);
        const firstRoundId = activeRoundId();
        lottery.refreshItem(3 as PlayerID, firstRoundId);
        expect(activeRoundId()).not.toBe(firstRoundId);
        expect(treasures()).toHaveLength(4);
      });

      it('选过 1 次后可以出非珍藏，用 INITIAL 池也一样', () => {
        useLowTiers();
        lottery.onTriggered(humanOpener);
        pick();
        lottery.onTriggered(humanOpener, ItemLotteryPool.INITIAL);
        expect(treasures().length).toBeLessThan(4);
      });

      it('排队的轮次也算上排队期间选的，选满 2 件后不再出珍藏', () => {
        lottery.onTriggered(humanOpener);
        lottery.onTriggered(humanOpener);
        lottery.onTriggered(humanOpener);
        global.RandomInt = jest.fn((min: number, max: number) => (min === 0 ? 0 : max));
        pick();
        pickName(isTreasure);
        expect(names()).toHaveLength(4);
        expect(treasures()).toHaveLength(0);
      });
    });

    it('候选无重复', () => {
      // 落到含多个物品的档（DEFAULT 下 50 命中 T2），去重逻辑才有验证意义，档内依次挑第 0、1、2… 件
      let pick = 0;
      global.RandomInt = jest.fn((min: number, max: number) =>
        min === 0 ? pick++ % (max + 1) : 50,
      );
      lottery.onTriggered(humanOpener);
      const entry = netTable['lottery_item']['3'] as { candidates: { name: string }[] };
      const names = entry.candidates.map((c) => c.name);
      expect(new Set(names).size).toBe(names.length);
    });

    it('keeps the pending chest round and queues a new trigger until it is picked', () => {
      lottery.onTriggered(humanOpener);
      const first = activeRound();
      lottery.onTriggered(humanOpener);

      expect(activeRound()).toBe(first);
      pick();
      expect(activeRound()).not.toBe(first);
      expect(activeRound().candidates).toHaveLength(ItemLottery.CANDIDATE_COUNT);
      pick();
      expect(activeRound().candidates).toEqual([]);
    });
  });

  describe('pickItem', () => {
    it('正常选择：候选匹配则发奖 + 清行', () => {
      lottery.onTriggered(humanOpener);
      const entry = netTable['lottery_item']['3'] as {
        candidates: { name: string; level: number }[];
      };
      const target = entry.candidates[1];
      lottery.pickItem(
        3 as PlayerID,
        {
          roundId: activeRoundId(),
          name: target.name,
          level: target.level,
        } as any,
      );
      expect(global.CreateItem).toHaveBeenCalledWith(target.name, undefined, undefined);
      expect(mockHero.AddItem).toHaveBeenCalledWith(expect.objectContaining({ name: target.name }));
      // 选完后写空 candidates 清行
      expect(netTable['lottery_item']['3'].candidates).toEqual([]);
      expect(netTable['lottery_item']['3'].isRefreshed).toBe(false);
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(0);
    });

    it('无 pending 抽奖时 noop', () => {
      lottery.pickItem(
        3 as PlayerID,
        { roundId: activeRoundId(), name: 'item_anything', level: 1 } as any,
      );
      expect(mockHero.AddItem).not.toHaveBeenCalled();
    });

    it('伪造非候选物品时 noop（防客户端伪造）', () => {
      lottery.onTriggered(humanOpener);
      lottery.pickItem(
        3 as PlayerID,
        {
          roundId: activeRoundId(),
          name: 'item_rapier_fake',
          level: 99,
        } as any,
      );
      expect(mockHero.AddItem).not.toHaveBeenCalled();
      // net table 未清空，玩家可以再次选合法候选
      expect(netTable['lottery_item']['3']).toBeDefined();
    });

    it('正确名字但 level 不匹配时 noop', () => {
      lottery.onTriggered(humanOpener);
      const entry = netTable['lottery_item']['3'] as {
        candidates: { name: string; level: number }[];
      };
      const candidate = entry.candidates[0];
      lottery.pickItem(
        3 as PlayerID,
        {
          roundId: activeRoundId(),
          name: candidate.name,
          level: candidate.level + 99,
        } as any,
      );
      expect(mockHero.AddItem).not.toHaveBeenCalled();
    });
  });

  describe('refreshItem', () => {
    it('PREMIUM 首次刷新：重写候选并把 isRefreshed 置 true', () => {
      mockGetMemberLevel.mockReturnValue(2); // PREMIUM
      lottery.onTriggered(humanOpener);
      const before = netTable['lottery_item']['3'];
      expect(before.isRefreshed).toBe(false);

      lottery.refreshItem(3 as PlayerID, activeRoundId());

      const after = netTable['lottery_item']['3'];
      expect(after.isRefreshed).toBe(true);
      expect(after.paidRefreshCount).toBe(0);
      expect(after.candidates).toHaveLength(ItemLottery.CANDIDATE_COUNT);
    });

    it('NORMAL 会员刷新被拒绝', () => {
      mockGetMemberLevel.mockReturnValue(1); // NORMAL
      lottery.onTriggered(humanOpener);
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      expect(netTable['lottery_item']['3'].isRefreshed).toBe(false);
    });

    it('本地主机中已免费刷新过可消耗会员积分继续刷新', () => {
      mockGetMemberLevel.mockReturnValue(2);
      mockGetUseableMemberPoint.mockReturnValue(10);
      lottery.onTriggered(humanOpener);
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      const afterFirst = netTable['lottery_item']['3'].candidates;

      lottery.refreshItem(3 as PlayerID, activeRoundId());

      expect(netTable['lottery_item']['3'].candidates).not.toBe(afterFirst);
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(1);
      expect(mockDeductUseableMemberPoint).toHaveBeenCalledWith(12345, 10);
      expect(mockUseMemberPoint).toHaveBeenCalledWith(12345, 10, 'lottery_refresh_item');
    });

    it('付费刷新积分不足时拒绝刷新', () => {
      mockGetMemberLevel.mockReturnValue(2);
      mockGetUseableMemberPoint.mockReturnValue(9);
      lottery.onTriggered(humanOpener);
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      const afterFirst = netTable['lottery_item']['3'].candidates;

      lottery.refreshItem(3 as PlayerID, activeRoundId());

      expect(netTable['lottery_item']['3'].candidates).toBe(afterFirst);
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(0);
      expect(mockDeductUseableMemberPoint).not.toHaveBeenCalled();
      expect(mockUseMemberPoint).not.toHaveBeenCalled();
    });

    it('付费刷新达到 5 次上限后拒绝刷新', () => {
      mockGetMemberLevel.mockReturnValue(2);
      mockGetUseableMemberPoint.mockReturnValue(999);
      lottery.onTriggered(humanOpener);
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      netTable['lottery_item']['3'].paidRefreshCount = 5;
      const afterFirst = netTable['lottery_item']['3'].candidates;

      lottery.refreshItem(3 as PlayerID, activeRoundId());

      expect(netTable['lottery_item']['3'].candidates).toBe(afterFirst);
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(5);
      expect(mockDeductUseableMemberPoint).not.toHaveBeenCalled();
      expect(mockUseMemberPoint).not.toHaveBeenCalled();
    });

    it('新藏宝箱会重置已付费刷新次数', () => {
      mockGetMemberLevel.mockReturnValue(2);
      mockGetUseableMemberPoint.mockReturnValue(10);
      lottery.onTriggered(humanOpener);
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(1);

      lottery.onTriggered(humanOpener);
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(1);
      pick();

      expect(netTable['lottery_item']['3'].isRefreshed).toBe(false);
      expect(netTable['lottery_item']['3'].paidRefreshCount).toBe(0);
    });

    it('已 pick 完（candidates 空）则刷新被拒绝', () => {
      mockGetMemberLevel.mockReturnValue(2);
      lottery.onTriggered(humanOpener);
      const target = netTable['lottery_item']['3'].candidates[0];
      lottery.pickItem(
        3 as PlayerID,
        { roundId: activeRoundId(), name: target.name, level: target.level } as any,
      );
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      expect(netTable['lottery_item']['3'].candidates).toEqual([]);
    });

    it('无 pending 抽奖时 noop', () => {
      mockGetMemberLevel.mockReturnValue(2);
      lottery.refreshItem(3 as PlayerID, activeRoundId());
      expect(netTable['lottery_item']?.['3']).toBeUndefined();
    });
  });

  describe('attribute tome choice', () => {
    it('keeps the current chest round and offers the attribute tomes after the pick', () => {
      lottery.onTriggered(humanOpener);
      const chest = activeRound();
      lottery.onAttributeTomeUsed(3 as PlayerID);

      expect(activeRound()).toBe(chest);
      pick();
      expect(activeRound().candidates.map(({ name }: { name: string }) => name)).toEqual([
        'item_tome_of_strength',
        'item_tome_of_agility',
        'item_tome_of_intelligence',
      ]);
      pick();
      expect(activeRound().candidates).toEqual([]);
    });

    it('retains both chests triggered while the attribute tome choice is active', () => {
      lottery.onAttributeTomeUsed(3 as PlayerID);
      const tome = activeRound();
      lottery.onTriggered(humanOpener);
      lottery.onTriggered(humanOpener);

      expect(activeRound()).toBe(tome);
      pick();
      expect(activeRound().isAttributeTome).toBe(0);
      const firstChest = activeRound();
      pick();
      expect(activeRound()).not.toBe(firstChest);
      expect(activeRound().candidates).toHaveLength(ItemLottery.CANDIDATE_COUNT);
      pick();
      expect(activeRound().candidates).toEqual([]);
    });

    it('denies refreshing the choice and rejects picks from a previous choice', () => {
      mockGetMemberLevel.mockReturnValue(2);
      lottery.onAttributeTomeUsed(3 as PlayerID);
      const first = activeRound();
      lottery.onAttributeTomeUsed(3 as PlayerID);

      lottery.refreshItem(3 as PlayerID, first.roundId);
      expect(activeRound()).toBe(first);
      pick();
      const second = activeRound();
      pick(first);
      expect(activeRound()).toBe(second);
    });
  });

  describe('shared window with passive tome', () => {
    it('queues the attribute tome while the passive tome window is open', () => {
      passiveTomeStub.isShowing.mockReturnValue(true);
      lottery.onAttributeTomeUsed(3 as PlayerID);
      expect(activeRound()).toBeUndefined();
      expect(lottery.isShowing(3 as PlayerID)).toBe(false);

      passiveTomeStub.isShowing.mockReturnValue(false);
      expect(lottery.showQueued(3 as PlayerID)).toBe(true);
      expect(activeRound().isAttributeTome).toBe(1);
      expect(lottery.showQueued(3 as PlayerID)).toBe(false);
    });

    it('queues a chest round while the passive tome window is open', () => {
      passiveTomeStub.isShowing.mockReturnValue(true);
      lottery.onTriggered(humanOpener);
      expect(activeRound()).toBeUndefined();
      expect(lottery.showQueued(3 as PlayerID)).toBe(true);
      expect(activeRound().candidates).toHaveLength(ItemLottery.CANDIDATE_COUNT);
    });

    it('hands the window to the passive tome once its own queue is empty', () => {
      lottery.onAttributeTomeUsed(3 as PlayerID);
      pick();
      expect(passiveTomeStub.showQueued).toHaveBeenCalledWith(3);
      expect(activeRound().candidates).toEqual([]);
    });

    it('does not call the passive tome while its own queue still has rounds', () => {
      lottery.onAttributeTomeUsed(3 as PlayerID);
      lottery.onAttributeTomeUsed(3 as PlayerID);
      pick();
      expect(passiveTomeStub.showQueued).not.toHaveBeenCalled();
      expect(lottery.isShowing(3 as PlayerID)).toBe(true);
    });
  });

  describe('event listener', () => {
    it('lottery_pick_item 注册到 CustomGameEventManager', () => {
      expect(eventListeners['lottery_pick_item']).toBeDefined();
    });

    it('lottery_refresh_item 注册到 CustomGameEventManager', () => {
      expect(eventListeners['lottery_refresh_item']).toBeDefined();
    });
  });
});
