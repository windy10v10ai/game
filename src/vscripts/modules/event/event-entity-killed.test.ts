/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

const mockPlayerIds: number[] = [];
const heroes = new Map<number, any>();

jest.mock('../../api/player', () => ({
  Player: { IsMemberStatic: jest.fn(() => false) },
}));
jest.mock('../helper/player-helper', () => ({
  PlayerHelper: {
    ForEachPlayer: jest.fn((callback: (playerId: number) => void) => {
      for (const playerId of mockPlayerIds) callback(playerId);
    }),
    IsPlayerHero: jest.fn(() => false),
    IsGoodTeamPlayer: jest.fn(() => false),
  },
}));
jest.mock('./game-end/game-end', () => ({
  GameEnd: { OnFortKilled: jest.fn() },
}));
jest.mock('../lottery/item/item-lottery-helper', () => ({
  ItemLotteryPool: { ULTRA: 'ultra', PREMIUM: 'premium' },
}));
jest.mock('../filter/team-kill-gold', () => ({
  teamKillGold: jest.fn(() => 0),
}));

import { EventEntityKilled } from './event-entity-killed';

function createHero(remaining: number, alive = false) {
  const state = { remaining };
  const hero = {
    IsAlive: () => alive,
    GetTimeUntilRespawn: () => state.remaining,
    SetTimeUntilRespawn: jest.fn((seconds: number) => {
      state.remaining = seconds;
    }),
    GetUnitName: () => 'npc_dota_hero_axe',
    GetLevel: () => 30,
    GetPlayerOwnerID: () => 0,
  };
  return { hero, state };
}

describe('EventEntityKilled respawn time check', () => {
  let timerCallback: (() => unknown) | undefined;

  beforeEach(() => {
    mockPlayerIds.length = 0;
    heroes.clear();
    timerCallback = undefined;
    global.ListenToGameEvent = jest.fn();
    global.print = jest.fn();
    global.GameRules = { Option: { respawnTimePercentage: 100 } };
    global.PlayerResource = {
      GetSelectedHeroEntity: jest.fn((playerId: number) => heroes.get(playerId)),
      GetSteamAccountID: jest.fn(() => 0),
    };
    global.Timers = {
      CreateTimer: jest.fn((_delay: number, callback: () => unknown) => {
        timerCallback = callback;
      }),
    };
    global.pcall = (fn: () => unknown) => {
      try {
        return [true, fn()];
      } catch (error) {
        return [false, error];
      }
    };
    new EventEntityKilled();
  });

  it('skips a living hero', () => {
    const { hero } = createHero(100000000, true);
    heroes.set(0, hero);
    mockPlayerIds.push(0);

    const result = timerCallback?.();

    expect(hero.SetTimeUntilRespawn).not.toHaveBeenCalled();
    expect(result).toBe(1);
  });

  it('skips a dead hero whose remaining time is 100 seconds', () => {
    const { hero, state } = createHero(100);
    heroes.set(0, hero);
    mockPlayerIds.push(0);

    const result = timerCallback?.();

    expect(hero.SetTimeUntilRespawn).not.toHaveBeenCalled();
    expect(state.remaining).toBe(100);
    expect(result).toBe(1);
  });

  it('resets a remaining time of hundreds of millions of seconds to at most 100', () => {
    const { hero, state } = createHero(100000000);
    heroes.set(0, hero);
    mockPlayerIds.push(0);

    const result = timerCallback?.();

    expect(hero.SetTimeUntilRespawn).toHaveBeenCalled();
    expect(state.remaining).toBeLessThanOrEqual(100);
    expect(state.remaining).toBeGreaterThan(0);
    expect(result).toBe(1);
  });

  it('keeps processing other heroes and returns 1 when one hero throws', () => {
    const { hero: brokenHero } = createHero(100000000);
    brokenHero.GetTimeUntilRespawn = () => {
      throw new Error('boom');
    };
    const { hero: healthyHero, state } = createHero(100000000);
    heroes.set(0, brokenHero);
    heroes.set(1, healthyHero);
    mockPlayerIds.push(0, 1);

    const result = timerCallback?.();

    expect(result).toBe(1);
    expect(healthyHero.SetTimeUntilRespawn).toHaveBeenCalled();
    expect(state.remaining).toBeLessThanOrEqual(100);
    expect(global.print).toHaveBeenCalledWith(expect.stringContaining('boom'));
  });
});
