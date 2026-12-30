import * as perfConfig from '../../modules/debug/perf-config';
import { GetRoleCaps, HeroRole } from './balanced-pick';
import { BotPick } from './bot-pick';

jest.mock('../../modules/debug/perf-config', () => ({
  IS_DEBUG_RUN: true,
  PERF_CONFIG: undefined,
}));

it.each([
  { config: undefined, expected: 'third' },
  { config: {}, expected: 'first' },
])('picks $expected in Tools with perf config $config', ({ config, expected }) => {
  Object.assign(perfConfig, { PERF_CONFIG: config });
  const originalRandomInt = globalThis.RandomInt;
  globalThis.RandomInt = (_, max) => max;
  const candidates = [
    { name: 'first', roles: [HeroRole.Control] },
    { name: 'second', roles: [HeroRole.Tank] },
    { name: 'third', roles: [HeroRole.Support] },
  ];
  const teamRoles = [[HeroRole.Control], [HeroRole.Control]];
  try {
    const picked = BotPick['TakeHero'](candidates, teamRoles, GetRoleCaps(5, true));
    expect(picked.name).toBe(expected);
    expect(candidates.map((hero) => hero.name)).not.toContain(expected);
  } finally {
    globalThis.RandomInt = originalRandomInt;
  }
});
