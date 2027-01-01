import {
  CheckInBoardCheckInState,
  CheckInBoardDto,
  CheckInBoardNetTableEntry,
} from '../../common/dto/check-in-board';

const CHECK_IN_DONE_CODES = ['check_in_done', 'check_in_full'];

export function buildLoadingEntry(
  checkIn: CheckInBoardCheckInState = 'idle',
): CheckInBoardNetTableEntry {
  return { load: 'loading', checkIn };
}

export function buildFailedEntry(
  checkIn: CheckInBoardCheckInState = 'idle',
): CheckInBoardNetTableEntry {
  return { load: 'failed', checkIn };
}

export function buildReadyEntry(
  board: CheckInBoardDto,
  checkIn: CheckInBoardCheckInState = 'idle',
): CheckInBoardNetTableEntry {
  return {
    load: 'ready',
    checkIn,
    period: board.period,
    // 布尔值在 net table 里以 0/1 传输
    checkedToday: board.checkedToday ? 1 : 0,
    flips: board.flips,
    prizes: board.prizes,
    gift: board.gift,
  };
}

// 直连时错误码在 JSON 响应体的 message 里，代发时就是错误码本身，都按子串认
export function isCheckInDoneError(body: string): boolean {
  return CHECK_IN_DONE_CODES.some((code) => body.indexOf(code) >= 0);
}
