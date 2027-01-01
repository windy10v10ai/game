import React from 'react';
import { RevealFace } from './checkin-ui';
import { MEMBER_POINT_ICON, SEASON_POINT_ICON, prizeIcon, prizeName } from './checkin-text';

interface RevealOverlayProps {
  /** 淡入淡出期间都要保持挂载，淡出结束后才收起 */
  mounted: boolean;
  shown: boolean;
  /** back 是等结果时的牌背 */
  face: 'back' | RevealFace;
  onActivate: () => void;
}

/** 盖在签到板中央的大牌：等结果时是牌背，结果回来换成奖励牌面 */
export function RevealOverlay({ mounted, shown, face, onActivate }: RevealOverlayProps) {
  const back = face === 'back';
  const reveal = face === 'back' ? null : face;
  const gold = reveal !== null && reveal.kind !== 'season';
  const bigClass = back ? 'checkin-big-back' : gold ? 'checkin-big-gold' : 'checkin-big-season';

  let icon = '';
  let amount = '';
  let unit = '';
  let cap = $.Localize('#check_in_today_reward');
  if (reveal?.kind === 'season') {
    icon = SEASON_POINT_ICON;
    amount = `+${reveal.amount}`;
    unit = $.Localize('#check_in_unit_season');
  } else if (reveal?.kind === 'member') {
    icon = MEMBER_POINT_ICON;
    amount = `+${reveal.amount}`;
    unit = $.Localize('#check_in_unit_member');
    cap = `${cap} · ${$.Localize('#check_in_rare')}`;
  } else if (reveal?.kind === 'prize') {
    icon = prizeIcon(reveal.prize);
    unit = prizeName(reveal.prize);
  }

  return (
    <Panel
      className="checkin-veil"
      style={{ visibility: mounted ? 'visible' : 'collapse', opacity: shown ? '1' : '0' }}
      onactivate={onActivate}
    >
      <Panel className={`checkin-big ${bigClass}`}>
        <Panel className="checkin-big-face" style={{ visibility: back ? 'collapse' : 'visible' }}>
          <Label className="checkin-big-cap" text={cap} />
          <Image className="checkin-big-icon" scaling="stretch-to-fit-preserve-aspect" src={icon} />
          <Label
            className="checkin-big-amount"
            text={amount}
            style={{ visibility: amount ? 'visible' : 'collapse' }}
          />
          <Label className="checkin-big-unit" text={unit} />
        </Panel>
        <Label
          className="checkin-big-wait"
          text={$.Localize('#check_in_checking')}
          style={{ visibility: back ? 'visible' : 'collapse' }}
        />
      </Panel>
    </Panel>
  );
}
