/* eslint-disable @typescript-eslint/no-explicit-any */
declare let global: any;

jest.mock('../../ai/action/action-move', () => ({
  ActionMove: { posRadiantBase: { x: 0, y: 0, z: 0 }, posDireBase: { x: 0, y: 0, z: 0 } },
}));
jest.mock('../../api/game', () => ({
  Game: { OnPlayerDataLoaded: jest.fn() },
}));
jest.mock('../../api/player', () => ({
  Player: { GetPlayerCount: jest.fn(() => 0) },
}));
jest.mock('../../modifiers/debug/modifier_debug_manual_control', () => ({
  modifier_debug_manual_control: { name: 'modifier_debug_manual_control' },
}));
jest.mock('../../modifiers/global/intelect_magic_resist', () => ({
  modifier_intelect_magic_resist: { name: 'modifier_intelect_magic_resist' },
}));
jest.mock('../helper/bot-ability', () => ({
  BotAbility: { AddBotAbility: jest.fn() },
}));
jest.mock('../helper/hero-player-data', () => ({
  HeroPlayerData: { ApplyToExistingHeroes: jest.fn(), ApplyToHero: jest.fn() },
}));
jest.mock('../helper/modifier-helper', () => ({
  ModifierHelper: { applyGlobalModifier: jest.fn() },
}));
jest.mock('../helper/player-helper', () => ({
  PlayerHelper: {
    IsSpiritBear: jest.fn(() => false),
    IsHumanPlayer: jest.fn(() => false),
    IsBotPlayer: jest.fn(() => false),
  },
}));

import { EventNpcSpawned } from './event-npc-spawned';

const ROSHAN_ABILITIES = [
  'tidehunter_kraken_shell',
  'jack_surgery',
  'ursa_fury_swipes',
  'roshan_buff',
  'generic_gold_bag_fountain',
];

global.GameState = { PRE_GAME: 8 };
global.GameRules = { State_Get: () => 10 };
global.ListenToGameEvent = jest.fn();
global.RandomInt = jest.fn((min: number) => min);
global.Timers = { CreateTimer: jest.fn() };

interface FakeAbility {
  levels: number[];
}

interface FakeRoshan {
  creep: {
    GetName: () => string;
    IsRealHero: () => boolean;
    IsCreep: () => boolean;
    IsCourier: () => boolean;
    IsNull: () => boolean;
    IsAlive: () => boolean;
    Kill: jest.Mock;
    FindAbilityByName: (name: string) => { SetLevel: (level: number) => void } | undefined;
  };
  abilities: Map<string, FakeAbility>;
}

describe('EventNpcSpawned roshan leveling', () => {
  let event: EventNpcSpawned;
  let nextIndex: number;
  const entities = new Map<number, FakeRoshan['creep']>();

  function spawnRoshan(): FakeRoshan {
    const abilities = new Map<string, FakeAbility>();
    for (const name of ROSHAN_ABILITIES) {
      abilities.set(name, { levels: [] });
    }
    const creep = {
      GetName: () => 'npc_dota_roshan',
      IsRealHero: () => false,
      IsCreep: () => true,
      IsCourier: () => false,
      IsNull: () => false,
      IsAlive: () => true,
      Kill: jest.fn(),
      FindAbilityByName: (name: string) => {
        const ability = abilities.get(name);
        return ability ? { SetLevel: (level: number) => ability.levels.push(level) } : undefined;
      },
    };
    const index = nextIndex++;
    entities.set(index, creep);
    event.OnNpcSpawned({ entindex: index } as any);
    return { creep, abilities };
  }

  beforeEach(() => {
    entities.clear();
    nextIndex = 1;
    (global.Timers.CreateTimer as jest.Mock).mockReset();
    global.EntIndexToHScript = (index: number) => entities.get(index);
    event = new EventNpcSpawned();
  });

  it('kills the first roshan immediately without scheduling level ups', () => {
    const first = spawnRoshan();

    expect(first.creep.Kill).toHaveBeenCalledTimes(1);
    expect(global.Timers.CreateTimer).not.toHaveBeenCalled();
    for (const ability of first.abilities.values()) {
      expect(ability.levels).toEqual([]);
    }
  });

  it('sets roshan levels to 2/3/4/5/5 only 0.1s after spawn', () => {
    spawnRoshan();
    const expectedLevels = [2, 3, 4, 5, 5];

    expectedLevels.forEach((expected, index) => {
      const roshan = spawnRoshan();
      for (const ability of roshan.abilities.values()) {
        expect(ability.levels).toEqual([]);
      }

      const timers = (global.Timers.CreateTimer as jest.Mock).mock.calls;
      expect(timers).toHaveLength(index + 1);
      const [delay, callback] = timers[timers.length - 1];
      expect(delay).toBe(0.1);
      callback();

      for (const ability of roshan.abilities.values()) {
        expect(ability.levels).toEqual([expected]);
      }
    });
  });

  it('skips hero spawn setup and base teleport for neutral target dummy', () => {
    const dummy = {
      GetName: () => 'npc_dota_hero_target_dummy',
      GetUnitName: () => 'npc_dota_hero_target_dummy',
      GetTeam: () => 4,
      IsRealHero: () => true,
      IsCreep: () => false,
      IsCourier: () => false,
      IsNull: () => false,
      IsAlive: () => true,
      SetAbsOrigin: jest.fn(),
      AddNewModifier: jest.fn(),
    };
    const index = nextIndex++;
    entities.set(index, dummy as any);

    event.OnNpcSpawned({ entindex: index, is_respawn: 0 } as any);

    expect(dummy.SetAbsOrigin).not.toHaveBeenCalled();
    expect(dummy.AddNewModifier).not.toHaveBeenCalled();
    expect(global.Timers.CreateTimer).not.toHaveBeenCalled();
  });
});
