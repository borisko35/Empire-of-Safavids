import {
  reactionForEvent,
  applyWorldReaction,
  worldReactionList,
} from '../../../shared/worldReactions';

describe('world reactions', () => {
  it('returns reaction for each event type', () => {
    for (const e of worldReactionList()) {
      const r = reactionForEvent(e);
      expect(r).toHaveProperty('npcCountMultiplier');
      expect(r).toHaveProperty('shopStockMultiplier');
      expect(r).toHaveProperty('patrolFrequencyMultiplier');
      expect(r).toHaveProperty('expMultiplier');
    }
  });

  it('fire reduces NPC count and shop stock', () => {
    const result = applyWorldReaction(100, 100, 1, 1, 'fire');
    expect(result.npcCount).toBeLessThan(100);
    expect(result.shopStock).toBeLessThan(100);
  });

  it('plague reduces NPC count significantly', () => {
    const result = applyWorldReaction(100, 100, 1, 1, 'plague');
    expect(result.npcCount).toBeLessThan(50);
  });

  it('festival increases exp multiplier', () => {
    const result = applyWorldReaction(100, 100, 1, 1, 'festival');
    expect(result.exp).toBeGreaterThan(1);
  });

  it('returns all event types', () => {
    expect(worldReactionList().length).toBe(5);
  });
});
