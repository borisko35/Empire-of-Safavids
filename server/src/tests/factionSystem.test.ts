import {
  FACTIONS,
  factionById,
  factionTier,
  factionReputation,
  factionPriceMod,
  factionExpMod,
  applyFactionEvent,
} from '../../../shared/factionSystem';

describe('faction system', () => {
  it('has at least 6 factions', () => {
    expect(FACTIONS.length).toBeGreaterThanOrEqual(6);
  });

  it('all ids are unique', () => {
    const ids = FACTIONS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('factionById returns correct faction', () => {
    const f = factionById('qizilbash');
    expect(f).not.toBeNull();
    expect(f!.nameRu).toBe('Кызылбаши');
  });

  it('factionById returns null for unknown', () => {
    expect(factionById('nonexistent' as any)).toBeNull();
  });

  it('factionTier returns correct tier', () => {
    expect(factionTier(42000)).toBe('exalted');
    expect(factionTier(21000)).toBe('revered');
    expect(factionTier(9000)).toBe('honored');
    expect(factionTier(3000)).toBe('friendly');
    expect(factionTier(0)).toBe('neutral');
    expect(factionTier(-1)).toBe('unfriendly');
    expect(factionTier(-3000)).toBe('hostile');
    expect(factionTier(-6000)).toBe('hated');
  });

  it('factionPriceMod returns correct values', () => {
    expect(factionPriceMod('exalted')).toBe(0.5);
    expect(factionPriceMod('hated')).toBe(2.0);
  });

  it('factionExpMod returns correct values', () => {
    expect(factionExpMod('exalted')).toBe(1.5);
    expect(factionExpMod('hated')).toBe(0.5);
  });

  it('applyFactionEvent clamps to range', () => {
    expect(applyFactionEvent(41999, 100)).toBe(42000);
    expect(applyFactionEvent(-9999, -100)).toBe(-10000);
  });

  it('factionReputation creates correct object', () => {
    const rep = factionReputation('qizilbash', 5000);
    expect(rep.factionId).toBe('qizilbash');
    expect(rep.tier).toBe('friendly');
  });
});