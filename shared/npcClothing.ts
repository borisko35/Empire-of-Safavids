// ============================================================
// Одежда NPC — Empire of Safavids
// ============================================================
// Одежда по профессии и полу.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: одежда берётся из одного места.

export type ClothingType = 'tunic' | 'robe' | 'armor' | 'dress' | 'child_clothes';

export interface Clothing {
  type: ClothingType;
  color: string;
  descRu: string;
}

export function clothingForOccupation(occupation: string, gender: 'male' | 'female' | 'child'): Clothing {
  if (gender === 'child') {
    return { type: 'child_clothes', color: '#deb887', descRu: 'Детская одежда' };
  }
  if (occupation === 'guard' || occupation === 'soldier') {
    return { type: 'armor', color: '#2f4f4f', descRu: 'Доспехи' };
  }
  if (gender === 'female') {
    return { type: 'dress', color: '#cd853f', descRu: 'Платье' };
  }
  if (occupation === 'scholar' || occupation === 'cleric') {
    return { type: 'robe', color: '#483d8b', descRu: 'Халат' };
  }
  return { type: 'tunic', color: '#8b4513', descRu: 'Кафтан' };
}

export function clothingList(): ClothingType[] {
  return ['tunic', 'robe', 'armor', 'dress', 'child_clothes'];
}
