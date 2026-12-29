import { advanceLevels, canUpgrade } from './debug-panel-levels';

describe('advanceLevels', () => {
  it.each([30, 50])('stops at the configured cap %i instead of a fixed level', (cap) => {
    let level = 1;
    advanceLevels(
      () => level,
      cap,
      () => {
        level++;
      },
    );
    expect(level).toBe(cap);
  });

  it('leaves a level above the cap unchanged', () => {
    let level = 31;
    advanceLevels(
      () => level,
      30,
      () => {
        level++;
      },
    );
    expect(level).toBe(31);
  });

  it('stops on the first rejected upgrade rather than retrying indefinitely', () => {
    let level = 1;
    const remainingPoints = 2;
    let attempted = 0;
    advanceLevels(
      () => level,
      4,
      () => {
        if (++attempted <= remainingPoints) level++;
      },
    );
    expect({ level, attempted }).toEqual({ level: 3, attempted: 3 });
  });
});

describe('canUpgrade', () => {
  it.each([
    [true, true],
    [false, false],
    [0, true],
    [1, false],
    [2, false],
    [3, false],
    [4, false],
  ])('interprets the engine result %p as %p', (result, expected) => {
    expect(canUpgrade(result, 0)).toBe(expected);
  });
});
