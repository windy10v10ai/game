import type { CheckInPrizeDto } from '../../../../../common/dto/check-in-board';
import type { CellTip, GiftHint } from './checkin-ui';

export const SEASON_POINT_ICON = 's2r://panorama/images/custom_game/battlepass/pts_earned_png.vtex';
export const MEMBER_POINT_ICON =
  's2r://panorama/images/custom_game/battlepass/charge_point_png.vtex';
const MEMBER_DAYS_ICON = 'file://{images}/custom_game/member/golden_crown.png';
const RESET_VOUCHER_ICON = 'file://{images}/custom_game/check_in/icon_reset_voucher.png';

export function format(key: string, vars: Record<string, string | number> = {}): string {
  return Object.keys(vars).reduce(
    (text, name) => text.split(`{${name}}`).join(String(vars[name])),
    $.Localize(key),
  );
}

export function prizeIcon(prize: CheckInPrizeDto): string {
  if (prize.type === 'season') return SEASON_POINT_ICON;
  return prize.type === 'memberDays' ? MEMBER_DAYS_ICON : RESET_VOUCHER_ICON;
}

/** short 用于格子下方的贴签，放不下完整说明 */
export function prizeName(prize: CheckInPrizeDto, short = false): string {
  const suffix = short ? '_short' : '';
  if (prize.type === 'season') {
    return format(`#check_in_prize_season${suffix}`, { amount: prize.amount });
  }
  if (prize.type === 'memberDays') {
    return format(`#check_in_prize_member${suffix}`, { days: prize.amount });
  }
  const text = $.Localize(`#check_in_prize_voucher${suffix}`);
  return prize.amount > 1 ? `${text} ×${prize.amount}` : text;
}

/** Two-row gift rewards use short names outside Chinese so long names fit the cards. */
export function pairPrizeName(prize: CheckInPrizeDto): string {
  return prizeName(prize, $.Language() !== 'schinese');
}

export function tipText(tip: CellTip): string {
  switch (tip.kind) {
    case 'season':
      return format('#check_in_tip_season', { n: tip.n, amount: tip.amount });
    case 'member':
      return format('#check_in_tip_member', { n: tip.n, amount: tip.amount });
    case 'prizeDone':
      return format('#check_in_tip_prize_done', { n: tip.n, prize: prizeName(tip.prize) });
    default:
      return format('#check_in_tip_prize_locked', { n: tip.n, prize: prizeName(tip.prize) });
  }
}

export function giftHintText(hint: GiftHint): { main: string; note: string } {
  if (hint.kind === 'claimed') return { main: $.Localize('#check_in_gift_claimed'), note: '' };
  const date = format('#check_in_gift_date', {
    month: $.Localize(`#check_in_month_${hint.month}`),
    day: hint.day,
  });
  if (hint.kind === 'upcoming') {
    return {
      main: format('#check_in_gift_upcoming', { date }),
      note: $.Localize('#check_in_gift_upcoming_note'),
    };
  }
  return {
    main: $.Localize(`#check_in_gift_${hint.kind}`),
    note: format('#check_in_gift_deadline', { date }),
  };
}
