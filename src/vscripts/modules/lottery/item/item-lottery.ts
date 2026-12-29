import { LotteryDto } from '../../../../common/dto/lottery';
import { LotteryRoundStats } from '../../../api/analytics/lottery-round-stats';
import { MemberLevel, Player } from '../../../api/player';
import { PlayerMemberPointApi } from '../../../api/player-member-point';
import { reloadable } from '../../../utils/tstl-utils';
import { canAwaken, isAwakened } from '../../awaken/awaken-replacer';
import { PlayerHelper } from '../../helper/player-helper';
import { ItemLotteryHelper, ItemLotteryPool } from './item-lottery-helper';
import { itemTiers } from './lottery-items';

type ItemLotteryState = CustomNetTableDeclarations['lottery_item'][string];
type ItemLotteryRound = Pick<ItemLotteryState, 'candidates' | 'poolType' | 'isAttributeTome'>;

const ATTRIBUTE_TOME_CHOICES: LotteryDto[] = [
  { name: 'item_tome_of_strength', level: 0 },
  { name: 'item_tome_of_agility', level: 0 },
  { name: 'item_tome_of_intelligence', level: 0 },
];

const TREASURE_FRAGMENTS = new Set([
  'item_treasure_attribute_fragment',
  'item_treasure_inventory_fragment',
  'item_treasure_passive_fragment',
]);

const isTreasure = (name: string): boolean => name.endsWith('_copy') || name.endsWith('_bundle');
const ALL_NAMES = itemTiers.flatMap(({ names }) => names);

@reloadable
export class ItemLottery {
  static readonly CANDIDATE_COUNT = 4;
  readonly paidRefreshCosts = [10, 20, 30, 50];
  readonly maxPaidRefreshCount = 5;
  readonly maxTreasurePicks = 2;

  private readonly queuedRounds = new Map<PlayerID, (() => ItemLotteryRound)[]>();
  private readonly pickedNames = new Map<PlayerID, string[]>();
  private roundId = 0;

  constructor() {
    CustomGameEventManager.RegisterListener('lottery_pick_item', (_userId, event) => {
      this.pickItem(event.PlayerID, event);
    });
    CustomGameEventManager.RegisterListener('lottery_refresh_item', (_userId, event) => {
      this.refreshItem(event.PlayerID, event.roundId);
    });
  }

  onTriggered(
    opener: CDOTA_BaseNPC | undefined,
    pool: ItemLotteryPool = ItemLotteryPool.DEFAULT,
  ): void {
    if (!PlayerHelper.IsHumanPlayer(opener)) return;

    const playerId = opener!.GetPlayerOwnerID();
    if (playerId < 0) return;

    this.showOrQueue(playerId, () => ({
      candidates: ItemLotteryHelper.getRandomItems(
        ItemLottery.CANDIDATE_COUNT,
        pool,
        this.getExcludedNames(playerId),
      ),
      poolType: pool,
      isAttributeTome: 0,
    }));
  }

  onAttributeTomeUsed(playerId: PlayerID): void {
    this.showOrQueue(playerId, () => ({
      candidates: ATTRIBUTE_TOME_CHOICES,
      poolType: ItemLotteryPool.DEFAULT,
      isAttributeTome: 1,
    }));
  }

  isShowing(playerId: PlayerID): boolean {
    const active = CustomNetTables.GetTableValue('lottery_item', playerId.toString());
    return Object.values(active?.candidates ?? {}).length > 0;
  }

  /** Clears queued rounds, pick history, and open item lottery UI for a player. */
  resetForPlayer(playerId: PlayerID): void {
    this.queuedRounds.delete(playerId);
    this.pickedNames.delete(playerId);
    this.publish(playerId, {
      candidates: [],
      poolType: ItemLotteryPool.DEFAULT,
      isAttributeTome: 0,
    });
  }

  /** 窗口空出来后显示排队中的下一轮，没有排队则返回 false */
  showQueued(playerId: PlayerID): boolean {
    const queue = this.queuedRounds.get(playerId);
    const createRound = queue?.shift();
    if (queue?.length === 0) this.queuedRounds.delete(playerId);
    if (!createRound) return false;
    this.publish(playerId, createRound());
    return true;
  }

  pickItem(playerId: PlayerID, event: LotteryItemPickEventData): void {
    const raw = CustomNetTables.GetTableValue('lottery_item', playerId.toString());
    if (!raw || raw.roundId !== event.roundId) return;

    const candidates = Object.values(raw.candidates ?? {}) as unknown as LotteryDto[];
    const matched = candidates.find((c) => c.name === event.name && c.level === event.level);
    if (!matched) {
      print('[ItemLottery] candidate not found for player ' + playerId + ': ' + event.name);
      return;
    }

    const hero = PlayerResource.GetSelectedHeroEntity(playerId);
    if (!hero) {
      print('[ItemLottery] hero not found for player ' + playerId);
      return;
    }

    // Avoid the purchase restrictions applied by CreateItem when given a purchaser.
    const item = CreateItem(matched.name, undefined, undefined);
    if (!item) return;
    const isFragment = TREASURE_FRAGMENTS.has(matched.name);
    if (isFragment) {
      // Inventory insertion can consume the fragment immediately when a recipe completes.
      item.SetPurchaser(hero);
    }
    hero.AddItem(item);
    if (!isFragment && IsValidEntity(item) && !item.IsNull()) {
      item.SetPurchaser(hero);
    }

    if (raw.isAttributeTome !== 1) {
      LotteryRoundStats.OnPicked(playerId, 'item', matched.name);
      this.pickedNames.set(playerId, [...(this.pickedNames.get(playerId) ?? []), matched.name]);
    }

    if (!this.showQueued(playerId)) {
      this.publish(playerId, {
        candidates: [],
        poolType: ItemLotteryPool.DEFAULT,
        isAttributeTome: 0,
      });
      // 物品窗口已关，轮到排队的被动技能书
      GameRules.Lottery.PassiveTome.showQueued(playerId);
    }

    print('[ItemLottery] player ' + playerId + ' picked ' + matched.name);
  }

  refreshItem(playerId: PlayerID, roundId: number): void {
    const raw = CustomNetTables.GetTableValue('lottery_item', playerId.toString());
    if (
      !raw ||
      raw.roundId !== roundId ||
      raw.isAttributeTome === 1 ||
      Object.values(raw.candidates ?? {}).length === 0
    ) {
      return;
    }

    const steamAccountID = PlayerResource.GetSteamAccountID(playerId);
    if (Player.GetMemberLevel(steamAccountID) < MemberLevel.PREMIUM) {
      print('[ItemLottery] refresh denied, not PREMIUM, player ' + playerId);
      return;
    }

    const refreshed = raw.isRefreshed as unknown as boolean | number;
    let paidRefreshCount = raw.paidRefreshCount ?? 0;
    if (refreshed === true || refreshed === 1) {
      if (paidRefreshCount >= this.maxPaidRefreshCount) {
        print('[ItemLottery] paid refresh denied, refresh limit reached, player ' + playerId);
        return;
      }
      const cost = this.getPaidRefreshCost(paidRefreshCount);
      if (Player.GetUseableMemberPoint(steamAccountID) < cost) {
        print('[ItemLottery] paid refresh denied, insufficient member points, player ' + playerId);
        return;
      }
      Player.DeductUseableMemberPoint(steamAccountID, cost);
      PlayerMemberPointApi.UseMemberPoint(steamAccountID, cost, 'lottery_refresh_item');
      paidRefreshCount++;
    }

    const pool = (raw.poolType as ItemLotteryPool) ?? ItemLotteryPool.DEFAULT;
    const candidates = ItemLotteryHelper.getRandomItems(
      ItemLottery.CANDIDATE_COUNT,
      pool,
      this.getExcludedNames(playerId),
    );
    this.publish(
      playerId,
      { candidates, poolType: pool, isAttributeTome: 0 },
      true,
      paidRefreshCount,
    );
    print('[ItemLottery] refreshed for player ' + playerId);
  }

  // 觉醒石只给能用上的英雄，否则抽到是废票
  private getExcludedNames(playerId: PlayerID): string[] {
    const hero = PlayerResource.GetSelectedHeroEntity(playerId);
    const excluded = hero && canAwaken(hero) && !isAwakened(hero) ? [] : ['item_awaken_stone'];

    // 按玩家自己选过几次判断首箱：多人局里没开箱的队友，后面几箱也用 INITIAL 池
    const picked = this.pickedNames.get(playerId) ?? [];
    if (picked.length === 0) {
      excluded.push(...ALL_NAMES.filter((name) => !isTreasure(name)));
    } else if (picked.filter(isTreasure).length >= this.maxTreasurePicks) {
      excluded.push(...ALL_NAMES.filter(isTreasure));
    }
    return excluded;
  }

  // 排队的轮次到显示时才抽，否则候选不知道玩家在排队期间选了什么
  private showOrQueue(playerId: PlayerID, createRound: () => ItemLotteryRound): void {
    if (!this.isShowing(playerId) && !GameRules.Lottery.PassiveTome.isShowing(playerId)) {
      this.publish(playerId, createRound());
      return;
    }
    const queue = this.queuedRounds.get(playerId) ?? [];
    queue.push(createRound);
    this.queuedRounds.set(playerId, queue);
  }

  private publish(
    playerId: PlayerID,
    round: ItemLotteryRound,
    isRefreshed = false,
    paidRefreshCount = 0,
  ): void {
    this.roundId++;
    if (round.isAttributeTome !== 1 && round.candidates.length > 0) {
      LotteryRoundStats.OnShown(playerId, 'item', round.poolType, round.candidates);
    }
    CustomNetTables.SetTableValue('lottery_item', playerId.toString(), {
      ...round,
      roundId: this.roundId,
      isRefreshed,
      paidRefreshCount,
    });
  }

  private getPaidRefreshCost(paidCount: number): number {
    const index = Math.min(paidCount, this.paidRefreshCosts.length - 1);
    return this.paidRefreshCosts[index];
  }
}
