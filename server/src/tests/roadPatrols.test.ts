import { ROAD_PATROLS, patrolsOnRoute, activePatrols, patrolsByFaction, hostilePatrols } from '../data/roadPatrols';
import { Region } from '../types/game.types';

describe('road patrols', () => {
  it('has at least 5 patrols', () => {
    expect(ROAD_PATROLS.length).toBeGreaterThanOrEqual(5);
  });

  it('all ids are unique', () => {
    const ids = ROAD_PATROLS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('patrolsOnRoute returns correct patrols', () => {
    const routes = patrolsOnRoute(Region.TABRIZ, Region.ISFAHAN);
    expect(routes.length).toBeGreaterThan(0);
    for (const p of routes) {
      expect(p.from).toBe(Region.TABRIZ);
      expect(p.to).toBe(Region.ISFAHAN);
    }
  });

  it('activePatrols returns patrols for hour 10', () => {
    const p = activePatrols(10);
    expect(p.length).toBeGreaterThan(0);
    for (const pat of p) {
      if (pat.hours) {
        const { from, to } = pat.hours;
        if (from <= to) {
          expect(10 >= from && 10 < to).toBe(true);
        } else {
          expect(10 >= from || 10 < to).toBe(true);
        }
      }
    }
  });

  it('patrolsByFaction returns correct faction', () => {
    const safavid = patrolsByFaction('safavid');
    expect(safavid.length).toBeGreaterThan(0);
    for (const p of safavid) {
      expect(p.faction).toBe('safavid');
    }
  });

  it('hostilePatrols returns patrols with threatLevel > 0', () => {
    const h = hostilePatrols();
    expect(h.length).toBeGreaterThan(0);
    for (const p of h) {
      expect(p.threatLevel).toBeGreaterThan(0);
    }
  });
});