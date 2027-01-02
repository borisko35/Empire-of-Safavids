import {
  getWeatherEffects,
  weatherList,
  seasonList,
} from '../../../shared/weatherEffects';

describe('shared weather effects', () => {
  it('returns effects for each weather', () => {
    for (const w of weatherList()) {
      const e = getWeatherEffects(w);
      expect(e.visibilityMod).toBeGreaterThan(0);
      expect(e.speedMod).toBeGreaterThan(0);
      expect(e.expMod).toBeGreaterThan(0);
      expect(e.spawnMod).toBeGreaterThan(0);
    }
  });

  it('season list has 4 seasons', () => {
    expect(seasonList().length).toBe(4);
  });
});
