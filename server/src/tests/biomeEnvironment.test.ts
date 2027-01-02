import {
  BIOME_EFFECTS,
  biomeEffects,
  biomeVisibility,
  biomeNpcDensity,
  biomeResourceYield,
  biomeList,
  isDangerousBiome,
} from '../../../shared/biomeEnvironment';

describe('biome environment', () => {
  it('has all biomes defined', () => {
    const biomes = biomeList();
    expect(biomes.length).toBeGreaterThan(0);
    for (const biome of biomes) {
      expect(BIOME_EFFECTS[biome]).toBeDefined();
    }
  });

  it('city has highest npc density', () => {
    const city = biomeNpcDensity('city');
    for (const biome of biomeList()) {
      if (biome !== 'city') {
        expect(biomeNpcDensity(biome)).toBeLessThanOrEqual(city);
      }
    }
  });

  it('swamp has lowest visibility', () => {
    const swamp = biomeVisibility('swamp');
    for (const biome of biomeList()) {
      expect(biomeVisibility(biome)).toBeGreaterThanOrEqual(swamp);
    }
  });

  it('biomeEffects returns correct biome', () => {
    expect(biomeEffects('forest').biome).toBe('forest');
  });

  it('isDangerousBiome marks high ambush biomes', () => {
    expect(isDangerousBiome('ruins')).toBe(true);
    expect(isDangerousBiome('city')).toBe(false);
  });

  it('resource yield is positive', () => {
    for (const biome of biomeList()) {
      expect(biomeResourceYield(biome)).toBeGreaterThan(0);
    }
  });
});
