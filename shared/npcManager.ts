// ============================================================
// Управление NPC — Empire of Safavids
// ============================================================
// Создание, удаление и поиск NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: менеджер используется и на сервере, и на клиенте.

import { NpcCharacter, ageCategoryFromAge, defaultSchedule, NpcAppearance, Occupation } from './npcPopulation';

export type NpcId = string;

export interface CreateNpcInput {
  id: NpcId;
  nameRu: string;
  gender: 'male' | 'female' | 'child';
  age: number;
  occupation: Occupation;
  homeId: string;
}

export function createNpc(input: CreateNpcInput): NpcCharacter {
  // Reuse existing generateNpc but could add extra logic.
  // For now just return a minimal character.
  const ageCategory = ageCategoryFromAge(input.age);
  const appearance: NpcAppearance = {
    clothingColor: input.gender === 'male' ? '#8b4513' : '#cd853f',
    height: input.age < 12 ? 0.6 : input.age < 18 ? 0.8 : 1.0,
    hasBeard: input.gender === 'male' && input.age >= 18,
  };
  return {
    id: input.id,
    nameRu: input.nameRu,
    gender: input.gender,
    age: input.age,
    ageCategory,
    occupation: input.occupation,
    homeId: input.homeId,
    schedule: defaultSchedule(input.occupation, ageCategory),
    appearance,
  };
}

export function removeNpc(_id: NpcId): boolean {
  // Placeholder: in real code this would remove from world.
  return true;
}

export function findNpc(_id: NpcId): NpcCharacter | null {
  // Placeholder lookup.
  return null;
}

export function npcList(): string[] {
  return ['merchant', 'guard', 'farmer', 'artisan', 'noble'];
}
