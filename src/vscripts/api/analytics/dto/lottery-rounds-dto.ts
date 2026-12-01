export type LotteryType = 'item';

export interface LotteryRoundDto {
  lotteryType: LotteryType;
  dotaTimeSec: number;
  pool: string;
  candidates: { name: string; level: number }[];
  picked?: string;
}

export interface LotteryRoundsDto {
  customMatchId: string;
  version: string;
  difficulty: number;
  playerCount: number;
  dotaTimeMsec: number;
  steamId: number;
  heroName: string;
  teamId: number;
  isWin: boolean;
  rounds: LotteryRoundDto[];
}
