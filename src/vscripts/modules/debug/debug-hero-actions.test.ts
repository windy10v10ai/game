import { parsePositiveNumber } from './debug-hero-actions';

describe('parsePositiveNumber', () => {
  it('returns the default value when input is empty or whitespace', () => {
    expect(parsePositiveNumber(undefined, 5)).toBe(5);
    expect(parsePositiveNumber('', 5)).toBe(5);
    expect(parsePositiveNumber('   ', 500)).toBe(500);
  });

  it('parses valid positive integers and decimals', () => {
    expect(parsePositiveNumber('3', 5)).toBe(3);
    expect(parsePositiveNumber(' 2.5 ', 5)).toBe(2.5);
  });

  it.each(['0', '-1', '-0.5', 'abc', 'NaN', 'Infinity'])(
    'rejects invalid or non-positive input (%s)',
    (raw) => {
      expect(parsePositiveNumber(raw, 5)).toBeUndefined();
    },
  );
});
