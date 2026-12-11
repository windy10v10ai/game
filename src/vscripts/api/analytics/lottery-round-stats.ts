import { PlayerHelper } from '../../modules/helper/player-helper';
import { LotteryRoundsApi } from '../lottery-rounds';
import { GameEndDto } from './dto/game-end-dto';
import { LotteryRoundDto, LotteryType } from './dto/lottery-rounds-dto';

/** Keeps every candidate set shown to each player until the match ends. */
export class LotteryRoundStats {
  private static rounds = new Map<PlayerID, LotteryRoundDto[]>();

  public static OnShown(
    playerId: PlayerID,
    lotteryType: LotteryType,
    pool: string,
    candidates: { name: string; level: number }[],
  ): void {
    const rounds = this.rounds.get(playerId) ?? [];
    rounds.push({
      lotteryType,
      dotaTimeSec: Math.max(0, Math.floor(GameRules.GetDOTATime(false, false))),
      pool,
      candidates: candidates.map(({ name, level }) => ({ name, level })),
    });
    this.rounds.set(playerId, rounds);
  }

  /** Must run before the next round of the same type is shown, since it closes the latest one. */
  public static OnPicked(playerId: PlayerID, lotteryType: LotteryType, name: string): void {
    const rounds = this.rounds.get(playerId);
    if (!rounds) return;
    for (let i = rounds.length - 1; i >= 0; i--) {
      if (rounds[i].lotteryType === lotteryType) {
        rounds[i].picked = name;
        return;
      }
    }
  }

  public static Finish(gameEnd: GameEndDto): void {
    PlayerHelper.ForEachPlayer((playerId) => {
      const rounds = this.rounds.get(playerId);
      const steamId = PlayerResource.GetSteamAccountID(playerId);
      if (steamId <= 0 || !rounds || rounds.length === 0) return;
      const teamId = PlayerResource.GetTeam(playerId);
      LotteryRoundsApi.Send({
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
