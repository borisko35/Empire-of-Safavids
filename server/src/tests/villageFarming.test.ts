import { VILLAGE_ACTIVITIES, activitiesForRegion, activitiesForSeason, activitiesForRegionAndSeason, villagesInRegion } from '../data/villageFarming';
import { Region } from '../types/game.types';
import { Season } from '../systems/WorldTimeSystem';

describe('village farming', () => {
  it('has at least 10 activities', () => {
    expect(VILLAGE_ACTIVITIES.length).toBeGreaterThanOrEqual(10);
  });

  it('all ids are unique', () => {
    const ids = VILLAGE_ACTIVITIES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('worker counts are positive', () => {
    for (const a of VILLAGE_ACTIVITIES) {
      expect(a.workerCount).toBeGreaterThan(0);
    }
  });

  it('activitiesForRegion filters correctly', () => {
    const acts = activitiesForRegion(Region.TABRIZ);
    expect(acts.length).toBeGreaterThan(0);
    for (const a of acts) {
      expect(a.region).toBe(Region.TABRIZ);
    }
  });

  it('activitiesForSeason filters correctly', () => {
    const acts = activitiesForSeason('spring' as Season);
    expect(acts.length).toBeGreaterThan(0);
    for (const a of acts) {
      expect(a.seasons).toContain('spring');
    }
  });

  it('activitiesForRegionAndSeason intersects', () => {
    const acts = activitiesForRegionAndSeason(Region.TABRIZ, 'spring' as Season);
    expect(acts.length).toBeGreaterThan(0);
    for (const a of acts) {
      expect(a.region).toBe(Region.TABRIZ);
      expect(a.seasons).toContain('spring');
    }
  });

  it('villagesInRegion returns unique names', () => {
    const villages = villagesInRegion(Region.TABRIZ);
    expect(villages.length).toBeGreaterThan(0);
    expect(new Set(villages).size).toBe(villages.length);
  });
});