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
  it('uses the anniversary look for 2026-12', () => {
    const theme = getPageTheme('2026-12');
    expect(theme.titleKey).toBe('#check_in_title');
    expect(theme.subtitleKey).toBe('#check_in_subtitle');
    expect(theme.headerImage).toContain('check_in_header.png');
  });

  it.each(['2027-01', undefined])('uses the daily look for %s', (period) => {
    const theme = getPageTheme(period);
    expect(theme.titleKey).toBe('#check_in_daily_title');
    expect(theme.subtitleKey).toBe('#check_in_daily_subtitle');
    expect(theme.headerImage).toContain('check_in_header_daily.png');
  });
});
