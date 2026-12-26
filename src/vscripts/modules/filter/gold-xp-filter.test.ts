import { GoldXPFilter } from './gold-xp-filter';
import { PlayerHelper } from '../helper/player-helper';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare let global: any;
global.GameRules = {
  GetGameModeEntity: jest.fn().mockReturnValue({
    SetModifyGoldFilter: jest.fn(),
    SetModifyExperienceFilter: jest.fn(),
  }),
};
describe('GoldFilter', () => {
  let goldFilter: GoldXPFilter;

  beforeEach(() => {
    goldFilter = new GoldXPFilter();
  });

  describe('filterHeroKillGoldByMultiplier', () => {
    it('should return the same multiplier if it is less than or equal to 1', () => {
      expect(goldFilter.filterHeroKillGoldByMultiplier(0.5)).toBe(0.5);
      expect(goldFilter.filterHeroKillGoldByMultiplier(1)).toBe(1);
    });

    it('should reduce the multiplier correctly when it is greater than 1', () => {
      expect(goldFilter.filterHeroKillGoldByMultiplier(1.5)).toBeLessThan(1.5);
      expect(goldFilter.filterHeroKillGoldByMultiplier(1.5)).toBeGreaterThan(1);

      expect(goldFilter.filterHeroKillGoldByMultiplier(10)).toBeLessThan(10);
      expect(goldFilter.filterHeroKillGoldByMultiplier(10)).toBeGreaterThan(2);
    });
  });

  describe('filterHeroKillGold', () => {
    it.each([
      [0, 0],
      [400, 400],
      [1600, 1000],
      [3200, 1400],
      [6000, 1750],
    ])('should reduce the gold correctly when the multiplier is %f', (gold, expected) => {
      expect(goldFilter.filterHeroKillGold(gold)).toBe(expected);
    });
  });

  describe('kill share reward', () => {
    const RADIANT = 2 as DotaTeam;
    const DIRE = 3 as DotaTeam;
    const HERO_KILL_XP = 1;
    const CREEP_KILL_XP = 2;
    const HERO_KILL_GOLD = 12;

    let currentGameTime = 600;

    function setup(team: DotaTeam, multiplayer: boolean, kills: number, teamKills: number): void {
      currentGameTime = 600;
      global.ModifyXpReason = { HERO_KILL: HERO_KILL_XP, CREEP_KILL: CREEP_KILL_XP };
      global.ModifyGoldReason = { HERO_KILL: HERO_KILL_GOLD };
      global.PlayerResource = {
        GetKills: () => kills,
        GetTeamKills: () => teamKills,
        GetTeam: () => team,
        GetPlayerCountForTeam: () => 3,
      };
      global.GameRules.GetDOTATime = () => 600;
      global.GameRules.GetGameTime = () => currentGameTime;
      global.GameRules.Option = { radiantGoldXpMultiplier: 1, direGoldXpMultiplier: 1 };
      jest.spyOn(PlayerHelper, 'IsHumanPlayerByPlayerId').mockReturnValue(true);
      jest.spyOn(PlayerHelper, 'IsGoodTeamPlayer').mockReturnValue(team === RADIANT);
      jest.spyOn(PlayerHelper, 'IsMultiplayerGame').mockReturnValue(multiplayer);
    }

    function filterXP(reason: number): number {
      const args = { experience: 100, player_id_const: 0, reason_const: reason };
      (goldFilter as unknown as { filterXP(a: typeof args): boolean }).filterXP(args);
      return args.experience;
    }

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it.each([
      ['multiplayer radiant below threshold', RADIANT, true, 3, 4, 1],
      ['multiplayer radiant at threshold', RADIANT, true, 5, 6, 0.75],
      ['single player below threshold', RADIANT, false, 8, 9, 1],
      ['multiplayer dire below threshold', DIRE, true, 8, 9, 1],
    ])('rewardFilterByKill: %s', (_name, team, multiplayer, kills, teamKills, expected) => {
      setup(team, multiplayer, kills, teamKills);
      expect(goldFilter.rewardFilterByKill(0 as PlayerID)).toBeCloseTo(expected);
    });

    it('applies the same multiplier to multiplayer radiant hero kill xp', () => {
      setup(RADIANT, true, 5, 6);
      expect(filterXP(HERO_KILL_XP)).toBe(75);
    });

    it.each([
      ['single player', RADIANT, false],
      ['dire', DIRE, true],
    ])('keeps hero kill xp for %s', (_name, team, multiplayer) => {
      setup(team, multiplayer, 10, 12);
      expect(filterXP(HERO_KILL_XP)).toBe(100);
    });

    it('keeps creep kill xp in multiplayer', () => {
      setup(RADIANT, true, 5, 6);
      jest.spyOn(PlayerHelper, 'IsHumanPlayerByPlayerId').mockReturnValue(false);
      expect(filterXP(CREEP_KILL_XP)).toBe(100);
    });

    it('getHeroKillGold matches what the gold filter pays', () => {
      setup(RADIANT, true, 5, 6);
      const args = { gold: 200, player_id_const: 0, reason_const: HERO_KILL_GOLD, reliable: 1 };
      (goldFilter as unknown as { filterGold(a: typeof args): boolean }).filterGold(args);
      expect(goldFilter.getHeroKillGold(0 as PlayerID, 200)).toBe(150);
      expect(args.gold).toBe(150);
    });

    it('records and sums HERO_KILL payouts per tick with lazy TTL cleanup', () => {
      setup(RADIANT, true, 0, 0);
      const callFilterGold = (playerId: PlayerID, gold: number) => {
        const args = { gold, player_id_const: playerId, reason_const: HERO_KILL_GOLD, reliable: 1 };
        (goldFilter as unknown as { filterGold(a: typeof args): boolean }).filterGold(args);
        return args.gold;
      };

      currentGameTime = 10;
      const first = callFilterGold(0 as PlayerID, 200);
      const second = callFilterGold(0 as PlayerID, 150);
      expect(goldFilter.getHeroKillGoldMap(10)?.get(0 as PlayerID)).toBe(first + second);

      currentGameTime = 10.033;
      const nextTick = callFilterGold(1 as PlayerID, 100);
      expect(goldFilter.getHeroKillGoldMap(10)?.get(0 as PlayerID)).toBe(first + second);
      expect(goldFilter.getHeroKillGoldMap(10.033)?.get(1 as PlayerID)).toBe(nextTick);

      currentGameTime = 12;
      callFilterGold(0 as PlayerID, 50);
      expect(goldFilter.getHeroKillGoldMap(10)).toBeUndefined();
      expect(goldFilter.getHeroKillGoldMap(10.033)).toBeUndefined();
      expect(goldFilter.getHeroKillGoldMap(12)?.get(0 as PlayerID)).toBe(50);
    });
  });

  describe('computeFallbackAssistGold', () => {
    it.each([
      [1819, 1273],
      [0, 0],
      [-100, 0],
      [Number.NaN, 0],
    ])('killerGold %p gives %i', (killerGold, expected) => {
      expect(GoldXPFilter.computeFallbackAssistGold(killerGold)).toBe(expected);
    });
  });

  describe('multiplier by game time', () => {
    beforeEach(() => {
      global.GameRules.Option = { radiantGoldXpMultiplier: 1.5, direGoldXpMultiplier: 14 };
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it.each([
      [100, 1.25, 7.5],
      [300, 1.35, 10.1],
      [600, 1.5, 14],
    ])('at %i seconds pays humans %f and dire bots %f', (time, human, bot) => {
      global.GameRules.GetDOTATime = () => time;
      const isHuman = jest.spyOn(PlayerHelper, 'IsHumanPlayerByPlayerId').mockReturnValue(true);
      expect(goldFilter.getPlayerGoldXpMultiplier(0 as PlayerID)).toBeCloseTo(human);

      isHuman.mockReturnValue(false);
      jest.spyOn(PlayerHelper, 'IsGoodTeamPlayer').mockReturnValue(false);
      expect(goldFilter.getPlayerGoldXpMultiplier(0 as PlayerID)).toBeCloseTo(bot);
    });

    it.each([
      [1.5, 1.2],
      [14, 6.2],
    ])('hero kills turn multiplier %f into %f', (mul, expected) => {
      expect(goldFilter.filterHeroKillGoldByMultiplier(mul)).toBeCloseTo(expected);
    });
  });

  describe('filterMultiplier', () => {
    it('should return the same multiplier if it is less than or equal to 1', () => {
      expect(goldFilter.filterMultiplier(0.5, 0.4)).toBe(0.5);
      expect(goldFilter.filterMultiplier(1, 0.4)).toBe(1);
    });

    it('should reduce the multiplier correctly when it is greater than 1', () => {
      expect(goldFilter.filterMultiplier(2, 0.4)).toBe(1.4);
      expect(goldFilter.filterMultiplier(6, 0.4)).toBe(3);
      expect(goldFilter.filterMultiplier(2, 0.5)).toBe(1.5);
      expect(goldFilter.filterMultiplier(2, 0.0)).toBe(1);
      expect(goldFilter.filterMultiplier(2, 1.0)).toBe(2);
    });
  });
});
