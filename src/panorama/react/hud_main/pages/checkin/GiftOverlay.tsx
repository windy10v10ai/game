import React from 'react';
import type { CheckInGiftDto } from '../../../../../common/dto/check-in-board';
import { pairPrizeName, prizeIcon, prizeName } from './checkin-text';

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
  const single = pair ? undefined : gift?.rewards[0];
  const season = single && single.type === 'season' ? single : null;

  return (
    <Panel
      className="checkin-veil"
      style={{ ...vis(gift !== null), opacity: shown ? '1' : '0' }}
      onactivate={onActivate}
    >
      <Panel className="checkin-big checkin-big-gold">
        <Panel className="checkin-big-face">
          <Label
            className="checkin-big-title"
            text={gift ? $.Localize(`#check_in_gift_title_${gift.id}`) : ''}
          />
          <Image
            className="checkin-big-icon"
            scaling="stretch-to-fit-preserve-aspect"
            src={single ? prizeIcon(single) : ''}
            style={vis(!pair && single !== undefined)}
          />
          <Label
            className="checkin-big-amount"
            text={season ? `+${season.amount}` : ''}
            style={vis(season !== null)}
          />
          <Label
            className="checkin-big-unit"
            text={single ? (season ? $.Localize('#check_in_unit_season') : prizeName(single)) : ''}
            style={vis(!pair)}
          />
          <Panel className="checkin-big-rewards" style={vis(pair)}>
            {REWARD_SLOTS.map((i) => {
              const reward = gift?.rewards[i];
              return (
                <Panel key={i} className="checkin-big-reward" style={vis(reward !== undefined)}>
                  <Image
                    className="checkin-big-reward-icon"
                    scaling="stretch-to-fit-preserve-aspect"
                    src={reward ? prizeIcon(reward) : ''}
                  />
                  <Label
                    className="checkin-big-reward-text"
                    text={reward ? pairPrizeName(reward) : ''}
                  />
                </Panel>
              );
            })}
          </Panel>
        </Panel>
      </Panel>
    </Panel>
  );
}
