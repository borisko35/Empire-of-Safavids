import {
  reputationTier,
  priceMultiplier,
  isNpcHostile,
  canAcceptQuest,
  reputationConsequenceDesc,
  reputationTierList,
} from '../../../shared/reputationConsequences';

describe('reputation consequences', () => {
  it('classifies reputation tiers correctly', () => {
    expect(reputationTier(12000)).toBe('exalted');
    expect(reputationTier(8000)).toBe('honored');
    expect(reputationTier(2000)).toBe('friendly');
    expect(reputationTier(500)).toBe('neutral');
    expect(reputationTier(-1000)).toBe('unfriendly');
    expect(reputationTier(-3000)).toBe('hostile');
    expect(reputationTier(-10000)).toBe('hated');
  });

  it('returns correct price multiplier', () => {
    expect(priceMultiplier(12000)).toBe(0.8);
    expect(priceMultiplier(-3000)).toBe(1.25);
    expect(priceMultiplier(-10000)).toBe(1.5);
  });

  it('identifies hostile NPCs', () => {
    expect(isNpcHostile(-3000)).toBe(true);
    expect(isNpcHostile(-1000)).toBe(false);
    expect(isNpcHostile(1000)).toBe(false);
  });

  it('quest acceptance respects minimum reputation', () => {
    expect(canAcceptQuest(2000, 1000)).toBe(true);
    expect(canAcceptQuest(500, 1000)).toBe(false);
  });

  it('returns correct consequence description', () => {
    expect(reputationConsequenceDesc(12000)).toContain('Восхвалён');
    expect(reputationConsequenceDesc(-3000)).toContain('Враждебен');
    expect(reputationConsequenceDesc(-10000)).toContain('Ненависть');
  });

  it('returns full tier list', () => {
    expect(reputationTierList().length).toBe(7);
  });
});
