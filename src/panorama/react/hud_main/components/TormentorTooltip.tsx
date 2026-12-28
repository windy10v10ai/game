import React from 'react';

export interface TormentorTooltipData {
  alive: boolean;
  time: string;
  side: 'radiant' | 'dire';
  /** 提示框指向的原版倒计时控件 */
  anchor: Panel;
  /** anchor 内靠左摆放的子控件，用来判断是否被镜像 */
  inner: Panel;
}

// 与 .tormentor-tooltip-anchor 的尺寸一致
const ANCHOR_WIDTH = 400;
const ANCHOR_HEIGHT = 200;

// 小地图放右边时提示框改到图标左侧
function getPlacement(anchor: Panel, inner: Panel) {
  const scale = anchor.actualuiscale_x;
  const { x, y } = anchor.GetPositionWithinWindow();
  // 小地图放右边时原版把这一列水平镜像，取到的坐标是控件右边缘
  const mirrored = inner.GetPositionWithinWindow().x < x;
  const leftEdge = mirrored ? x - anchor.actuallayoutwidth : x;
  const onLeft = leftEdge + anchor.actuallayoutwidth / 2 > Game.GetScreenWidth() / 2;
  const left = onLeft
    ? leftEdge / scale - ANCHOR_WIDTH
    : (leftEdge + anchor.actuallayoutwidth) / scale;
  const top = (y + anchor.actuallayoutheight / 2) / scale - ANCHOR_HEIGHT / 2;
  return { onLeft, position: `${left}px ${top}px 0px` };
}

/** 仿原版的痛苦魔方倒计时悬停框：左侧魔方图片，右侧倒计时文字。 */
export function TormentorTooltip({ data }: { data: TormentorTooltipData | null }) {
  const placement =
    data && data.anchor.IsValid() && data.inner.IsValid()
      ? getPlacement(data.anchor, data.inner)
      : null;
  const onLeft = placement?.onLeft ?? false;
  const side = data?.side ?? 'radiant';
  const textKey = data?.alive ? '#tormentor_timer_alive' : '#tormentor_timer_waiting';

  return (
    <Panel
      className="tormentor-tooltip-anchor"
      hittest={false}
      hittestchildren={false}
      style={{
        visibility: placement ? 'visible' : 'collapse',
        position: placement?.position ?? '0px 0px 0px',
      }}
    >
      <Panel className={`tormentor-tooltip ${onLeft ? 'tormentor-tooltip--left' : ''}`}>
        <Panel
          className="tormentor-tooltip-arrow tormentor-tooltip-arrow--left"
          style={{ visibility: onLeft ? 'collapse' : 'visible' }}
        />
        <Panel className="tormentor-tooltip-contents">
          <Image
            className="tormentor-tooltip-image"
            src={`s2r://panorama/images/heroes/npc_dota_tormentor_${side}_png.vtex`}
            scaling="stretch-to-cover-preserve-aspect"
          />
          {/* localizedText 只在创建时生效，状态切换时换 key 重建 */}
          <Label
            key={textKey}
            className="tormentor-tooltip-label"
            localizedText={textKey}
            dialogVariables={{ time: data?.time ?? '' }}
          />
        </Panel>
        <Panel
          className="tormentor-tooltip-arrow tormentor-tooltip-arrow--right"
          style={{ visibility: onLeft ? 'visible' : 'collapse' }}
        />
      </Panel>
    </Panel>
  );
}
