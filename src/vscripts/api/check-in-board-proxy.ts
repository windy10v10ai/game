import { ApiClient, ApiParameter, ProxyPathParams } from './api-client';
import { ApiHtmlProxy } from './api-html-proxy';
import { type ApiTarget } from './api-route';
import { isCheckInDoneError } from './check-in-board-entry';

const CHECK_IN_BOARD_PATTERN = '/player/:steamId/check-in-board';
const PROXY_CHECK_IN_BOARD_PATH = '/proxy/player-check-in-board-post';

/** 把签到转成 /proxy/player-check-in-board-post，签到板的读取走已有的玩家信息代发 */
export class CheckInBoardProxy {
  public static Register(): void {
    ApiClient.RegisterProxyHandler(CHECK_IN_BOARD_PATTERN, CheckInBoardProxy.Handle);
  }

  private static Handle(
    target: ApiTarget,
    _apiParameter: ApiParameter,
    pathParams: ProxyPathParams,
    callbackFunc: (result: CScriptHTTPResponse) => void,
  ): void {
    const steamId = pathParams.steamId;
    ApiHtmlProxy.Send(
      target,
      PROXY_CHECK_IN_BOARD_PATH,
      { steamId },
      (data) => {
        callbackFunc({ StatusCode: 200, Body: data } as CScriptHTTPResponse);
      },
      (reason) => {
        print(`[CheckInBoardProxy] steamId=${steamId} proxy failed: ${reason}`);
        // 今天已签是业务结果不是网络故障，用不可重试的 409 交给调用方分流
        const statusCode = isCheckInDoneError(reason) ? 409 : 0;
        callbackFunc({ StatusCode: statusCode, Body: reason } as CScriptHTTPResponse);
      },
    );
  }
}
