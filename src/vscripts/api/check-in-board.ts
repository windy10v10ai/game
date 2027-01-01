import { CheckInBoardNetTableEntry } from '../../common/dto/check-in-board';
import { EnvironmentHelper } from '../modules/helper/environment-helper';
import { MemberHelper } from '../modules/helper/member-helper';
import { PlayerHelper } from '../modules/helper/player-helper';
import { ApiClient, HttpMethod } from './api-client';
import {
  buildFailedEntry,
  buildLoadingEntry,
  buildReadyEntry,
  isCheckInDoneError,
} from './check-in-board-entry';
import { Player, PlayerInfoDto } from './player';

/** 游戏内签到：打开界面时拉签到板，点今天的格子签到，状态经 check_in_board net table 给界面 */
export class CheckInBoardApi {
  private loading = new Set<PlayerID>();
  private checkingIn = new Set<PlayerID>();
  private entries = new Map<PlayerID, CheckInBoardNetTableEntry>();

  constructor() {
    CustomGameEventManager.RegisterListener('check_in_board_load', (_, event) =>
      this.Load(event.PlayerID),
    );
    CustomGameEventManager.RegisterListener('check_in_board_check_in', (_, event) =>
      this.CheckIn(event.PlayerID),
    );
  }

  Load(playerId: PlayerID): void {
    // 签到请求在途时回包会带最新签到板，这里再拉只会拿到旧状态覆盖
    if (!PlayerHelper.IsHumanPlayerByPlayerId(playerId)) return;
    if (this.loading.has(playerId) || this.checkingIn.has(playerId)) return;

    if (EnvironmentHelper.IsInvalidGameEnvironment()) {
      this.setEntry(playerId, buildFailedEntry());
      return;
    }
    this.loading.add(playerId);
    this.setEntry(playerId, buildLoadingEntry());
    const steamId = PlayerResource.GetSteamAccountID(playerId);
    ApiClient.sendWithRetry({
      method: HttpMethod.GET,
      path: `/player/${steamId}/info`,
      querys: { include: 'checkInBoard' },
      successFunc: (data) => {
        this.loading.delete(playerId);
        const board = (json.decode(data)[0] as PlayerInfoDto).checkInBoard;
        // 活动未开放时后端不返回签到板
        this.setEntry(playerId, board ? buildReadyEntry(board) : buildFailedEntry());
      },
      failureFunc: (data) => {
        this.loading.delete(playerId);
        print(`[CheckInBoard] Load failed playerId=${playerId} data=${data}`);
        this.setEntry(playerId, buildFailedEntry());
      },
    });
  }

  CheckIn(playerId: PlayerID): void {
    if (!PlayerHelper.IsHumanPlayerByPlayerId(playerId)) return;
    const current = this.entries.get(playerId);
    if (!current || current.load !== 'ready' || this.checkingIn.has(playerId)) return;

    this.checkingIn.add(playerId);
    this.setEntry(playerId, { ...current, checkIn: 'pending' });
    const steamId = PlayerResource.GetSteamAccountID(playerId);
    ApiClient.sendWithRetry({
      method: HttpMethod.POST,
      path: `/player/${steamId}/check-in-board`,
      // 签到会发奖励，重试可能多发
      retryTimes: 1,
      successFunc: (data) => {
        this.checkingIn.delete(playerId);
        this.OnCheckInSuccess(playerId, current, json.decode(data)[0] as PlayerInfoDto);
      },
      failureFunc: (data) => {
        this.checkingIn.delete(playerId);
        if (isCheckInDoneError(data)) {
          // 别处已经签过，当作已签并重拉签到板
          this.setEntry(playerId, { ...current, checkIn: 'idle' });
          this.Load(playerId);
          return;
        }
        print(`[CheckInBoard] CheckIn failed playerId=${playerId} data=${data}`);
        this.setEntry(playerId, { ...current, checkIn: 'failed' });
      },
    });
  }

  private OnCheckInSuccess(
    playerId: PlayerID,
    previous: CheckInBoardNetTableEntry,
    player: PlayerInfoDto,
  ): void {
    const board = player.checkInBoard;
    if (!board) {
      this.setEntry(playerId, { ...previous, checkIn: 'failed' });
      return;
    }
    // 签到板只经 check_in_board 表下发，不进 player_table
    player.checkInBoard = undefined;
    // 奖励可能改变积分与会员，让个人主页顶部和英雄身上的会员状态跟上
    Player.MergePlayerInfo(player);
    const hero = PlayerResource.GetSelectedHeroEntity(playerId);
    if (hero) {
      MemberHelper.ApplyMemberModifier(hero);
    }
    this.setEntry(playerId, buildReadyEntry(board, 'success'));
  }

  private setEntry(playerId: PlayerID, entry: CheckInBoardNetTableEntry): void {
    this.entries.set(playerId, entry);
    CustomNetTables.SetTableValue('check_in_board', playerId.toString(), entry);
  }
}
