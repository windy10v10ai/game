import React from 'react';
import { CellView, getCellTip } from './checkin-ui';
import {
  MEMBER_POINT_ICON,
  SEASON_POINT_ICON,
  prizeIcon,
  prizeName,
  tipText,
} from './checkin-text';

interface CheckInCellProps {
  cell: CellView;
  /** 揭晓期间正在翻开的格子先藏起来，大牌收起后才露出 */
  concealed: boolean;
  onToday: () => void;
}

const vis = (cond: boolean) => ({ visibility: cond ? 'visible' : 'collapse' }) as const;

/** 签到板上的一格。六种状态共用同一棵 panel 树，只切显隐 */
export function CheckInCell({ cell, concealed, onToday }: CheckInCellProps) {
  const { kind, prize } = cell;
  const isToday = kind === 'today' || kind === 'todayPrize';
  const isPrize = kind === 'prizeDone' || kind === 'prizeLocked' || kind === 'todayPrize';
  const tip = getCellTip(cell);

  let icon = '';
  if (kind === 'season') icon = SEASON_POINT_ICON;
  else if (kind === 'member') icon = MEMBER_POINT_ICON;
  else if (isPrize && prize) icon = prizeIcon(prize);

  return (
    <Panel
      className={`checkin-cell checkin-cell-${kind}`}
      style={{ opacity: concealed ? '0' : '1' }}
      onactivate={isToday ? onToday : () => {}}
      onmouseover={(panel) => {
        if (tip) $.DispatchEvent('DOTAShowTextTooltip', panel, tipText(tip));
      }}
      onmouseout={() => $.DispatchEvent('DOTAHideTextTooltip')}
    >
      <Label className="checkin-cell-num" text={String(cell.n)} style={vis(kind === 'empty')} />
      <Panel className="checkin-cell-main" style={vis(kind !== 'empty' && kind !== 'today')}>
        <Image className="checkin-cell-icon" scaling="stretch-to-fit-preserve-aspect" src={icon} />
        <Label
          className="checkin-cell-amount"
          text={String(cell.amount ?? '')}
          style={vis(kind === 'season' || kind === 'member')}
        />
      </Panel>
      <Label className="checkin-cell-check" text="✓" style={vis(kind === 'prizeDone')} />
      <Label
        className="checkin-cell-today-label"
        text={$.Localize('#check_in_today')}
        style={vis(isToday)}
      />
      <Label
        className="checkin-cell-ribbon"
        text={prize ? prizeName(prize, true) : ''}
        style={vis(isPrize)}
      />
    </Panel>
  );
}
