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
  const april = Date.UTC(2027, 3, 5);

  it.each([
    ['2026-12', april],
    [undefined, december],
  ])('uses the anniversary look for period %s', (period, nowMs) => {
    const theme = getPageTheme(period, nowMs);
    expect(theme.titleKey).toBe('#check_in_title');
    expect(theme.subtitleKey).toBe('#check_in_subtitle');
    expect(theme.headerImage).toContain('/check_in_header.png');
  });

  it.each([
    ['2027-04', december],
    [undefined, april],
  ])('uses the daily look for period %s', (period, nowMs) => {
    const theme = getPageTheme(period, nowMs);
    expect(theme.titleKey).toBe('#check_in_daily_title');
    expect(theme.subtitleKey).toBe('#check_in_daily_subtitle');
    expect(theme.headerImage).toContain('/check_in_header_daily.png');
  });

  it.each([
    ['2027-01', '/check_in_header_winter.png'],
    ['2027-02', '/check_in_header_spring_festival.png'],
    ['2027-03', '/check_in_header_spring.png'],
    ['2027-04', '/check_in_header_daily.png'],
    ['2027-05', '/check_in_header_daily.png'],
    ['2027-06', '/check_in_header_daily.png'],
    ['2027-07', '/check_in_header_summer.png'],
    ['2027-08', '/check_in_header_summer.png'],
    ['2027-09', '/check_in_header_autumn.png'],
    ['2027-10', '/check_in_header_autumn.png'],
    ['2027-11', '/check_in_header_daily.png'],
    ['2027-12', '/check_in_header.png'],
  ])('uses the monthly header for period %s', (period, headerImage) => {
    const theme = getPageTheme(period, april);
    expect(theme.titleKey).toBe('#check_in_daily_title');
    expect(theme.headerImage).toContain(headerImage);
  });

  it.each([
    [Date.UTC(2027, 0, 5), '/check_in_header_winter.png'],
    [Date.UTC(2027, 1, 5), '/check_in_header_spring_festival.png'],
    [Date.UTC(2027, 2, 5), '/check_in_header_spring.png'],
    [Date.UTC(2027, 3, 5), '/check_in_header_daily.png'],
    [Date.UTC(2027, 4, 5), '/check_in_header_daily.png'],
    [Date.UTC(2027, 5, 5), '/check_in_header_daily.png'],
    [Date.UTC(2027, 6, 5), '/check_in_header_summer.png'],
    [Date.UTC(2027, 7, 5), '/check_in_header_summer.png'],
    [Date.UTC(2027, 8, 5), '/check_in_header_autumn.png'],
    [Date.UTC(2027, 9, 5), '/check_in_header_autumn.png'],
    [Date.UTC(2027, 10, 5), '/check_in_header_daily.png'],
    [Date.UTC(2027, 11, 5), '/check_in_header.png'],
  ])('falls back to client time %i without a period', (nowMs, headerImage) => {
    const theme = getPageTheme(undefined, nowMs);
    expect(theme.headerImage).toContain(headerImage);
  });
});
