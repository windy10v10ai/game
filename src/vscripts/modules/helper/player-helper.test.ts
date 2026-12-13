const mockGetStuns = jest.fn();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(globalThis as any).PlayerResource = { GetStuns: mockGetStuns };

import { PlayerHelper } from './player-helper';

describe('PlayerHelper.GetStuns', () => {
  it('does not decrease when the engine value drops', () => {
    const playerId = 0 as PlayerID;
    mockGetStuns.mockReturnValueOnce(10).mockReturnValueOnce(6).mockReturnValueOnce(12);

    expect(PlayerHelper.GetStuns(playerId)).toBe(10);
    expect(PlayerHelper.GetStuns(playerId)).toBe(10);
    expect(PlayerHelper.GetStuns(playerId)).toBe(12);
  });

  it('tracks each player separately', () => {
    mockGetStuns.mockReturnValueOnce(20).mockReturnValueOnce(3);

    expect(PlayerHelper.GetStuns(1 as PlayerID)).toBe(20);
    expect(PlayerHelper.GetStuns(2 as PlayerID)).toBe(3);
  });
});

describe('PlayerHelper.IsPlayerHero', () => {
  const unit = (name: string, real: boolean) =>
    ({ GetUnitName: () => name, IsRealHero: () => real }) as unknown as CDOTA_BaseNPC;

  it('excludes the Lone Druid spirit bear even when it reports as a real hero', () => {
    expect(PlayerHelper.IsPlayerHero(unit('npc_dota_lone_druid_bear3', true))).toBe(false);
  });

  it('accepts normal real heroes only', () => {
    expect(PlayerHelper.IsPlayerHero(unit('npc_dota_hero_lone_druid', true))).toBe(true);
    expect(PlayerHelper.IsPlayerHero(unit('npc_dota_hero_axe', false))).toBe(false);
  });
});
