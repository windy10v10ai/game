import { type PlayerProperty } from '../../api/player';
import { PropertyController } from './property_controller';

jest.mock(
  '../../modifiers/property/property_declare',
  () => new Proxy({}, { get: (_, name) => ({ name }) }),
);
jest.mock('../../utils/tstl-utils', () => ({ reloadable: (target: unknown) => target }));
jest.mock('../helper/player-helper', () => ({ PlayerHelper: {} }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare let global: any;
global.print = () => {};
global.GameRules = { Option: { enablePlayerAttribute: true } };

const ONE_SHOT_LUA = ['property_ignore_movespeed_limit', 'property_slow_immune'];
const ONE_SHOT_ALL = [...ONE_SHOT_LUA, 'property_cannot_miss', 'property_flying'];

const createHero = () =>
  ({
    GetLevel: () => 1,
    IsAlive: () => true,
    AddNewModifier: jest.fn(),
    RemoveModifierByName: jest.fn(),
  }) as unknown as CDOTA_BaseNPC_Hero & { AddNewModifier: jest.Mock };

const property = (name: string, level: number) => ({ name, level }) as PlayerProperty;

describe('PropertyController one-shot properties', () => {
  beforeAll(() => {
    new PropertyController();
  });

  it.each(ONE_SHOT_ALL)('%s is active only at level 8', (name) => {
    const hero = createHero();
    expect(PropertyController.GetActiveHeroProperties(hero, [property(name, 7)])).toEqual([]);
    expect(PropertyController.GetActiveHeroProperties(hero, [property(name, 8)])).toEqual([
      { name, activeLevel: 8 },
    ]);
  });

  it.each(ONE_SHOT_LUA)('%s adds its modifier only at level 8', (name) => {
    const hero = createHero();
    PropertyController.LevelupHeroProperty(hero, property(name, 7));
    expect(hero.AddNewModifier).not.toHaveBeenCalled();
    PropertyController.LevelupHeroProperty(hero, property(name, 8));
    expect(hero.AddNewModifier).toHaveBeenCalledTimes(1);
  });
});
