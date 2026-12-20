import { getButtonTheme, getPageTheme } from './checkin-theme';

describe('getButtonTheme', () => {
  it('uses the anniversary look until 2027-01-01 00:00 UTC', () => {
    const theme = getButtonTheme(Date.UTC(2026, 11, 31, 23, 59, 59));
    expect(theme.buttonIcon).toContain('icon_check_in_cake.png');
    expect(theme.buttonTooltipKey).toBe('#check_in_button_tooltip');
  });

  it('switches to the daily look at 2027-01-01 00:00 UTC', () => {
    const theme = getButtonTheme(Date.UTC(2027, 0, 1, 0, 0, 0));
    expect(theme.buttonIcon).toContain('icon_check_in.png');
    expect(theme.buttonTooltipKey).toBe('#check_in_daily_button_tooltip');
  });
});

describe('getPageTheme', () => {
  const december = Date.UTC(2026, 11, 20);
  const january = Date.UTC(2027, 0, 5);

  it.each([
    ['2026-12', january],
    [undefined, december],
  ])('uses the anniversary look for period %s', (period, nowMs) => {
    const theme = getPageTheme(period, nowMs);
    expect(theme.titleKey).toBe('#check_in_title');
    expect(theme.subtitleKey).toBe('#check_in_subtitle');
    expect(theme.headerImage).toContain('check_in_header.png');
  });

  it.each([
    ['2027-01', december],
    [undefined, january],
  ])('uses the daily look for period %s', (period, nowMs) => {
    const theme = getPageTheme(period, nowMs);
    expect(theme.titleKey).toBe('#check_in_daily_title');
    expect(theme.subtitleKey).toBe('#check_in_daily_subtitle');
    expect(theme.headerImage).toContain('check_in_header_daily.png');
  });
});
