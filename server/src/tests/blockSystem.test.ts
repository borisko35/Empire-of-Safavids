import {
  DEFAULT_BLOCK_CONFIG,
  blockReduction,
  blockedDamage,
  blockHeld,
  blockStaminaCost,
  blockBuffBonus,
  blockDesc,
} from '../../../shared/blockSystem';

describe('block system', () => {
  it('blockReduction is within valid range', () => {
    const red = blockReduction(DEFAULT_BLOCK_CONFIG, 50, true, false);
    expect(red).toBeGreaterThanOrEqual(0);
    expect(red).toBeLessThanOrEqual(0.8);
  });

  it('blockReduction increases with endurance', () => {
    const low = blockReduction(DEFAULT_BLOCK_CONFIG, 10, false, false);
    const high = blockReduction(DEFAULT_BLOCK_CONFIG, 80, false, false);
    expect(high).toBeGreaterThan(low);
  });

  it('shield increases block reduction', () => {
    const noShield = blockReduction(DEFAULT_BLOCK_CONFIG, 50, false, false);
    const withShield = blockReduction(DEFAULT_BLOCK_CONFIG, 50, true, false);
    expect(withShield).toBeGreaterThan(noShield);
  });

  it('heavy weapon decreases block reduction', () => {
    const light = blockReduction(DEFAULT_BLOCK_CONFIG, 50, true, false);
    const heavy = blockReduction(DEFAULT_BLOCK_CONFIG, 50, true, true);
    expect(heavy).toBeLessThan(light);
  });

  it('blockedDamage reduces damage', () => {
    expect(blockedDamage(100, 0.4)).toBe(60);
  });

  it('blockHeld checks if block withstands', () => {
    expect(blockHeld(100, 0.4, 100)).toBe(true);
    expect(blockHeld(100, 0.4, 10)).toBe(false);
  });

  it('blockStaminaCost calculates cost', () => {
    expect(blockStaminaCost(100, 0.4)).toBe(30);
  });

  it('blockBuffBonus returns correct values', () => {
    expect(blockBuffBonus('iron_will')).toBe(0.15);
    expect(blockBuffBonus('shield_wall')).toBe(0.25);
    expect(blockBuffBonus('unknown')).toBe(0);
  });

  it('blockDesc returns description', () => {
    expect(blockDesc(0.4)).toContain('40%');
  });
});