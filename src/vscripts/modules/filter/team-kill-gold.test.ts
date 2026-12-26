import { computeFallbackAssistGold, teamKillGold } from './team-kill-gold';

describe('teamKillGold', () => {
  it.each([
    [5, 8, 16],
    [10, 10, 20],
    [20, 15, 30],
    [30, 20, 40],
    [40, 30, 60],
    [50, 40, 80],
    [60, 40, 80],
  ])('level %i gives %i single player and %i multiplayer', (level, single, multi) => {
    expect(teamKillGold(level, false)).toBe(single);
    expect(teamKillGold(level, true)).toBe(multi);
  });
});

describe('computeFallbackAssistGold', () => {
  it.each([
    [1819, 1273],
    [0, 0],
    [-100, 0],
    [Number.NaN, 0],
  ])('killerGold %p gives %i', (killerGold, expected) => {
    expect(computeFallbackAssistGold(killerGold)).toBe(expected);
  });
});
