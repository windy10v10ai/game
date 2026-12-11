import { LotteryRoundsDto } from './analytics/dto/lottery-rounds-dto';
import { ApiHtmlProxy } from './api-html-proxy';
import { PROXY_LOTTERY_ROUNDS_PATH, splitLotteryRounds } from './lottery-rounds';
import { base64UrlEncode } from '../utils/base64url';

jest.mock('./api-client.local', () => ({ GetLocalHostAPIKEY: () => 'test-key' }));

describe('splitLotteryRounds', () => {
  const stats: LotteryRoundsDto = {
    customMatchId: '999999999-999999999',
    version: 'v5.63',
    difficulty: 10,
    playerCount: 10,
    dotaTimeMsec: 7200000,
    steamId: 999999999,
    heroName: 'npc_dota_hero_skywrath_mage',
    teamId: 2,
    isWin: true,
    rounds: Array.from({ length: 150 }, (_, index) => ({
      lotteryType: 'item' as const,
      dotaTimeSec: 7200,
      pool: 'treasured',
      candidates: Array.from({ length: 4 }, (_unused, i) => ({
        name: `item_${index}_${i}_xxxxxxxx`,
        level: 7,
      })),
      picked: `item_${index}_0_xxxxxxxx`,
    })),
  };

  beforeAll(() => {
    Object.assign(globalThis, { json: { encode: JSON.stringify }, RandomInt: () => 0 });
  });

  it('keeps every round and repeats match fields in each request within budget', () => {
    const budget = ApiHtmlProxy.GetBodyBudget('direct', PROXY_LOTTERY_ROUNDS_PATH);
    const requests = splitLotteryRounds(stats, budget);
    expect(requests.length).toBeGreaterThan(1);
    expect(requests.flatMap((request) => request.rounds)).toEqual(stats.rounds);
    for (const request of requests) {
      expect(base64UrlEncode(JSON.stringify(request)).length).toBeLessThanOrEqual(budget);
      expect({ ...request, rounds: [] }).toEqual({ ...stats, rounds: [] });
    }
  });

  it('rejects a round that cannot fit and sends nothing for no rounds', () => {
    expect(() => splitLotteryRounds(stats, 100)).toThrow('relay budget');
    expect(splitLotteryRounds({ ...stats, rounds: [] }, 1000)).toEqual([]);
  });
});
