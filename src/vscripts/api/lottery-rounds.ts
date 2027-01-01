import { LotteryRoundsDto } from './analytics/dto/lottery-rounds-dto';
import { ApiClient, HttpMethod } from './api-client';
import { ApiHtmlProxy } from './api-html-proxy';
import { ApiRoute } from './api-route';
import { base64UrlEncode } from '../utils/base64url';

export const LOTTERY_ROUNDS_PATH = '/game/lottery-rounds';
export const PROXY_LOTTERY_ROUNDS_PATH = '/proxy/game-lottery-rounds-post';

/** Splits rounds into self-contained requests that fit the relay budget. */
export function splitLotteryRounds(
  stats: LotteryRoundsDto,
  maxBodyLength: number,
): LotteryRoundsDto[] {
  const fits = (request: LotteryRoundsDto) =>
    base64UrlEncode(json.encode(request)).length <= maxBodyLength;
  const requests: LotteryRoundsDto[] = [];
  let request: LotteryRoundsDto = { ...stats, rounds: [] };
  for (const round of stats.rounds) {
    const candidate = { ...request, rounds: [...request.rounds, round] };
    if (fits(candidate)) {
      request = candidate;
      continue;
    }
    if (request.rounds.length > 0) requests.push(request);
    request = { ...stats, rounds: [round] };
    if (!fits(request)) throw new Error('Lottery round exceeds relay budget');
  }
  if (request.rounds.length > 0) requests.push(request);
  return requests;
}

export class LotteryRoundsApi {
  public static Register(): void {
    ApiClient.RegisterProxyHandler(LOTTERY_ROUNDS_PATH, (target, parameter, _, callback) => {
      ApiHtmlProxy.Send(
        target,
        PROXY_LOTTERY_ROUNDS_PATH,
        { body: base64UrlEncode(json.encode(parameter.body)) },
        (data) => callback({ StatusCode: 200, Body: data } as CScriptHTTPResponse),
        (reason) => callback({ StatusCode: 0, Body: reason } as CScriptHTTPResponse),
      );
    });
  }

  public static Send(stats: LotteryRoundsDto): void {
    const budget = ApiHtmlProxy.GetBodyBudget(ApiRoute.GetTarget(), PROXY_LOTTERY_ROUNDS_PATH);
    for (const request of splitLotteryRounds(stats, budget)) {
      ApiClient.sendWithRetry({
        method: HttpMethod.POST,
        path: LOTTERY_ROUNDS_PATH,
        body: request,
        retryTimes: 1,
        successFunc: () => undefined,
        failureFunc: (data) => print(`[LotteryRounds] upload failed: ${data}`),
      });
    }
  }
}
