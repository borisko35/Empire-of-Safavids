import { ROAD_AMBUSHES, ambushesInRegion, activeAmbushes, ambushesByTarget, highThreatAmbushes } from '../data/roadAmbushes';
import { Region } from '../types/game.types';

describe('road ambushes', () => {
  it('has at least 5 ambushes', () => {
    expect(ROAD_AMBUSHES.length).toBeGreaterThanOrEqual(5);
  });

  it('all ids are unique', () => {
    const ids = ROAD_AMBUSHES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('bandit counts and threat levels are positive', () => {
    for (const a of ROAD_AMBUSHES) {
      expect(a.banditCount).toBeGreaterThan(0);
      expect(a.threatLevel).toBeGreaterThanOrEqual(1);
      expect(a.threatLevel).toBeLessThanOrEqual(5);
      expect(a.rewardGold).toBeGreaterThan(0);
      expect(a.rewardExp).toBeGreaterThan(0);
    }
  });

  it('ambushesInRegion filters correctly', () => {
    const a = ambushesInRegion(Region.TABRIZ);
    expect(a.length).toBeGreaterThan(0);
    for (const amb of a) {
      expect(amb.region).toBe(Region.TABRIZ);
    }
  });

  it('activeAmbushes returns ambushes for hour 23', () => {
    const a = activeAmbushes(23);
    expect(a.length).toBeGreaterThan(0);
  });

  it('ambushesByTarget filters correctly', () => {
    const a = ambushesByTarget('caravan');
    expect(a.length).toBeGreaterThan(0);
    for (const amb of a) {
      expect(amb.target).toBe('caravan');
    }
  });

  it('highThreatAmbushes returns threatLevel >= 3', () => {
    const a = highThreatAmbushes();
    expect(a.length).toBeGreaterThan(0);
    for (const amb of a) {
      expect(amb.threatLevel).toBeGreaterThanOrEqual(3);
    }
  });
});