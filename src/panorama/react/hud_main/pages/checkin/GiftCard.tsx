import React from 'react';
import type { CheckInGiftDto } from '../../../../../common/dto/check-in-board';
import { giftHintText, pairPrizeName, prizeIcon, prizeName } from './checkin-text';
import { getGiftHint } from './checkin-ui';

interface GiftCardProps {
  /** 展示期外为 null，整张卡收起 */
  gift: CheckInGiftDto | null;
  checkedToday: boolean;
  /** 今天签到就能领时，点卡片等同点今天的格子 */
  onClaim: () => void;
}

// 礼包最多两项奖励，固定两个槽位只切显隐
const REWARD_SLOTS = [0, 1];

const vis = (cond: boolean) => ({ visibility: cond ? 'visible' : 'collapse' }) as const;

/** 左栏的节日礼包卡 */
export function GiftCard({ gift, checkedToday, onClaim }: GiftCardProps) {
  const hint = gift ? giftHintText(getGiftHint(gift, checkedToday)) : { main: '', note: '' };
  const pair = (gift?.rewards.length ?? 0) > 1;

  const claimable = gift?.status === 'claimable' && !checkedToday;

  return (
    <Panel
      onactivate={() => {
        if (claimable) onClaim();
      }}
      className={`checkin-gift checkin-gift-${gift?.status ?? 'upcoming'} ${
        pair ? 'checkin-gift-pair' : ''
      }`}
      style={vis(gift !== null)}
    >
      <Label
        className="checkin-gift-name"
        text={gift ? $.Localize(`#check_in_gift_name_${gift.id}`) : ''}
      />
      <Panel className="checkin-gift-rewards">
        {REWARD_SLOTS.map((i) => {
          const reward = gift?.rewards[i];
          let text = '';
          // Single point rewards show only the amount next to the icon.
          if (reward) {
            text = pair
              ? pairPrizeName(reward)
              : reward.type === 'season'
                ? String(reward.amount)
                : prizeName(reward);
          }
          return (
            <Panel key={i} className="checkin-gift-reward" style={vis(reward !== undefined)}>
              <Image
                className="checkin-gift-icon"
                scaling="stretch-to-fit-preserve-aspect"
                src={reward ? prizeIcon(reward) : ''}
              />
              <Label className="checkin-gift-value" text={text} />
            </Panel>
          );
        })}
      </Panel>
      <Label className="checkin-gift-hint" text={hint.main} />
      <Label className="checkin-gift-note" text={hint.note} style={vis(hint.note !== '')} />
    </Panel>
  );
}
