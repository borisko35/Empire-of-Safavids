import {
  DEFAULT_CRIT_CONFIG,
  critChance,
  critMultiplier,
  isCriticalHit,
  calculateDamage,
  critBuffBonus,
  critDesc,
} from '../../../shared/criticalHit';

describe('critical hit', () => {
  it('critChance is within valid range', () => {
    const chance = critChance(DEFAULT_CRIT_CONFIG, 50, 0);
    expect(chance).toBeGreaterThanOrEqual(0);
    expect(chance).toBeLessThanOrEqual(0.5);
  });

  it('critChance increases with agility', () => {
    const low = critChance(DEFAULT_CRIT_CONFIG, 10, 0);
    const high = critChance(DEFAULT_CRIT_CONFIG, 80, 0);
    expect(high).toBeGreaterThan(low);
  });

  it('critChance caps at 50%', () => {
    const chance = critChance(DEFAULT_CRIT_CONFIG, 1000, 1.0);
    expect(chance).toBeLessThanOrEqual(0.5);
  });

  it('critMultiplier returns config multiplier', () => {
    expect(critMultiplier(DEFAULT_CRIT_CONFIG)).toBe(1.5);
  });

  it('isCriticalHit returns boolean', () => {
    const result = isCriticalHit(0.5);
    expect(typeof result).toBe('boolean');
  });

  it('isCriticalHit always true with chance 1', () => {
    expect(isCriticalHit(1.0)).toBe(true);
  });

  it('isCriticalHit always false with chance 0', () => {
    expect(isCriticalHit(0)).toBe(false);
  });

  it('calculateDamage returns correct structure', () => {
    const result = calculateDamage(100, 0, 1.5);
    expect(result).toHaveProperty('damage');
    expect(result).toHaveProperty('isCrit');
    expect(result.damage).toBe(100);
    expect(result.isCrit).toBe(false);
  });

  it('critBuffBonus returns correct values', () => {
    expect(critBuffBonus('critical_focus')).toBe(0.10);
    expect(critBuffBonus('berserker')).toBe(0.15);
    expect(critBuffBonus('unknown')).toBe(0);
  });

  it('critDesc returns correct description', () => {
    expect(critDesc(true, 1.5)).toContain('Критический');
    expect(critDesc(false, 1.5)).toContain('Обычный');
  });
});