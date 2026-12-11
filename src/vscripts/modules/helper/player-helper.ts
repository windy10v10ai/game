import { normalizeControlTime } from '../event/game-end/game-end-point';

export class PlayerHelper {
  // 小熊挂着德鲁伊的玩家 ID，且 IsRealHero 对它返回 true，电脑方的小熊按英雄处理会被传回基地、挂 bot AI、改写复活时间
  static IsSpiritBear(npc: CDOTA_BaseNPC | undefined): boolean {
    return npc !== undefined && npc.GetUnitName().startsWith('npc_dota_lone_druid_bear');
  }

  /** 真英雄且不是德鲁伊小熊 */
  static IsPlayerHero(npc: CDOTA_BaseNPC | undefined): npc is CDOTA_BaseNPC_Hero {
    return npc !== undefined && npc.IsRealHero() && !this.IsSpiritBear(npc);
  }

  // 玩家的小熊保持算玩家单位：玩家属性、会员、近战加成等玩家加成原本就挂在小熊身上，不能因修传送顺带取消
  static IsHumanPlayer(npc: CDOTA_BaseNPC | undefined): boolean {
    if (npc && npc.IsRealHero()) {
      const playerId = npc.GetPlayerOwnerID();
      if (playerId >= 0) {
        return this.IsHumanPlayerByPlayerId(playerId);
      }
    }
    return false;
  }

  static IsHumanPlayerByPlayerId(playerId: PlayerID): boolean {
    const player = PlayerResource.GetPlayer(playerId);
    if (player) {
      const steamAccountID = PlayerResource.GetSteamAccountID(playerId);
      if (steamAccountID > 0) {
        return true;
      }
    }
    return false;
  }

  static IsBotPlayer(npc: CDOTA_BaseNPC | undefined): boolean {
    if (this.IsPlayerHero(npc)) {
      return this.IsBotPlayerByPlayerId(npc.GetPlayerID());
    }
    return false;
  }

  static IsBotPlayerByPlayerId(playerId: PlayerID): boolean {
    const player = PlayerResource.GetPlayer(playerId);
    if (player) {
      const steamAccountID = PlayerResource.GetSteamAccountID(playerId);
      if (steamAccountID === 0) {
        return true;
      }
    }
    return false;
  }

  static ForEachPlayer(callback: (playerId: PlayerID) => void) {
    for (let i = 0; i < DOTA_MAX_TEAM_PLAYERS; i++) {
      if (PlayerResource.IsValidPlayer(i)) {
        callback(i);
      }
    }
  }

  static FindHeroBySteeamAccountId(steamAccountId: number): CDOTA_BaseNPC_Hero | undefined {
    for (let i = 0; i < DOTA_MAX_TEAM_PLAYERS; i++) {
      if (PlayerResource.IsValidPlayer(i)) {
        const player = PlayerResource.GetPlayer(i);
        if (player) {
          if (PlayerResource.GetSteamAccountID(i) === steamAccountId) {
            return player.GetAssignedHero();
          }
        }
      }
    }
    return undefined;
  }

  static IsGoodTeamUnit(unit: CDOTA_BaseNPC | undefined): boolean {
    if (!unit) {
      return false;
    }
    return unit.GetTeamNumber() === DotaTeam.GOODGUYS;
  }

  static IsGoodTeamPlayer(playerId: PlayerID): boolean {
    return PlayerResource.GetTeam(playerId) === DotaTeam.GOODGUYS;
  }

  static GetHumamPlayerCount(): number {
    let count = 0;
    this.ForEachPlayer((playerId) => {
      if (this.IsHumanPlayerByPlayerId(playerId)) {
        count++;
      }
    });
    return count;
  }

  /** 真人不少于 2 人的多人局，Tools 模式放行以便单机验证。 */
  static IsMultiplayerGame(): boolean {
    return IsInToolsMode() || this.GetHumamPlayerCount() >= 2;
  }

  static GetDamageTaken(playerId: PlayerID): number {
    let damageTaken = 0;
    for (let victimID = 0; victimID < DOTA_MAX_TEAM_PLAYERS; victimID++) {
      if (
        PlayerResource.IsValidPlayerID(victimID) &&
        PlayerResource.IsValidPlayer(victimID) &&
        PlayerResource.GetSelectedHeroEntity(victimID)
      ) {
        if (PlayerResource.GetTeam(victimID) !== PlayerResource.GetTeam(playerId)) {
          damageTaken += PlayerResource.GetDamageDoneToHero(victimID, playerId);
        }
      }
    }
    return damageTaken;
  }

  // 扣除从虚拟金币库转回的金额，与 end_screen_2.js money 列口径一致
  static GetTotalGoldEarned(playerId: PlayerID): number {
    const virtualGoldData = CustomNetTables.GetTableValue(
      'player_virtual_gold',
      playerId.toString(),
    );
    const transferredBackTotal = virtualGoldData?.transferred_back_total ?? 0;
    return Math.max(0, PlayerResource.GetTotalEarnedGold(playerId) - transferredBackTotal);
  }

  private static maxStuns = new Map<PlayerID, number>();

  // 引擎返回的控制时间偶尔会回落，取本局读到过的最大值，保证展示给玩家的数值不倒退
  static GetStuns(playerId: PlayerID): number {
    const stuns = Math.max(
      this.maxStuns.get(playerId) ?? 0,
      normalizeControlTime(PlayerResource.GetStuns(playerId)),
    );
    this.maxStuns.set(playerId, stuns);
    return stuns;
  }
}
