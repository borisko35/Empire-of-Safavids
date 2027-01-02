import {
  ENHANCEMENT_LEVELS,
  enhancementLevelByValue,
  maxEnhancementLevel,
  enhancementDamageMultiplier,
  attemptEnhancement,
  enhancementDesc,
} from '../../../shared/weaponEnhancement';

describe('weapon enhancement', () => {
  it('has 21 levels (0-20)', () => {
    expect(ENHANCEMENT_LEVELS.length).toBe(21);
  });

  it('enhancementLevelByValue returns correct level', () => {
    const level = enhancementLevelByValue(5);
    expect(level).not.toBeNull();
    expect(level!.level).toBe(5);
  });

  it('enhancementLevelByValue returns null for invalid', () => {
    expect(enhancementLevelByValue(99)).toBeNull();
  });

  it('maxEnhancementLevel returns 20', () => {
    expect(maxEnhancementLevel()).toBe(20);
  });

  it('enhancementDamageMultiplier returns correct value', () => {
    expect(enhancementDamageMultiplier(0)).toBe(1.0);
    expect(enhancementDamageMultiplier(10)).toBe(1.5);
    expect(enhancementDamageMultiplier(20)).toBe(2.0);
  });

  it('attemptEnhancement returns valid result', () => {
    const result = attemptEnhancement(5, false);
    expect(['success', 'fail', 'downgrade', 'break']).toContain(result.result);
    expect(result.newLevel).toBeGreaterThanOrEqual(0);
    expect(result.newLevel).toBeLessThanOrEqual(20);
  });

  it('attemptEnhancement at max level fails', () => {
    const result = attemptEnhancement(20, false);
    expect(result.result).toBe('fail');
    expect(result.newLevel).toBe(20);
  });

  it('enhancementDesc returns description', () => {
    expect(enhancementDesc(5)).toContain('+5');
    expect(enhancementDesc(99)).toContain('Неизвестный');
  });
});