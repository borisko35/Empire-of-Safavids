import { CITY_EVENTS, cityEventById, activeCityEventFor, cityEventsForRegion } from '../data/cityEvents';
import { Region } from '../types/game.types';

describe('city events', () => {
  it('has at least 5 events', () => {
    expect(CITY_EVENTS.length).toBeGreaterThanOrEqual(5);
  });

  it('all ids are unique', () => {
    const ids = CITY_EVENTS.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('all regions are valid', () => {
    const regions = Object.values(Region);
    for (const e of CITY_EVENTS) {
      expect(regions).toContain(e.region);
    }
  });

  it('cityEventById returns correct event', () => {
    const ev = cityEventById('market_day_tabriz');
    expect(ev).not.toBeNull();
    expect(ev!.region).toBe(Region.TABRIZ);
  });

  it('cityEventById returns null for unknown', () => {
    expect(cityEventById('nonexistent')).toBeNull();
  });

  it('activeCityEventFor returns event for region with events', () => {
    const ev = activeCityEventFor(Region.TABRIZ, 1);
    expect(ev).not.toBeNull();
    expect(ev!.region).toBe(Region.TABRIZ);
  });

  it('activeCityEventFor returns null for region without events', () => {
    // WEST_FRONTIER has no events
    expect(activeCityEventFor(Region.WEST_FRONTIER, 1)).toBeNull();
  });

  it('cityEventsForRegion filters correctly', () => {
    const events = cityEventsForRegion(Region.ISFAHAN);
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.region).toBe(Region.ISFAHAN);
    }
  });
});