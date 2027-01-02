import {
  QUALITY_MODIFIERS,
  rollCraftQuality,
  qualityStatMultiplier,
  qualityPrice,
  qualityColor,
  isHighQuality,
} from '../../../shared/craftingQuality';

describe('crafting quality', () => {
  it('has all 6 quality levels', () => {
    expect(Object.keys(QUALITY_MODIFIERS).length).toBe(6);
  });

  it('quality modifiers are valid', () => {
    for (const q of Object.values(QUALITY_MODIFIERS)) {
      expect(q.statMultiplier).toBeGreaterThan(0);
      expect(q.priceMultiplier).toBeGreaterThan(0);
      expect(q.chance).toBeGreaterThan(0);
      expect(q.color).toMatch(/^#/);
    }
  });

  it('rollCraftQuality returns a valid quality', () => {
    const quality = rollCraftQuality({ skillLevel: 50, materialQuality: 50, luckBonus: 0 });
    expect(Object.keys(QUALITY_MODIFIERS)).toContain(quality);
  });

  it('qualityStatMultiplier returns correct value', () => {
    expect(qualityStatMultiplier('common')).toBe(1.0);
    expect(qualityStatMultiplier('legendary')).toBe(2.0);
  });

  it('qualityPrice applies multiplier', () => {
    expect(qualityPrice(100, 'common')).toBe(100);
    expect(qualityPrice(100, 'rare')).toBe(300);
  });

  it('qualityColor returns color string', () => {
    expect(qualityColor('epic')).toBe('#a335ee');
  });

  it('isHighQuality identifies rare and above', () => {
    expect(isHighQuality('rare')).toBe(true);
    expect(isHighQuality('epic')).toBe(true);
    expect(isHighQuality('legendary')).toBe(true);
    expect(isHighQuality('common')).toBe(false);
    expect(isHighQuality('poor')).toBe(false);
  });
});