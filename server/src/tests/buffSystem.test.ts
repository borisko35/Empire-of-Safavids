import {
  BUFFS,
  buffById,
  canStack,
} from '../../../shared/buffSystem';

describe('buff system', () => {
  it('has at least 8 buffs', () => {
    expect(BUFFS.length).toBeGreaterThanOrEqual(8);
  });

  it('all ids are unique', () => {
    const ids = BUFFS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('buffById returns correct buff', () => {
    const b = buffById('strength_potion');
    expect(b).not.toBeNull();
    expect(b!.damageMod).toBe(1.2);
  });

  it('buffById returns null for unknown', () => {
    expect(buffById('nonexistent')).toBeNull();
  });

  it('haste speedMod is 1.3', () => {
    const b = buffById('haste');
    expect(b).not.toBeNull();
    expect(b!.speedMod).toBe(1.3);
  });

  it('poison hpRegen is -3', () => {
    const b = buffById('poison');
    expect(b).not.toBeNull();
    expect(b!.hpRegen).toBe(-3);
  });

  it('regeneration is stackable with maxStacks 3', () => {
    const b = buffById('regeneration');
    expect(b).not.toBeNull();
    expect(b!.stackable).toBe(true);
    expect(b!.maxStacks).toBe(3);
  });

  it('bleed is stackable with maxStacks 3', () => {
    const b = buffById('bleed');
    expect(b).not.toBeNull();
    expect(b!.stackable).toBe(true);
    expect(b!.maxStacks).toBe(3);
  });

  it('stun is not stackable (maxStacks 1)', () => {
    const b = buffById('stun');
    expect(b).not.toBeNull();
    expect(b!.stackable).toBe(false);
    expect(b!.maxStacks).toBe(1);
  });

  it('canStack returns false when at max', () => {
    expect(canStack(BUFFS[0], 1)).toBe(false);
    expect(canStack(BUFFS[0], 0)).toBe(true);
  });

  it('canStack returns true for stackable with room', () => {
    expect(canStack(BUFFS[4], 0)).toBe(true);
    expect(canStack(BUFFS[4], 2)).toBe(true);
    expect(canStack(BUFFS[4], 5)).toBe(false);
  });
});