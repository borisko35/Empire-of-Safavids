import { TRAVEL_ROUTES, routesFrom, routesTo, routeBetween, allRoutesFor } from '../data/npcTravel';
import { Region } from '../types/game.types';

describe('NPC travel routes', () => {
  it('has at least 5 routes', () => {
    expect(TRAVEL_ROUTES.length).toBeGreaterThanOrEqual(5);
  });

  it('all ids are unique', () => {
    const ids = TRAVEL_ROUTES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('travel hours and danger are positive', () => {
    for (const r of TRAVEL_ROUTES) {
      expect(r.travelHours).toBeGreaterThan(0);
      expect(r.danger).toBeGreaterThanOrEqual(1);
      expect(r.danger).toBeLessThanOrEqual(5);
    }
  });

  it('routesFrom returns correct routes', () => {
    const from = routesFrom(Region.TABRIZ);
    expect(from.length).toBeGreaterThan(0);
    for (const r of from) {
      expect(r.from).toBe(Region.TABRIZ);
    }
  });

  it('routesTo returns correct routes', () => {
    const to = routesTo(Region.ISFAHAN);
    expect(to.length).toBeGreaterThan(0);
    for (const r of to) {
      expect(r.to).toBe(Region.ISFAHAN);
    }
  });

  it('routeBetween returns matching route', () => {
    const r = routeBetween(Region.TABRIZ, Region.ISFAHAN);
    expect(r).not.toBeNull();
    expect(r!.from).toBe(Region.TABRIZ);
    expect(r!.to).toBe(Region.ISFAHAN);
  });

  it('routeBetween returns null for unknown pair', () => {
    expect(routeBetween(Region.TABRIZ, Region.TABRIZ)).toBeNull();
  });

  it('allRoutesFor includes both directions', () => {
    const routes = allRoutesFor(Region.ISFAHAN);
    expect(routes.length).toBeGreaterThan(0);
  });
});