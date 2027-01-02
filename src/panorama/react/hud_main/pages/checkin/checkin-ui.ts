import type {
  CheckInBoardCheckInState,
  CheckInBoardLoadState,
  CheckInBoardNetTableEntry,
  CheckInFlipDto,
  CheckInGiftDto,
  CheckInPrizeDto,
  CheckInPrizeSlotDto,
} from '../../../../../common/dto/check-in-board';

export const BOARD_SIZE = 28;
export const BOARD_COLUMNS = 7;

/** net table 里的数组到客户端是带数字键的对象，空数组是空对象 */
function toList<T>(value: T[] | Record<string, T> | undefined | null): T[] {
  return value ? Object.values(value) : [];
}

export interface BoardView {
  load: CheckInBoardLoadState;
  checkIn: CheckInBoardCheckInState;
  checkedToday: boolean;
  flips: CheckInFlipDto[];
  prizes: CheckInPrizeSlotDto[];
  gift: CheckInGiftDto | null;
}

/** 还没收到数据时按读取中处理 */
export function toBoardView(entry: CheckInBoardNetTableEntry | null): BoardView {
  if (!entry) {
    return {
      load: 'loading',
      checkIn: 'idle',
      checkedToday: false,
      flips: [],
      prizes: [],
      gift: null,
    };
  }
  const ready = entry.load === 'ready';
  return {
    load: entry.load,
    checkIn: entry.checkIn,
    checkedToday: ready && entry.checkedToday === 1,
    flips: ready ? toList(entry.flips) : [],
    prizes: ready ? toList(entry.prizes) : [],
    gift: ready && entry.gift ? { ...entry.gift, rewards: toList(entry.gift.rewards) } : null,
  };
}

export type CellKind =
  | 'empty'
  | 'season'
  | 'member'
  | 'prizeDone'
  | 'prizeLocked'
  | 'today'
  | 'todayPrize';

export interface CellView {
  n: number;
  kind: CellKind;
  amount?: number;
  prize?: CheckInPrizeDto;
}

export function isToday(view: BoardView, n: number): boolean {
  return (
    view.load === 'ready' &&
    !view.checkedToday &&
    view.flips.length < BOARD_SIZE &&
    n === view.flips.length + 1
  );
}

export function getCells(view: BoardView): CellView[] {
  const count = view.flips.length;
  const cells: CellView[] = [];
  for (let n = 1; n <= BOARD_SIZE; n++) {
    const slot = view.prizes.find((p) => p.at === n);
    const slotPrize: CheckInPrizeDto | undefined = slot && { type: slot.type, amount: slot.amount };
    if (view.load !== 'ready') {
      cells.push({ n, kind: 'empty' });
    } else if (n <= count) {
      const flip = view.flips[n - 1];
      const prize = flip.prize ?? slotPrize;
      if (prize) {
        cells.push({ n, kind: 'prizeDone', prize });
      } else {
        cells.push({ n, kind: flip.type === 'member' ? 'member' : 'season', amount: flip.amount });
      }
    } else if (isToday(view, n)) {
      cells.push({ n, kind: slotPrize ? 'todayPrize' : 'today', prize: slotPrize });
    } else {
      cells.push(slotPrize ? { n, kind: 'prizeLocked', prize: slotPrize } : { n, kind: 'empty' });
    }
  }
  return cells;
}

export type Plaque =
  | { kind: 'tap' }
  | { kind: 'todayPrize'; prize: CheckInPrizeDto }
  | { kind: 'next'; days: number; prize: CheckInPrizeDto }
  | { kind: 'complete' }
  | { kind: 'loading' };

/** 读取失败时不显示铭牌，那时整块签到板换成失败提示 */
export function getPlaque(view: BoardView): Plaque | null {
  const count = view.flips.length;
  if (view.load === 'loading') return { kind: 'loading' };
  if (view.load !== 'ready') return null;
  if (count >= BOARD_SIZE) return { kind: 'complete' };
  if (!view.checkedToday) {
    const slot = view.prizes.find((p) => p.at === count + 1);
    return slot ? { kind: 'todayPrize', prize: slot } : { kind: 'tap' };
  }
  const next = view.prizes.filter((p) => p.at > count).sort((a, b) => a.at - b.at)[0];
  return next ? { kind: 'next', days: next.at - count, prize: next } : null;
}

/** 今天那格是否可以点：读完、今天没签、不在签到途中 */
export function canCheckIn(view: BoardView): boolean {
  return (
    view.load === 'ready' &&
    !view.checkedToday &&
    view.flips.length < BOARD_SIZE &&
    view.checkIn !== 'pending'
  );
}

export type RevealFace =
  | { kind: 'season'; amount: number }
  | { kind: 'member'; amount: number }
  | { kind: 'prize'; prize: CheckInPrizeDto };

/** 揭晓的牌面取最新一次翻开的格子，会员积分与大奖用金色牌面 */
export function getRevealFace(view: BoardView): RevealFace | null {
  const flip = view.flips[view.flips.length - 1];
  if (!flip) return null;
  if (flip.prize) return { kind: 'prize', prize: flip.prize };
  const amount = flip.amount ?? 0;
  return flip.type === 'member' ? { kind: 'member', amount } : { kind: 'season', amount };
}

export type WaitingOutcome = 'wait' | 'reveal' | 'failed' | 'cancel';

/**
 * 点下今天的格子后，根据最新数据决定大牌下一步。
 * 在别处已经签过时不会出现失败：签到状态回到空闲，重新读到的数据显示今天已签，此时直接收起、不播揭晓。
 */
export function decideWaiting(view: BoardView, minWaitDone: boolean): WaitingOutcome {
  if (view.checkIn === 'failed') return 'failed';
  if (view.checkIn === 'success') return minWaitDone ? 'reveal' : 'wait';
  if (view.load === 'failed') return 'cancel';
  if (view.load === 'ready' && view.checkedToday && view.checkIn === 'idle') return 'cancel';
  return 'wait';
}

export type CellTip =
  | { kind: 'season' | 'member'; n: number; amount: number }
  | { kind: 'prizeDone' | 'prizeLocked'; n: number; prize: CheckInPrizeDto };

export function getCellTip(cell: CellView): CellTip | null {
  switch (cell.kind) {
    case 'season':
    case 'member':
      return { kind: cell.kind, n: cell.n, amount: cell.amount ?? 0 };
    case 'prizeDone':
    case 'prizeLocked':
      return cell.prize ? { kind: cell.kind, n: cell.n, prize: cell.prize } : null;
    default:
      return null;
  }
}

export type GiftHint =
  | { kind: 'upcoming' | 'claimable' | 'tomorrow'; month: number; day: number }
  | { kind: 'claimed' };

/** 礼包卡的说明文字：未开始报开始日，可领取报截止日，今天已签过则提示明天来领 */
export function getGiftHint(gift: CheckInGiftDto, checkedToday: boolean): GiftHint {
  if (gift.status === 'claimed') return { kind: 'claimed' };
  const upcoming = gift.status === 'upcoming';
  // 按字面拆 UTC 日期，避免按玩家时区换算后差一天
  const [, month, day] = (upcoming ? gift.start : gift.end).split('-').map(Number);
  const claimable = checkedToday ? 'tomorrow' : 'claimable';
  return { kind: upcoming ? 'upcoming' : claimable, month, day };
}

/** 本次签到刚领到的节日礼包，没领到返回 null */
export function claimedGift(
  before: CheckInGiftDto | null,
  after: CheckInGiftDto | null,
): CheckInGiftDto | null {
  return after?.status === 'claimed' && before?.status !== 'claimed' ? after : null;
}
