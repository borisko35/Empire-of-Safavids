// ============================================================
// Спавн NPC — Empire of Safavids
// ============================================================
// Создание NPC в мире.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: спавн использует общие данные.

import { NpcCharacter, ageCategoryFromAge, defaultSchedule, NpcAppearance, Occupation } from './npcPopulation';

export function spawnNpc(
  id: string,
  nameRu: string,
  gender: 'male' | 'female' | 'child',
  age: number,
  occupation: Occupation,
  homeId: string
): NpcCharacter {
  // Reuse existing generateNpc via shared module.
  // For now construct minimal character.
  const ageCategory = ageCategoryFromAge(age);
  const appearance: NpcAppearance = {
    clothingColor: gender === 'male' ? '#8b4513' : gender === 'female' ? '#cd853f' : '#deb887',
    height: age < 12 ? 0.6 : age < 18 ? 0.8 : 1.0,
    hasBeard: gender === 'male' && age >= 18,
  };
  return {
    id,
    nameRu,
    gender,
    age,
    ageCategory,
    occupation,
    homeId,
    schedule: defaultSchedule(occupation, ageCategory),
    appearance,
  };
}

export function spawnList(): string[] {
  return ['merchant', 'guard', 'farmer', 'artisan', 'noble'];
}
