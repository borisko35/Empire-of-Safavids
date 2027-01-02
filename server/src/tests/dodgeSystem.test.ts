import {
  DEFAULT_DODGE_CONFIG,
  dodgeChance,
  isDodged,
  resolveAttack,
  dodgeBuffBonus,
  dodgeDebuffPenalty,
  dodgeDesc,
} from '../../../shared/dodgeSystem';

describe('dodge system', () => {
  it('dodgeChance is within valid range', () => {
    const chance = dodgeChance(DEFAULT_DODGE_CONFIG, 50, false, false);
    expect(chance).toBeGreaterThanOrEqual(0);
    expect(chance).toBeLessThanOrEqual(0.40);
  });

  it('dodgeChance increases with agility', () => {
    const low = dodgeChance(DEFAULT_DODGE_CONFIG, 10, false, false);
    const high = dodgeChance(DEFAULT_DODGE_CONFIG, 80, false, false);
    expect(high).toBeGreaterThan(low);
  });

  it('crouching increases dodge chance', () => {
    const standing = dodgeChance(DEFAULT_DODGE_CONFIG, 50, false, false);
    const crouching = dodgeChance(DEFAULT_DODGE_CONFIG, 50, true, false);
    expect(crouching).toBeGreaterThan(standing);
  });

  it('sprinting decreases dodge chance', () => {
    const walking = dodgeChance(DEFAULT_DODGE_CONFIG, 50, false, false);
    const sprinting = dodgeChance(DEFAULT_DODGE_CONFIG, 50, false, true);
    expect(sprinting).toBeLessThan(walking);
  });

  it('isDodged returns boolean', () => {
    expect(typeof isDodged(0.5)).toBe('boolean');
  });

  it('isDodged always true with chance 1', () => {
    expect(isDodged(1.0)).toBe(true);
  });

  it('isDodged always false with chance 0', () => {
    expect(isDodged(0)).toBe(false);
  });

  it('resolveAttack returns miss on dodge', () => {
    const result = resolveAttack(100, 1.0);
    expect(result.hit).toBe(false);
    expect(result.damage).toBe(0);
  });

  it('resolveAttack returns hit on no dodge', () => {
    const result = resolveAttack(100, 0);
    expect(result.hit).toBe(true);
    expect(result.damage).toBe(100);
  });

  it('dodgeBuffBonus returns correct values', () => {
    expect(dodgeBuffBonus('evasion')).toBe(0.15);
    expect(dodgeBuffBonus('shadow_form')).toBe(0.25);
    expect(dodgeBuffBonus('unknown')).toBe(0);
  });

  it('dodgeDebuffPenalty returns correct values', () => {
    expect(dodgeDebuffPenalty('stunned')).toBe(1.0);
    expect(dodgeDebuffPenalty('rooted')).toBe(0.30);
    expect(dodgeDebuffPenalty('unknown')).toBe(0);
  });

  it('dodgeDesc returns correct description', () => {
    expect(dodgeDesc(true)).toContain('Уклонение');
    expect(dodgeDesc(false)).toContain('Попадание');
  });
});