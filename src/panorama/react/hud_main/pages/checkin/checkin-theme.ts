// 周年庆外观的结束时刻，客户端时间到点后按钮自动换成普通版
export const ANNIVERSARY_END_MS = Date.UTC(2027, 0, 1);
// 后端下发的签到月份，周年庆月份的签到页用周年庆版
export const ANNIVERSARY_PERIOD = '2026-12';

export interface CheckInTheme {
  buttonIcon: string;
  buttonTooltipKey: string;
}

export interface CheckInPageTheme {
  titleKey: string;
  subtitleKey: string;
  headerImage: string;
}

export function getButtonTheme(nowMs: number): CheckInTheme {
  return nowMs < ANNIVERSARY_END_MS
    ? {
        buttonIcon: 'file://{images}/custom_game/website/icon_check_in_cake.png',
        buttonTooltipKey: '#check_in_button_tooltip',
      }
    : {
        buttonIcon: 'file://{images}/custom_game/website/icon_check_in.png',
        buttonTooltipKey: '#check_in_daily_button_tooltip',
      };
}

/** 签到板还没加载出来或读取失败时没有 period，按客户端时间选，免得周年庆期间先闪一下普通版 */
export function getPageTheme(period: string | undefined, nowMs: number): CheckInPageTheme {
  const anniversary =
    period === undefined ? nowMs < ANNIVERSARY_END_MS : period === ANNIVERSARY_PERIOD;
  return anniversary
    ? {
        titleKey: '#check_in_title',
        subtitleKey: '#check_in_subtitle',
        headerImage: 'file://{images}/custom_game/check_in/check_in_header.png',
      }
    : {
        titleKey: '#check_in_daily_title',
        subtitleKey: '#check_in_daily_subtitle',
        headerImage: 'file://{images}/custom_game/check_in/check_in_header_daily.png',
      };
}
