import { calculateWispTetherDamageShare } from './wisp-awaken-logic';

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
