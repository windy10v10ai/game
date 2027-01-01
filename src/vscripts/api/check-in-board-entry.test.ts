import { CheckInBoardDto } from '../../common/dto/check-in-board';
import {
  buildFailedEntry,
  buildLoadingEntry,
  buildReadyEntry,
  isCheckInDoneError,
} from './check-in-board-entry';

const board: CheckInBoardDto = {
  period: '2026-12',
  checkedToday: true,
  flips: [{ day: '2026-12-01', type: 'season', amount: 100 }],
  prizes: [{ at: 4, type: 'memberDays', amount: 3 }],
};

describe('buildReadyEntry', () => {
  it('sends checkedToday as 0/1 and keeps the latest flip last', () => {
    const entry = buildReadyEntry(board, 'success');
    expect(entry.load).toBe('ready');
    expect(entry.checkIn).toBe('success');
    expect(entry.checkedToday).toBe(1);
    expect(entry.flips).toEqual(board.flips);
    expect(buildReadyEntry({ ...board, checkedToday: false }).checkedToday).toBe(0);
  });

  it('defaults the sign-in state to idle', () => {
    expect(buildReadyEntry(board).checkIn).toBe('idle');
  });
});

describe('loading and failed entries', () => {
  it('carry no board fields', () => {
    expect(buildLoadingEntry()).toEqual({ load: 'loading', checkIn: 'idle' });
    expect(buildFailedEntry()).toEqual({ load: 'failed', checkIn: 'idle' });
  });
});

describe('isCheckInDoneError', () => {
  it('recognises the relay error code and the direct JSON body', () => {
    expect(isCheckInDoneError('check_in_done')).toBe(true);
    expect(isCheckInDoneError('{"statusCode":409,"message":"check_in_done"}')).toBe(true);
    expect(isCheckInDoneError('{"statusCode":409,"message":"check_in_full"}')).toBe(true);
  });

  it('treats other failures as real failures', () => {
    expect(isCheckInDoneError('check_in_closed')).toBe(false);
    expect(isCheckInDoneError('timeout')).toBe(false);
    expect(isCheckInDoneError('')).toBe(false);
  });
});
