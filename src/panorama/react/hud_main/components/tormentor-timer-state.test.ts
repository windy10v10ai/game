import { getTormentorTimerState } from './tormentor-timer-state';

describe('getTormentorTimerState', () => {
  it('counts down to the next spawn', () => {
    expect(getTormentorTimerState(600, 600, 400)).toEqual({
      alive: false,
      time: '3:20',
      progress: 1 - 200 / 600,
    });
  });

  it('pads seconds and rounds partial seconds up', () => {
    expect(getTormentorTimerState(960, 360, 894.2).time).toBe('1:06');
  });

  it('stays at zero when the spawn is overdue', () => {
    expect(getTormentorTimerState(600, 600, 601)).toMatchObject({ time: '0:00', progress: 1 });
  });

  it('treats 0 as alive', () => {
    expect(getTormentorTimerState(0, 0, 700).alive).toBe(true);
  });
});
