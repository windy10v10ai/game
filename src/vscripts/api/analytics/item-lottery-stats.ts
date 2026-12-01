import { PlayerHelper } from '../../modules/helper/player-helper';
import { ItemLotteryApi } from '../item-lottery';
import { GameEndDto } from './dto/game-end-dto';
import { ItemLotteryRoundDto } from './dto/item-lottery-dto';

/** Keeps every candidate set shown to each player until the match ends. */
export class ItemLotteryStats {
  private static rounds = new Map<PlayerID, ItemLotteryRoundDto[]>();

  public static OnShown(
    playerId: PlayerID,
    pool: string,
    candidates: { name: string; level: number }[],
  ): void {
    const rounds = this.rounds.get(playerId) ?? [];
    rounds.push({
      dotaTimeSec: Math.max(0, Math.floor(GameRules.GetDOTATime(false, false))),
      pool,
      candidates: candidates.map(({ name, level }) => ({ name, level })),
    });
    this.rounds.set(playerId, rounds);
  }

  /** Must run before the next round is shown, since it closes the latest one. */
  public static OnPicked(playerId: PlayerID, name: string): void {
    const rounds = this.rounds.get(playerId);
    if (rounds && rounds.length > 0) rounds[rounds.length - 1].picked = name;
  }

  public static Finish(gameEnd: GameEndDto): void {
    PlayerHelper.ForEachPlayer((playerId) => {
      const rounds = this.rounds.get(playerId);
      const steamId = PlayerResource.GetSteamAccountID(playerId);
      if (steamId <= 0 || !rounds || rounds.length === 0) return;
      const teamId = PlayerResource.GetTeam(playerId);
      ItemLotteryApi.Send({
        customMatchId: gameEnd.customMatchId,
        version: gameEnd.version,
        difficulty: gameEnd.difficulty,
        playerCount: gameEnd.playerCount,
        dotaTimeMsec: gameEnd.dotaTimeMsec,
        steamId,
        heroName: PlayerResource.GetSelectedHeroName(playerId),
        teamId,
        isWin: teamId === gameEnd.winnerTeamId,
        rounds,
      });
    });
    this.rounds.clear();
  }
}
