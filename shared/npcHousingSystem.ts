// ============================================================
// Жильё NPC — Empire of Safavids
// ============================================================
// Дома, где живут NPC и семьи.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: жильё берётся из одного места.

export type HouseType = 'hut' | 'house' | 'mansion' | 'palace';

export interface House {
  id: string;
  type: HouseType;
  capacity: number;
  occupants: string[]; // npc ids
  location: string;
}

export function createHouse(id: string, type: HouseType, capacity: number, location: string): House {
  return { id, type, capacity, occupants: [], location };
}

export function addOccupant(house: House, npcId: string): House {
  if (house.occupants.length >= house.capacity) return house;
  if (house.occupants.includes(npcId)) return house;
  return { ...house, occupants: [...house.occupants, npcId] };
}

export function removeOccupant(house: House, npcId: string): House {
  return { ...house, occupants: house.occupants.filter(id => id !== npcId) };
}

export function isFull(house: House): boolean {
  return house.occupants.length >= house.capacity;
}

export function housingList(): HouseType[] {
  return ['hut', 'house', 'mansion', 'palace'];
}
