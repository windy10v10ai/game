import {
  calculateWispTetherDamageShare,
  shouldFollowWispTetherMoveSpeed,
} from './wisp-awaken-logic';

describe('calculateWispTetherDamageShare', () => {
  it('reconstructs pre-reduction damage before taking the Wisp share', () => {
    expect(calculateWispTetherDamageShare(800, 20, 10)).toBe(100);
  });

  it('returns zero for invalid inputs', () => {
    expect(calculateWispTetherDamageShare(0, 20, 10)).toBe(0);
    expect(calculateWispTetherDamageShare(800, 100, 10)).toBe(0);
    expect(calculateWispTetherDamageShare(800, 20, 0)).toBe(0);
  });
});

describe('shouldFollowWispTetherMoveSpeed', () => {
  it('follows only when the ally exceeds the speed threshold', () => {
    expect(shouldFollowWispTetherMoveSpeed(551, 550, false)).toBe(true);
    expect(shouldFollowWispTetherMoveSpeed(550, 550, false)).toBe(false);
  });

  it('does not follow when the ally already has the follow effect', () => {
    expect(shouldFollowWispTetherMoveSpeed(700, 550, true)).toBe(false);
  });
});
