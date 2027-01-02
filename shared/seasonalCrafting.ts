// ============================================================
// Сезонный крафт — Empire of Safavids
// ============================================================
// Некоторые рецепты доступны только в определённые сезоны.
// Весной — цветочные, летом — огненные, осенью — урожайные,
// зимой — ледяные.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер проверяет доступность, клиент показывает.

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonalRecipe {
  id: string;
  nameRu: string;
  /** Сезоны, в которые рецепт доступен */
  seasons: Season[];
  /** ID предмета-результата */
  resultItemId: string;
  /** Требуемые материалы */
  materials: { itemId: string; quantity: number }[];
  /** Требуемый уровень крафта */
  requiredLevel: number;
  /** Описание */
  descRu: string;
}

export const SEASONAL_RECIPES: readonly SeasonalRecipe[] = [
  // Весна
  { id: 'recipe_spring_flower_crown', nameRu: 'Венок из цветов', seasons: ['spring'], resultItemId: 'acc_flower_crown', materials: [{ itemId: 'mat_rose', quantity: 5 }, { itemId: 'mat_silk', quantity: 2 }], requiredLevel: 5, descRu: 'Венок из весенних цветов' },
  { id: 'recipe_spring_herb_potion', nameRu: 'Зелье из трав', seasons: ['spring'], resultItemId: 'cons_herb_potion', materials: [{ itemId: 'mat_herb', quantity: 10 }], requiredLevel: 3, descRu: 'Зелье из свежих трав' },
  // Лето
  { id: 'recipe_summer_fire_blade', nameRu: 'Огненный клинок', seasons: ['summer'], resultItemId: 'wpn_fire_blade', materials: [{ itemId: 'mat_fire_crystal', quantity: 3 }, { itemId: 'mat_iron', quantity: 5 }], requiredLevel: 15, descRu: 'Клинок, закалённый в жару' },
  { id: 'recipe_summer_sun_amulet', nameRu: 'Амулет солнца', seasons: ['summer'], resultItemId: 'acc_sun_amulet', materials: [{ itemId: 'mat_sun_stone', quantity: 2 }], requiredLevel: 10, descRu: 'Амулет с летним солнцем' },
  // Осень
  { id: 'recipe_autumn_harvest_bread', nameRu: 'Хлеб из урожая', seasons: ['autumn'], resultItemId: 'cons_harvest_bread', materials: [{ itemId: 'mat_wheat', quantity: 20 }], requiredLevel: 1, descRu: 'Хлеб из осеннего урожая' },
  { id: 'recipe_autumn_leaf_armor', nameRu: 'Броня из листьев', seasons: ['autumn'], resultItemId: 'arm_leaf_armor', materials: [{ itemId: 'mat_autumn_leaf', quantity: 15 }], requiredLevel: 12, descRu: 'Броня из опавших листьев' },
  // Зима
  { id: 'recipe_winter_ice_sword', nameRu: 'Ледяной меч', seasons: ['winter'], resultItemId: 'wpn_ice_sword', materials: [{ itemId: 'mat_ice_crystal', quantity: 5 }, { itemId: 'mat_steel', quantity: 3 }], requiredLevel: 20, descRu: 'Меч, выкованный в мороз' },
  { id: 'recipe_winter_fur_coat', nameRu: 'Шуба из меха', seasons: ['winter'], resultItemId: 'arm_fur_coat', materials: [{ itemId: 'mat_wolf_pelt', quantity: 10 }], requiredLevel: 8, descRu: 'Тёплая шуба на зиму' },
];

export function seasonalRecipeById(id: string): SeasonalRecipe | null {
  return SEASONAL_RECIPES.find((r) => r.id === id) ?? null;
}

export function recipesForSeason(season: Season): SeasonalRecipe[] {
  return SEASONAL_RECIPES.filter((r) => r.seasons.includes(season));
}

export function isRecipeAvailable(recipe: SeasonalRecipe, season: Season): boolean {
  return recipe.seasons.includes(season);
}

export function availableRecipes(season: Season, playerLevel: number): SeasonalRecipe[] {
  return SEASONAL_RECIPES.filter(
    (r) => r.seasons.includes(season) && r.requiredLevel <= playerLevel,
  );
}