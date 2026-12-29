import {
  calculateAttackInterval,
  calculateCooldownReductionPct,
  calculateMagicalEhp,
  calculatePhysicalEhp,
  formatAccountPropertyBonus,
  resolveKvNumber,
} from './debug-stats-calc';

describe('debug-stats-calc', () => {
  describe('resolveKvNumber', () => {
    it('resolves numeric literals, numeric strings, and %special references', () => {
      const lookup = (key: string) => (key === 'damage_reduction' ? -15 : 0);
      expect(resolveKvNumber(-4, lookup)).toBe(-4);
      expect(resolveKvNumber('-8', lookup)).toBe(-8);
      expect(resolveKvNumber('%damage_reduction', lookup)).toBe(-15);
      expect(resolveKvNumber('not_a_number', lookup)).toBe(0);
      expect(resolveKvNumber(undefined, lookup)).toBe(0);
    });
  });

  describe('calculatePhysicalEhp', () => {
    it('matches Dota armor EHP formula for zero, positive, and negative armor', () => {
      expect(calculatePhysicalEhp(1000, 0)).toBe(1000);
      expect(calculatePhysicalEhp(3000, 16.6667)).toBe(6000);
      expect(calculatePhysicalEhp(1000, -10)).toBe(727);
    });

    it('accounts for incoming damage percentage reduction and amplification', () => {
      expect(calculatePhysicalEhp(1000, 0, -4)).toBe(1042);
      expect(calculatePhysicalEhp(3000, 16.6667, -20)).toBe(7500);
      expect(calculatePhysicalEhp(1000, 0, 25)).toBe(800);
      expect(calculatePhysicalEhp(1000, 10, -100)).toBeUndefined();
    });

    it('returns 0 for non-positive health', () => {
      expect(calculatePhysicalEhp(0, 10)).toBe(0);
      expect(calculatePhysicalEhp(-100, 10)).toBe(0);
    });
  });

  describe('calculateMagicalEhp', () => {
    it('computes magical EHP and returns undefined at 100% or higher resistance', () => {
      expect(calculateMagicalEhp(3000, 0.25)).toBe(4000);
      expect(calculateMagicalEhp(2000, -0.25)).toBe(1600);
      expect(calculateMagicalEhp(2000, 1)).toBeUndefined();
      expect(calculateMagicalEhp(2000, 1.2)).toBeUndefined();
    });

    it('multiplies magic resistance by incoming damage percentage (e.g. 0.651 * 0.96 = 0.625)', () => {
      // 1 - 0.349 = 0.651; with -4% incoming damage reduction, 0.651 * 0.96 = 0.62496 -> 1000 / 0.62496 = 1600
      expect(calculateMagicalEhp(1000, 0.349, 0)).toBe(1536);
      expect(calculateMagicalEhp(1000, 0.349, -4)).toBe(1600);
      expect(calculateMagicalEhp(1000, 0.25, -100)).toBeUndefined();
    });
  });

  describe('calculateAttackInterval', () => {
    it('uses secondsPerAttack when valid and falls back to attacksPerSecond', () => {
      expect(calculateAttackInterval(0.624, 1.6)).toBe(0.62);
      expect(calculateAttackInterval(0, 2)).toBe(0.5);
      expect(calculateAttackInterval(0, 0)).toBe(0);
    });
  });

  describe('calculateCooldownReductionPct', () => {
    it('converts remaining cooldown multiplier into reduction percentage', () => {
      expect(calculateCooldownReductionPct(0.75)).toBe(25);
      expect(calculateCooldownReductionPct(1)).toBe(0);
      expect(calculateCooldownReductionPct(0.875)).toBe(12.5);
    });
  });

  describe('formatAccountPropertyBonus', () => {
    it('formats signed, percentage, decimal, skill-point, and one-shot properties', () => {
      expect(formatAccountPropertyBonus('property_stats_strength_bonus', 2)).toBe('+20');
      expect(formatAccountPropertyBonus('property_cooldown_percentage', 3)).toBe('12%');
      expect(formatAccountPropertyBonus('property_health_regen_percentage', 3)).toBe('0.9%');
      expect(formatAccountPropertyBonus('property_skill_points_bonus', 1)).toBeUndefined();
      expect(formatAccountPropertyBonus('property_skill_points_bonus', 4)).toBe('+2');
      expect(formatAccountPropertyBonus('property_flying', 7)).toBeUndefined();
      expect(formatAccountPropertyBonus('property_flying', 8)).toBe('');
      expect(formatAccountPropertyBonus('property_stats_strength_bonus', 0)).toBeUndefined();
    });
  });
});
