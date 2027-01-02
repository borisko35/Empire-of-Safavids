import {
  REPUTATION_MODIFIERS,
  REPUTATION_EVENTS,
  reputationTier,
  applyReputationEvent,
  reputationEventById,
  reputationEventsByType,
  reputationPrice,
  reputationExp,
} from '../../../shared/npcReputation';

describe('NPC reputation', () => {
  it('has all 6 tiers', () => {
    expect(Object.keys(REPUTATION_MODIFIERS).length).toBe(6);
  });

  it('reputationTier returns correct tier', () => {
    expect(reputationTier(100)).toBe('exalted');
    expect(reputationTier(50)).toBe('honored');
    expect(reputationTier(10)).toBe('friendly');
    expect(reputationTier(0)).toBe('neutral');
    expect(reputationTier(-20)).toBe('unfriendly');
    expect(reputationTier(-80)).toBe('hostile');
  });

  it('has at least 6 reputation events', () => {
    expect(REPUTATION_EVENTS.length).toBeGreaterThanOrEqual(6);
  });

  it('reputationEventById returns correct event', () => {
    const e = reputationEventById('help_npc');
    expect(e).not.toBeNull();
    expect(e!.delta).toBe(5);
  });

  it('applyReputationEvent changes value', () => {
    expect(applyReputationEvent(0, 'help_npc')).toBe(5);
    expect(applyReputationEvent(0, 'attack_npc')).toBe(-10);
  });

  it('applyReputationEvent clamps to range', () => {
    expect(applyReputationEvent(98, 'help_npc')).toBe(100);
    expect(applyReputationEvent(-98, 'attack_npc')).toBe(-100);
  });

  it('reputationEventsByType filters correctly', () => {
    const trades = reputationEventsByType('trade');
    expect(trades.length).toBeGreaterThan(0);
    for (const e of trades) {
      expect(e.type).toBe('trade');
    }
  });

  it('reputationPrice applies modifier', () => {
    expect(reputationPrice(100, 'exalted')).toBe(50);
    expect(reputationPrice(100, 'hostile')).toBe(200);
  });

  it('reputationExp applies modifier', () => {
    expect(reputationExp(100, 'exalted')).toBe(150);
    expect(reputationExp(100, 'hostile')).toBe(50);
  });
});