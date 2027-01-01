import React from 'react';
import type { CheckInGiftDto } from '../../../../../common/dto/check-in-board';
import { format, prizeIcon, prizeName } from './checkin-text';

interface GiftOverlayProps {
  /** 淡出结束前保持非 null */
  gift: CheckInGiftDto | null;
  shown: boolean;
  onActivate: () => void;
}

const REWARD_SLOTS = [0, 1];

const vis = (cond: boolean) => ({ visibility: cond ? 'visible' : 'collapse' }) as const;

/** 签到领到节日礼包时盖在签到板中央的金色大牌 */
export function GiftOverlay({ gift, shown, onActivate }: GiftOverlayProps) {
  const pair = (gift?.rewards.length ?? 0) > 1;

  return (
    <Panel
      className="checkin-veil"
      style={{ ...vis(gift !== null), opacity: shown ? '1' : '0' }}
      onactivate={onActivate}
    >
      <Panel className={`checkin-big checkin-big-gold ${pair ? 'checkin-big-pair' : ''}`}>
        <Panel className="checkin-big-face">
          <Label
            className="checkin-big-title"
            text={gift ? $.Localize(`#check_in_gift_title_${gift.id}`) : ''}
          />
          {REWARD_SLOTS.map((i) => {
            const reward = gift?.rewards[i];
            const season = reward?.type === 'season';
            return (
              <Panel key={i} className="checkin-big-reward" style={vis(reward !== undefined)}>
                <Image
                  className="checkin-big-reward-icon"
                  scaling="stretch-to-fit-preserve-aspect"
                  src={reward ? prizeIcon(reward) : ''}
                />
                <Label
                  className="checkin-big-reward-amount"
                  text={season ? String(reward.amount) : ''}
                  style={vis(season)}
                />
                <Label
                  className="checkin-big-unit"
                  text={
                    !reward ? '' : season ? $.Localize('#check_in_unit_season') : prizeName(reward)
                  }
                />
              </Panel>
            );
          })}
          <Label
            className="checkin-big-foot"
            text={
              gift
                ? format('#check_in_gift_arrived', {
                    name: $.Localize(`#check_in_gift_name_${gift.id}`),
                  })
                : ''
            }
          />
        </Panel>
      </Panel>
    </Panel>
  );
}
