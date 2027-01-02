import {
  DEFAULT_STUN_CONFIG,
  stunDuration,
  isStunned,
  remainingStunTime,
  stunSkillBonus,
  stunChance,
  willStun,
  stunDesc,
} from '../../../shared/stunSystem';

describe('stun system', () => {
  it('stunDuration is within valid range', () => {
    const dur = stunDuration(DEFAULT_STUN_CONFIG, 50, 50);
    expect(dur).toBeGreaterThanOrEqual(0);
    expect(dur).toBeLessThanOrEqual(3000);
  });

  it('stunDuration increases with strength', () => {
    const low = stunDuration(DEFAULT_STUN_CONFIG, 10, 50);
    const high = stunDuration(DEFAULT_STUN_CONFIG, 80, 50);
    expect(high).toBeGreaterThan(low);
  });

  it('stunDuration decreases with target endurance', () => {
    const low = stunDuration(DEFAULT_STUN_CONFIG, 50, 80);
    const high = stunDuration(DEFAULT_STUN_CONFIG, 50, 10);
    expect(high).toBeGreaterThan(low);
  });

  it('isStunned checks time', () => {
    expect(isStunned(1000, 500)).toBe(true);
    expect(isStunned(1000, 1000)).toBe(false);
    expect(isStunned(1000, 1500)).toBe(false);
  });

  it('remainingStunTime calculates correctly', () => {
    expect(remainingStunTime(1000, 500)).toBe(500);
    expect(remainingStunTime(1000, 1000)).toBe(0);
    expect(remainingStunTime(1000, 1500)).toBe(0);
  });

  it('stunSkillBonus returns correct values', () => {
    expect(stunSkillBonus('stun_strike')).toBe(1.5);
    expect(stunSkillBonus('headbutt')).toBe(2.0);
    expect(stunSkillBonus('unknown')).toBe(1.0);
  });

  it('stunChance is within valid range', () => {
    const chance = stunChance(0.3, 50, 50);
    expect(chance).toBeGreaterThanOrEqual(0);
    expect(chance).toBeLessThanOrEqual(0.5);
  });

  it('willStun returns boolean', () => {
    expect(typeof willStun(0.5)).toBe('boolean');
  });

  it('willStun always true with chance 1', () => {
    expect(willStun(1.0)).toBe(true);
  });

  it('willStun always false with chance 0', () => {
    expect(willStun(0)).toBe(false);
  });

  it('stunDesc returns description', () => {
    expect(stunDesc(800)).toContain('Оглушён');
    expect(stunDesc(0)).toContain('Не оглушён');
  });
});