const ICON_HEIGHT = 56;
// DOTAItemImage is natively 88x64; keeping that ratio avoids letterboxing.
const ICON_WIDTH = (ICON_HEIGHT * 88) / 64;
const BASE_MARGIN_VERTICAL = 2;
const BASE_MARGIN_HORIZONTAL = 6;
const MAX_BORDER_WIDTH = 3;

const BASE_SLOT_WIDTH = ICON_WIDTH + BASE_MARGIN_HORIZONTAL * 2;
const BASE_SLOT_HEIGHT = ICON_HEIGHT + BASE_MARGIN_VERTICAL * 2;
const FRAME_WIDTH = ICON_WIDTH + MAX_BORDER_WIDTH * 2;
const FRAME_HEIGHT = ICON_HEIGHT + MAX_BORDER_WIDTH * 2;
const FRAME_MARGIN_VERTICAL = (BASE_SLOT_HEIGHT - FRAME_HEIGHT) / 2;
const FRAME_MARGIN_HORIZONTAL = (BASE_SLOT_WIDTH - FRAME_WIDTH) / 2;

export interface ItemLotteryFrameStyle {
  width: string;
  height: string;
  margin: string;
  padding: string;
  flowChildren: string;
  borderWidth: string;
  borderStyle: string;
  borderColor: string | undefined;
  boxShadow: string | undefined;
}

interface TierAppearance {
  borderWidth: number;
  borderColor: string | undefined;
  boxShadow: string | undefined;
}

const ATTRIBUTE_TOME_APPEARANCE: TierAppearance = {
  borderWidth: 0,
  borderColor: undefined,
  boxShadow: undefined,
};

const DEFAULT_APPEARANCE: TierAppearance = {
  borderWidth: 1,
  borderColor: '#6E7278',
  boxShadow: undefined,
};

const TOP_TIER_APPEARANCE: TierAppearance = {
  borderWidth: 3,
  borderColor: '#FF4500',
  boxShadow: '0 0 12px 1px #FF4500',
};

const TIER_APPEARANCE: Record<number, TierAppearance> = {
  1: DEFAULT_APPEARANCE,
  2: {
    borderWidth: 1,
    borderColor: '#1E90FF',
    boxShadow: '0 0 5px #1E90FF88',
  },
  3: {
    borderWidth: 2,
    borderColor: '#B53CC6',
    boxShadow: '0 0 6px #A029AFAA',
  },
  4: {
    borderWidth: 2,
    borderColor: '#FFD700',
    boxShadow: '0 0 6px #FFD70088',
  },
  5: TOP_TIER_APPEARANCE,
  6: TOP_TIER_APPEARANCE,
  7: TOP_TIER_APPEARANCE,
};

// Panorama width and height include border and padding, so keep the outer frame
// fixed and absorb the border width with inner padding. This keeps the icon area
// and row footprint identical for every tier and the attribute tome.
export const getTierFrameStyle = (level?: number): ItemLotteryFrameStyle => {
  const appearance =
    level === undefined
      ? ATTRIBUTE_TOME_APPEARANCE
      : (TIER_APPEARANCE[level] ?? DEFAULT_APPEARANCE);
  const padding = MAX_BORDER_WIDTH - appearance.borderWidth;
  return {
    width: `${FRAME_WIDTH}px`,
    height: `${FRAME_HEIGHT}px`,
    margin: `${FRAME_MARGIN_VERTICAL}px ${FRAME_MARGIN_HORIZONTAL}px`,
    padding: `${padding}px`,
    flowChildren: 'none',
    borderWidth: `${appearance.borderWidth}px`,
    borderStyle: appearance.borderWidth === 0 ? 'none' : 'solid',
    borderColor: appearance.borderColor,
    boxShadow: appearance.boxShadow,
  };
};
