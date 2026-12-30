import { getTierFrameStyle } from './item-lottery-frame';

describe('getTierFrameStyle', () => {
  it.each([
    [1, '2px', '1px', 'solid', '#6E7278', undefined],
    [2, '2px', '1px', 'solid', '#1E90FF', '0 0 5px #1E90FF88'],
    [3, '1px', '2px', 'solid', '#B53CC6', '0 0 6px #A029AFAA'],
    [4, '1px', '2px', 'solid', '#FFD700', '0 0 6px #FFD70088'],
    [5, '0px', '3px', 'solid', '#FF4500', '0 0 12px 1px #FF4500'],
    [6, '0px', '3px', 'solid', '#FF4500', '0 0 12px 1px #FF4500'],
    [7, '0px', '3px', 'solid', '#FF4500', '0 0 12px 1px #FF4500'],
  ])(
    'returns the frame and glow for tier %i',
    (level, padding, borderWidth, borderStyle, borderColor, boxShadow) => {
      expect(getTierFrameStyle(level)).toEqual({
        width: '83px',
        height: '62px',
        margin: '-1px 3px',
        padding,
        flowChildren: 'none',
        borderWidth,
        borderStyle,
        borderColor,
        boxShadow,
      });
    },
  );

  it('leaves the attribute tome without a border or glow', () => {
    expect(getTierFrameStyle()).toEqual({
      width: '83px',
      height: '62px',
      margin: '-1px 3px',
      padding: '3px',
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
