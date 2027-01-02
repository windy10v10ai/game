import type {
  CheckInBoardNetTableEntry,
  CheckInFlipDto,
} from '../../../../../common/dto/check-in-board';
import {
  canCheckIn,
  claimedGift,
  decideWaiting,
  getCellTip,
  getCells,
  getGiftHint,
  getPlaque,
  getRevealFace,
  toBoardView,
} from './checkin-ui';

const PRIZES = [
  { at: 4, type: 'memberDays' as const, amount: 3 },
  { at: 12, type: 'resetVoucher' as const, amount: 1 },
  { at: 20, type: 'memberDays' as const, amount: 1 },
  { at: 28, type: 'memberDays' as const, amount: 3 },
];

const SEASON_PRIZE = { at: 1, type: 'season' as const, amount: 2000 };

// 模拟 net table 传到客户端的形状：数组变成带数字键的对象
function asObject<T>(list: T[]): Record<string, T> {
  const obj: Record<string, T> = {};
  list.forEach((v, i) => {
    obj[String(i + 1)] = v;
  });
  return obj;
}

function entry(
  count: number,
  checkedToday: boolean,
  patch: Partial<CheckInBoardNetTableEntry> = {},
): CheckInBoardNetTableEntry {
  const flips: CheckInFlipDto[] = [];
  for (let n = 1; n <= count; n++) {
    const slot = PRIZES.find((p) => p.at === n);
    flips.push(
      slot
        ? { day: `d${n}`, prize: { type: slot.type, amount: slot.amount } }
        : {
            day: `d${n}`,
            type: n % 5 === 0 ? ('member' as const) : ('season' as const),
            amount: 100,
          },
    );
  }
  return {
    load: 'ready',
    checkIn: 'idle',
    period: '2026-12',
    checkedToday: checkedToday ? 1 : 0,
    flips: asObject(flips) as never,
    prizes: asObject(PRIZES) as never,
    ...patch,
  };
}

describe('toBoardView', () => {
  it('没有数据时按读取中处理', () => {
    expect(toBoardView(null).load).toBe('loading');
  });

  it('一次没签时 flips 是空对象', () => {
    const view = toBoardView(entry(0, false));
    expect(view.flips).toEqual([]);
    expect(view.prizes).toHaveLength(4);
  });

  it('读取失败时不带签到板内容', () => {
    const view = toBoardView({ load: 'failed', checkIn: 'idle' });
    expect(view.flips).toEqual([]);
    expect(view.checkedToday).toBe(false);
  });
});

describe('getCells', () => {
  it('读取中是 28 个空位', () => {
    const cells = getCells(toBoardView(null));
    expect(cells).toHaveLength(28);
    expect(cells.every((c) => c.kind === 'empty')).toBe(true);
  });

  it('签过 13 次今天没签：今天是第 14 格，大奖格按是否到达区分', () => {
    const cells = getCells(toBoardView(entry(13, false)));
    expect(cells[0].kind).toBe('season');
    expect(cells[3].kind).toBe('prizeDone');
    expect(cells[4].kind).toBe('member');
    expect(cells[11].kind).toBe('prizeDone');
    expect(cells[13].kind).toBe('today');
    expect(cells[19].kind).toBe('prizeLocked');
    expect(cells[27].kind).toBe('prizeLocked');
    expect(cells[20].kind).toBe('empty');
  });

  it('今天是大奖日', () => {
    const cells = getCells(toBoardView(entry(3, false)));
    expect(cells[3].kind).toBe('todayPrize');
    expect(cells[3].prize?.type).toBe('memberDays');
  });

  it('今天已签时没有可点的格子', () => {
    const cells = getCells(toBoardView(entry(14, true)));
    expect(cells.some((c) => c.kind === 'today' || c.kind === 'todayPrize')).toBe(false);
  });

  it('第 1 格节日大奖当天可领', () => {
    const view = toBoardView(entry(0, false, { prizes: asObject([SEASON_PRIZE]) as never }));
    expect(getCells(view)[0]).toEqual({
      n: 1,
      kind: 'todayPrize',
      prize: { type: 'season', amount: 2000 },
    });
    expect(getPlaque(view)).toEqual({ kind: 'todayPrize', prize: SEASON_PRIZE });
  });

  it('第 1 格节日大奖领取后显示已领', () => {
    const cells = getCells(
      toBoardView(
        entry(1, true, {
          prizes: asObject([SEASON_PRIZE]) as never,
          flips: asObject([{ day: 'd1', prize: { type: 'season', amount: 2000 } }]) as never,
        }),
      ),
    );
    expect(cells[0]).toEqual({
      n: 1,
      kind: 'prizeDone',
      prize: { type: 'season', amount: 2000 },
    });
  });

  it('签满后全部是已签', () => {
    const view = toBoardView(entry(28, true));
    expect(getCells(view).every((c) => ['season', 'member', 'prizeDone'].includes(c.kind))).toBe(
      true,
    );
  });
});

describe('getPlaque', () => {
  it('今天没签的普通日', () => {
    expect(getPlaque(toBoardView(entry(13, false)))).toEqual({ kind: 'tap' });
  });

  it('今天没签的大奖日', () => {
    expect(getPlaque(toBoardView(entry(3, false)))).toEqual({
      kind: 'todayPrize',
      prize: PRIZES[0],
    });
  });

  it('今天已签：离下一个大奖还有几天', () => {
    expect(getPlaque(toBoardView(entry(14, true)))).toEqual({
      kind: 'next',
      days: 6,
      prize: PRIZES[2],
    });
  });

  it('签满', () => {
    expect(getPlaque(toBoardView(entry(28, true)))).toEqual({ kind: 'complete' });
  });

  it('读取中', () => {
    expect(getPlaque(toBoardView(null))).toEqual({ kind: 'loading' });
  });
});

describe('canCheckIn', () => {
  it('等待结果时不能再点', () => {
    expect(canCheckIn(toBoardView(entry(13, false)))).toBe(true);
    expect(canCheckIn(toBoardView(entry(13, false, { checkIn: 'pending' })))).toBe(false);
    expect(canCheckIn(toBoardView(entry(13, false, { checkIn: 'failed' })))).toBe(true);
    expect(canCheckIn(toBoardView(entry(14, true)))).toBe(false);
    expect(canCheckIn(toBoardView(null))).toBe(false);
  });
});

describe('getRevealFace', () => {
  it('按最新一格决定牌面', () => {
    expect(getRevealFace(toBoardView(entry(13, true)))).toEqual({ kind: 'season', amount: 100 });
    expect(getRevealFace(toBoardView(entry(15, true)))).toEqual({ kind: 'member', amount: 100 });
    expect(getRevealFace(toBoardView(entry(12, true)))).toEqual({
      kind: 'prize',
      prize: { type: 'resetVoucher', amount: 1 },
    });
    expect(getRevealFace(toBoardView(entry(0, false)))).toBeNull();
  });

  it('揭晓节日大奖时牌面是 prize', () => {
    const view = toBoardView(
      entry(1, true, {
        prizes: asObject([SEASON_PRIZE]) as never,
        flips: asObject([{ day: 'd1', prize: { type: 'season', amount: 2000 } }]) as never,
      }),
    );
    expect(getRevealFace(view)).toEqual({
      kind: 'prize',
      prize: { type: 'season', amount: 2000 },
    });
  });
});

describe('decideWaiting', () => {
  it('等服务器返回', () => {
    expect(decideWaiting(toBoardView(entry(13, false)), false)).toBe('wait');
    expect(decideWaiting(toBoardView(entry(13, false, { checkIn: 'pending' })), true)).toBe('wait');
  });

  it('成功后至少停够最短时间才揭晓', () => {
    const view = toBoardView(entry(14, true, { checkIn: 'success' }));
    expect(decideWaiting(view, false)).toBe('wait');
    expect(decideWaiting(view, true)).toBe('reveal');
  });

  it('失败立即收起', () => {
    expect(decideWaiting(toBoardView(entry(13, false, { checkIn: 'failed' })), false)).toBe(
      'failed',
    );
  });

  it('在别处已签过：重新读到已签后直接收起，读取途中继续等', () => {
    expect(decideWaiting(toBoardView({ load: 'loading', checkIn: 'idle' }), true)).toBe('wait');
    expect(decideWaiting(toBoardView(entry(14, true)), false)).toBe('cancel');
  });

  it('读取失败时收起', () => {
    expect(decideWaiting(toBoardView({ load: 'failed', checkIn: 'idle' }), false)).toBe('cancel');
  });
});

describe('getCellTip', () => {
  it('已签、已领大奖、未到的大奖有提示，空位与今天没有', () => {
    const cells = getCells(toBoardView(entry(13, false)));
    expect(getCellTip(cells[0])).toEqual({ kind: 'season', n: 1, amount: 100 });
    expect(getCellTip(cells[4])?.kind).toBe('member');
    expect(getCellTip(cells[3])?.kind).toBe('prizeDone');
    expect(getCellTip(cells[19])?.kind).toBe('prizeLocked');
    expect(getCellTip(cells[13])).toBeNull();
    expect(getCellTip(cells[20])).toBeNull();
  });
});

const GIFT = {
  id: 'anniversary',
  start: '2027-12-04',
  end: '2027-12-10',
  rewards: [
    { type: 'memberDays' as const, amount: 3 },
    { type: 'season' as const, amount: 2000 },
  ],
  status: 'claimable' as const,
};

describe('节日礼包', () => {
  it('rewards 从 net table 的对象还原成数组，没有 gift 字段时为 null', () => {
    const view = toBoardView(
      entry(0, false, { gift: { ...GIFT, rewards: asObject(GIFT.rewards) as never } }),
    );
    expect(view.gift?.rewards).toEqual(GIFT.rewards);
    expect(toBoardView(entry(0, false)).gift).toBeNull();
    expect(toBoardView(null).gift).toBeNull();
  });

  it('按状态给出说明', () => {
    expect(getGiftHint({ ...GIFT, status: 'upcoming' }, false)).toEqual({
      kind: 'upcoming',
      month: 12,
      day: 4,
    });
    expect(getGiftHint(GIFT, false)).toEqual({ kind: 'claimable', month: 12, day: 10 });
    expect(getGiftHint(GIFT, true)).toEqual({ kind: 'tomorrow', month: 12, day: 10 });
    expect(getGiftHint({ ...GIFT, status: 'claimed' }, true)).toEqual({ kind: 'claimed' });
  });

  it('只有本次签到领到时才弹大牌', () => {
    const claimed = { ...GIFT, status: 'claimed' as const };
    expect(claimedGift(GIFT, claimed)).toBe(claimed);
    expect(claimedGift(null, claimed)).toBe(claimed);
    expect(claimedGift(claimed, claimed)).toBeNull();
    expect(claimedGift(GIFT, GIFT)).toBeNull();
    expect(claimedGift(null, null)).toBeNull();
  });
});
