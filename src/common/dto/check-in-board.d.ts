export type CheckInFlipType = 'season' | 'member';
export type CheckInPrizeType = 'memberDays' | 'resetVoucher' | 'season';

export interface CheckInPrizeDto {
  type: CheckInPrizeType;
  amount: number;
}

/** 签到板上已翻开的一格，最新一条在数组末尾。大奖格只有 prize，其余格只有 type 与 amount */
export interface CheckInFlipDto {
  day: string;
  type?: CheckInFlipType;
  amount?: number;
  prize?: CheckInPrizeDto;
}

/** 大奖格，at 为第几次签到 */
export interface CheckInPrizeSlotDto extends CheckInPrizeDto {
  at: number;
}

export type CheckInGiftStatus = 'upcoming' | 'claimable' | 'claimed';

/** 节日礼包，start 与 end 是领取期首末日（含），UTC 日期 YYYY-MM-DD */
export interface CheckInGiftDto {
  id: string;
  start: string;
  end: string;
  rewards: CheckInPrizeDto[];
  status: CheckInGiftStatus;
}

/** 后端 checkInBoard 字段，活动未开放时整个字段不存在 */
export interface CheckInBoardDto {
  period: string;
  checkedToday: boolean;
  flips: CheckInFlipDto[];
  prizes: CheckInPrizeSlotDto[];
  gift?: CheckInGiftDto;
}

export type CheckInBoardLoadState = 'loading' | 'failed' | 'ready';
export type CheckInBoardCheckInState = 'idle' | 'pending' | 'success' | 'failed';

/** check_in_board net table 单个玩家条目，key = playerId */
export interface CheckInBoardNetTableEntry {
  /** 签到板读取状态，failed 含离线模式与活动未开放 */
  load: CheckInBoardLoadState;
  /** 本次签到状态，success 表示刚签成功，结果是 flips 最后一条 */
  checkIn: CheckInBoardCheckInState;
  /** 以下各项只在 load 为 ready 时存在 */
  period?: string;
  checkedToday?: 0 | 1;
  flips?: CheckInFlipDto[];
  prizes?: CheckInPrizeSlotDto[];
  /** 节日礼包展示期外不存在 */
  gift?: CheckInGiftDto;
}
