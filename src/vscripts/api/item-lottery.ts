import { ItemLotteryDto } from './analytics/dto/item-lottery-dto';
import { ApiClient, HttpMethod } from './api-client';
import { ApiHtmlProxy } from './api-html-proxy';
import { ApiRoute } from './api-route';
import { base64UrlEncode } from '../utils/base64url';

export const ITEM_LOTTERY_PATH = '/game/item-lottery';
export const PROXY_ITEM_LOTTERY_PATH = '/proxy/game-item-lottery-post';

/** Splits rounds into self-contained requests that fit the relay budget. */
export function splitItemLottery(stats: ItemLotteryDto, maxBodyLength: number): ItemLotteryDto[] {
  const fits = (request: ItemLotteryDto) =>
    base64UrlEncode(json.encode(request)).length <= maxBodyLength;
  const requests: ItemLotteryDto[] = [];
  let request: ItemLotteryDto = { ...stats, rounds: [] };
  for (const round of stats.rounds) {
    const candidate = { ...request, rounds: [...request.rounds, round] };
    if (fits(candidate)) {
      request = candidate;
      continue;
    }
    if (request.rounds.length > 0) requests.push(request);
    request = { ...stats, rounds: [round] };
    if (!fits(request)) throw new Error('Item lottery round exceeds relay budget');
  }
  if (request.rounds.length > 0) requests.push(request);
  return requests;
}

export class ItemLotteryApi {
  public static Register(): void {
    ApiClient.RegisterProxyHandler(ITEM_LOTTERY_PATH, (target, parameter, _, callback) => {
      ApiHtmlProxy.Send(
        target,
        PROXY_ITEM_LOTTERY_PATH,
        { body: base64UrlEncode(json.encode(parameter.body)) },
        (data) => callback({ StatusCode: 200, Body: data } as CScriptHTTPResponse),
        (reason) => callback({ StatusCode: 0, Body: reason } as CScriptHTTPResponse),
      );
    });
  }

  public static Send(stats: ItemLotteryDto): void {
    const budget = ApiHtmlProxy.GetBodyBudget(ApiRoute.GetTarget(), PROXY_ITEM_LOTTERY_PATH);
    for (const request of splitItemLottery(stats, budget)) {
      ApiClient.sendWithRetry({
        method: HttpMethod.POST,
        path: ITEM_LOTTERY_PATH,
        body: request,
        retryTimes: 1,
        successFunc: () => undefined,
        failureFunc: (data) => print(`[ItemLottery] upload failed: ${data}`),
      });
    }
  }
}
