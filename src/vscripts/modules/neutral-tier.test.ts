import {
  formatNeutralTierCountdown,
  getNeutralTierRemainingSeconds,
  getNeutralTierStartTimes,
  getNextLockedNeutralTier,
} from './neutral-tier';

describe('getNeutralTierStartTimes', () => {
  it('uses the base schedule with the largest late delay below multiplier 4', () => {
    expect(getNeutralTierStartTimes(1)).toEqual([5 * 60, 11 * 60, 17 * 60, 23 * 60]);
  });

  it('delays one minute less per difficulty step', () => {
    expect(getNeutralTierStartTimes(4)).toEqual([4 * 60, 10 * 60, 16 * 60, 22 * 60]);
    expect(getNeutralTierStartTimes(6)).toEqual([3 * 60, 8 * 60, 14 * 60, 20 * 60]);
    expect(getNeutralTierStartTimes(8)).toEqual([2 * 60, 7 * 60, 12 * 60, 18 * 60]);
    expect(getNeutralTierStartTimes(10)).toEqual([1 * 60, 6 * 60, 11 * 60, 16 * 60]);
  });

  it('keeps the base schedule when every tier unlocks immediately', () => {
    expect(getNeutralTierStartTimes(15)).toEqual([0, 5 * 60, 10 * 60, 15 * 60]);
    expect(getNeutralTierStartTimes(20)).toEqual([0, 5 * 60, 10 * 60, 15 * 60]);
  });

  it('applies the delay of the highest reached difficulty step', () => {
    expect(getNeutralTierStartTimes(7)).toEqual(getNeutralTierStartTimes(6));
    expect(getNeutralTierStartTimes(9)).toEqual(getNeutralTierStartTimes(8));
  });

  it('keeps the delay step at the lower bound of each threshold', () => {
    expect(getNeutralTierStartTimes(3)).toEqual([5 * 60, 11 * 60, 17 * 60, 23 * 60]);
    expect(getNeutralTierStartTimes(5)).toEqual([4 * 60, 10 * 60, 16 * 60, 22 * 60]);
    expect(getNeutralTierStartTimes(9)).toEqual([2 * 60, 7 * 60, 12 * 60, 18 * 60]);
    expect(getNeutralTierStartTimes(14)).toEqual([1 * 60, 6 * 60, 11 * 60, 16 * 60]);
  });
});

describe('getNeutralTierRemainingSeconds', () => {
  const startTimes = [300, 660, 1020, 1380];

  it('counts down every tier from the same game time', () => {
    expect(getNeutralTierRemainingSeconds(0, startTimes)).toEqual([300, 660, 1020, 1380]);
    expect(getNeutralTierRemainingSeconds(600, startTimes)).toEqual([0, 60, 420, 780]);
  });

  it('never goes negative once a tier is open', () => {
    expect(getNeutralTierRemainingSeconds(2000, startTimes)).toEqual([0, 0, 0, 0]);
  });

  it('rounds partial seconds up so the label does not show 0:00 before unlock', () => {
    expect(getNeutralTierRemainingSeconds(299.2, startTimes)[0]).toBe(1);
  });
});

describe('formatNeutralTierCountdown', () => {
  it('formats minutes and zero-padded seconds', () => {
    expect(formatNeutralTierCountdown(0)).toBe('0:00');
    expect(formatNeutralTierCountdown(59)).toBe('0:59');
    expect(formatNeutralTierCountdown(600)).toBe('10:00');
    expect(formatNeutralTierCountdown(605)).toBe('10:05');
  });

  it('clamps negative seconds to 0:00', () => {
    expect(formatNeutralTierCountdown(-12)).toBe('0:00');
  });
});

describe('getNextLockedNeutralTier', () => {
  it('returns the first locked tier', () => {
    expect(getNextLockedNeutralTier([0, 0, 120, 480])).toBe(3);
    expect(getNextLockedNeutralTier([10, 20, 30, 40])).toBe(1);
  });

  it('returns null when every tier is open', () => {
    expect(getNextLockedNeutralTier([0, 0, 0, 0])).toBeNull();
    expect(getNextLockedNeutralTier([])).toBeNull();
  });

  it('flips exactly when the remaining time reaches zero', () => {
    expect(getNextLockedNeutralTier([1, 0, 0, 0])).toBe(1);
    expect(getNextLockedNeutralTier([0, 1, 0, 0])).toBe(2);
    expect(getNextLockedNeutralTier([0, 0, 1, 0])).toBe(3);
    expect(getNextLockedNeutralTier([0, 0, 0, 1])).toBe(4);
    expect(getNextLockedNeutralTier([0, 0, 0, 0])).toBeNull();
  });
});
