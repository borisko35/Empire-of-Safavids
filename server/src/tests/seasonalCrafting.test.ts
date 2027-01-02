import {
  SEASONAL_RECIPES,
  seasonalRecipeById,
  recipesForSeason,
  isRecipeAvailable,
  availableRecipes,
} from '../../../shared/seasonalCrafting';

describe('seasonal crafting', () => {
  it('has at least 6 recipes', () => {
    expect(SEASONAL_RECIPES.length).toBeGreaterThanOrEqual(6);
  });

  it('all ids are unique', () => {
    const ids = SEASONAL_RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('seasonalRecipeById returns correct recipe', () => {
    const r = seasonalRecipeById('recipe_spring_flower_crown');
    expect(r).not.toBeNull();
    expect(r!.seasons).toContain('spring');
  });

  it('seasonalRecipeById returns null for unknown', () => {
    expect(seasonalRecipeById('nonexistent')).toBeNull();
  });

  it('recipesForSeason filters correctly', () => {
    const spring = recipesForSeason('spring');
    expect(spring.length).toBeGreaterThan(0);
    for (const r of spring) {
      expect(r.seasons).toContain('spring');
    }
  });

  it('isRecipeAvailable checks season', () => {
    const r = seasonalRecipeById('recipe_winter_ice_sword')!;
    expect(isRecipeAvailable(r, 'winter')).toBe(true);
    expect(isRecipeAvailable(r, 'summer')).toBe(false);
  });

  it('availableRecipes filters by level', () => {
    const recipes = availableRecipes('spring', 5);
    expect(recipes.length).toBeGreaterThan(0);
    for (const r of recipes) {
      expect(r.requiredLevel).toBeLessThanOrEqual(5);
    }
  });
});