import {
  DEFAULT_PARRY_CONFIG,
  isParryWindow,
  parryChance,
  isParried,
  parryDamage,
  resolveParry,
  parryBuffBonus,
  parryDesc,
} from '../../../shared/parrySystem';

describe('parry system', () => {
  it('isParryWindow checks timing', () => {
    expect(isParryWindow(0, 260)).toBe(true);
    expect(isParryWindow(260, 260)).toBe(true);
    expect(isParryWindow(261, 260)).toBe(false);
    expect(isParryWindow(-1, 260)).toBe(false);
  });

  it('parryChance is within valid range', () => {
    const chance = parryChance(DEFAULT_PARRY_CONFIG, 50);
    expect(chance).toBeGreaterThanOrEqual(0);
    expect(chance).toBeLessThanOrEqual(0.7);
  });

  it('parryChance increases with agility', () => {
    const low = parryChance(DEFAULT_PARRY_CONFIG, 10);
    const high = parryChance(DEFAULT_PARRY_CONFIG, 80);
    expect(high).toBeGreaterThan(low);
  });

  it('isParried returns boolean', () => {
    expect(typeof isParried(0.5)).toBe('boolean');
  });

  it('isParried always true with chance 1', () => {
    expect(isParried(1.0)).toBe(true);
  });

  it('isParried always false with chance 0', () => {
    expect(isParried(0)).toBe(false);
  });

  it('parryDamage reduces damage', () => {
    expect(parryDamage(100, 0.35)).toBe(35);
  });

  it('resolveParry returns parried structure when in window', () => {
    const result = resolveParry(100, 130, DEFAULT_PARRY_CONFIG, 50);
    // Either parried or not, but damage should be consistent
    if (result.parried) {
      expect(result.damageDealt).toBeGreaterThan(0);
      expect(result.damageTaken).toBe(0);
    } else {
      expect(result.damageTaken).toBe(100);
      expect(result.damageDealt).toBe(0);
    }
  });

  it('resolveParry returns not parried when outside window', () => {
    const result = resolveParry(100, 300, DEFAULT_PARRY_CONFIG, 50);
    expect(result.parried).toBe(false);
    expect(result.damageTaken).toBe(100);
    expect(result.damageDealt).toBe(0);
  });

  it('parryBuffBonus returns correct values', () => {
    expect(parryBuffBonus('parry_master')).toBe(0.15);
    expect(parryBuffBonus('counter_stance')).toBe(0.20);
    expect(parryBuffBonus('unknown')).toBe(0);
  });

  it('parryDesc returns description', () => {
    expect(parryDesc(true)).toContain('Парирование');
    expect(parryDesc(false)).toContain('Не удалось');
  });
});