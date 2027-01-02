import {
  triggerForWeather,
  spawnChanceForWeather,
  weatherTriggerList,
  hasTrigger,
} from '../../../shared/weatherTriggers';

describe('weather triggers', () => {
  it('returns trigger for each weather', () => {
    for (const t of weatherTriggerList()) {
      expect(t).toHaveProperty('weather');
      expect(t).toHaveProperty('event');
      expect(t).toHaveProperty('spawnChance');
      expect(t).toHaveProperty('descRu');
    }
  });

  it('storm has high spawn chance', () => {
    expect(spawnChanceForWeather('storm')).toBeGreaterThan(0.2);
  });

  it('hasTrigger returns true for storm', () => {
    expect(hasTrigger('storm')).toBe(true);
    expect(hasTrigger('sandstorm')).toBe(true);
  });

  it('hasTrigger returns false for clear', () => {
    expect(hasTrigger('clear')).toBe(false);
    expect(hasTrigger('snow')).toBe(false);
  });

  it('triggerForWeather returns correct event', () => {
    expect(triggerForWeather('storm').event).toBe('storm_djinn');
    expect(triggerForWeather('sandstorm').event).toBe('sand_div');
  });

  it('returns full trigger list', () => {
    expect(weatherTriggerList().length).toBe(8);
  });
});
