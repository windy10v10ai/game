export interface ItemLotteryRoundDto {
  dotaTimeSec: number;
  pool: string;
  candidates: { name: string; level: number }[];
  picked?: string;
}

export interface ItemLotteryDto {
  customMatchId: string;
  version: string;
  difficulty: number;
  playerCount: number;
  dotaTimeMsec: number;
  steamId: number;
  heroName: string;
  teamId: number;
  isWin: boolean;
  rounds: ItemLotteryRoundDto[];
}
