const ICON_HEIGHT = 56;
// DOTAItemImage is natively 88x64; keeping that ratio avoids letterboxing.
const ICON_WIDTH = (ICON_HEIGHT * 88) / 64;
const BASE_MARGIN_VERTICAL = 2;
const BASE_MARGIN_HORIZONTAL = 6;

export interface ItemLotteryFrameStyle {
  width: string;
  height: string;
  margin: string;
  flowChildren: string;
  borderWidth: string;
  borderStyle: string;
  borderColor?: string;
  boxShadow?: string;
}

interface TierAppearance {
  borderWidth: number;
  borderColor?: string;
  boxShadow?: string;
}

const ATTRIBUTE_TOME_APPEARANCE: TierAppearance = {
  borderWidth: 0,
};

const DEFAULT_APPEARANCE: TierAppearance = {
  borderWidth: 2,
  borderColor: '#6E7278',
};

// Panorama renders box shadows far denser than CSS, so the glow alpha has to stay very low.
const TOP_TIER_APPEARANCE: TierAppearance = {
  borderWidth: 3,
  borderColor: '#FF4500',
  boxShadow: '0 0 6px #FF45000A',
};

const TIER_APPEARANCE: Record<number, TierAppearance> = {
  1: DEFAULT_APPEARANCE,
  2: {
    borderWidth: 2,
    borderColor: '#1E90FF',
    boxShadow: '0 0 5px #1E90FF0C',
  },
  3: {
    borderWidth: 2,
    borderColor: '#B53CC6',
    boxShadow: '0 0 6px #A029AF12',
  },
  4: {
    borderWidth: 2,
    borderColor: '#FFD700',
    boxShadow: '0 0 6px #FFD7000A',
  },
  5: TOP_TIER_APPEARANCE,
  6: TOP_TIER_APPEARANCE,
  7: TOP_TIER_APPEARANCE,
};

// Panorama width and height include the border, so the frame grows around the icon and
// the margin shrinks by the same amount. This keeps the icon area and row footprint
// identical for every tier and the attribute tome.
export const getTierFrameStyle = (level?: number): ItemLotteryFrameStyle => {
  const appearance =
    level === undefined
      ? ATTRIBUTE_TOME_APPEARANCE
      : (TIER_APPEARANCE[level] ?? DEFAULT_APPEARANCE);
  const { borderWidth, ...colors } = appearance;
  return {
    width: `${ICON_WIDTH + borderWidth * 2}px`,
    height: `${ICON_HEIGHT + borderWidth * 2}px`,
    margin: `${BASE_MARGIN_VERTICAL - borderWidth}px ${BASE_MARGIN_HORIZONTAL - borderWidth}px`,
    flowChildren: 'none',
    borderWidth: `${borderWidth}px`,
    borderStyle: borderWidth === 0 ? 'none' : 'solid',
    // Unset keys must stay absent: the renderer only clears a style whose key is missing, so an
    // explicit undefined could leave the previous round's glow on a reused panel.
    ...colors,
  };
};
