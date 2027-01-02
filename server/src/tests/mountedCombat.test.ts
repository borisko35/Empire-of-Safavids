import {
  MOUNTED_ABILITIES,
  mountedAbilityById,
  abilitiesForMountLevel,
  abilitiesByType,
  MOUNTED_SPEED_BONUS,
  MOUNTED_ACCURACY_PENALTY,
  MIN_MOUNT_LEVEL_FOR_COMBAT,
} from '../../../shared/mountedCombat';

describe('mounted combat', () => {
  it('has at least 5 abilities', () => {
    expect(MOUNTED_ABILITIES.length).toBeGreaterThanOrEqual(5);
  });

  it('all ids are unique', () => {
    const ids = MOUNTED_ABILITIES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('mountedAbilityById returns correct ability', () => {
    const a = mountedAbilityById('mount_charge');
    expect(a).not.toBeNull();
    expect(a!.type).toBe('charge');
  });

  it('mountedAbilityById returns null for unknown', () => {
    expect(mountedAbilityById('nonexistent')).toBeNull();
  });

  it('abilitiesForMountLevel filters correctly', () => {
    const abilities = abilitiesForMountLevel(1);
    expect(abilities.length).toBeGreaterThan(0);
    for (const a of abilities) {
      expect(a.mountLevel).toBeLessThanOrEqual(1);
    }
  });

  it('abilitiesByType filters correctly', () => {
    const attacks = abilitiesByType('attack');
    expect(attacks.length).toBeGreaterThan(0);
    for (const a of attacks) {
      expect(a.type).toBe('attack');
    }
  });

  it('constants are valid', () => {
    expect(MOUNTED_SPEED_BONUS).toBeGreaterThan(1);
    expect(MOUNTED_ACCURACY_PENALTY).toBeGreaterThan(0);
    expect(MOUNTED_ACCURACY_PENALTY).toBeLessThanOrEqual(1);
    expect(MIN_MOUNT_LEVEL_FOR_COMBAT).toBeGreaterThanOrEqual(1);
  });

  it('damage multipliers are positive', () => {
    for (const a of MOUNTED_ABILITIES) {
      expect(a.damageMultiplier).toBeGreaterThanOrEqual(0);
      expect(a.range).toBeGreaterThanOrEqual(0);
      expect(a.cooldownMs).toBeGreaterThan(0);
    }
  });
});