import { getTierFrameStyle } from './item-lottery-frame';

describe('getTierFrameStyle', () => {
  it.each([
    [1, '81px', '60px', '0px 4px', '2px', '#6E7278', undefined],
    [2, '81px', '60px', '0px 4px', '2px', '#1E90FF', '0 0 5px #1E90FF0C'],
    [3, '81px', '60px', '0px 4px', '2px', '#B53CC6', '0 0 6px #A029AF12'],
    [4, '81px', '60px', '0px 4px', '2px', '#FFD700', '0 0 6px #FFD7000A'],
    [5, '83px', '62px', '-1px 3px', '3px', '#FF4500', '0 0 6px #FF45000A'],
    [6, '83px', '62px', '-1px 3px', '3px', '#FF4500', '0 0 6px #FF45000A'],
    [7, '83px', '62px', '-1px 3px', '3px', '#FF4500', '0 0 6px #FF45000A'],
  ])(
    'returns the frame and glow for tier %i',
    (level, width, height, margin, borderWidth, borderColor, boxShadow) => {
      expect(getTierFrameStyle(level)).toEqual({
        width,
        height,
        margin,
        flowChildren: 'none',
        borderWidth,
        borderStyle: 'solid',
        borderColor,
        boxShadow,
      });
    },
  );

  it('leaves the attribute tome without a border or glow', () => {
    expect(getTierFrameStyle()).toEqual({
      width: '77px',
      height: '56px',
      margin: '2px 6px',
      flowChildren: 'none',
      borderWidth: '0px',
      borderStyle: 'none',
      borderColor: undefined,
      boxShadow: undefined,
    });
  });

  it('falls back to tier 1 for unknown levels', () => {
    expect(getTierFrameStyle(99)).toEqual(getTierFrameStyle(1));
  });
});
