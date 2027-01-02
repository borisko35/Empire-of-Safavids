// ============================================================
// Внешность NPC — Empire of Safavids
// ============================================================
// Описание одежды и внешности по полу и возрасту.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: цвета и высота берутся из одного места.

import { NpcCharacter, isChild } from './npcPopulation';

export interface AppearanceDescriptor {
  clothingColor: string;
  height: number;
  hasBeard: boolean;
  headwear: string;
}

export function appearanceForNpc(npc: NpcCharacter): AppearanceDescriptor {
  if (isChild(npc)) {
    return {
      clothingColor: npc.gender === 'male' ? '#deb887' : '#f5deb3',
      height: 0.6,
      hasBeard: false,
      headwear: npc.gender === 'male' ? 'cap' : 'scarf',
    };
  }
  if (npc.gender === 'male') {
    return {
      clothingColor: '#8b4513',
      height: 1.0,
      hasBeard: npc.age >= 18,
      headwear: 'turban',
    };
  }
  if (npc.gender === 'female') {
    return {
      clothingColor: '#cd853f',
      height: 0.95,
      hasBeard: false,
      headwear: 'headscarf',
    };
  }
  return {
    clothingColor: '#deb887',
    height: 0.6,
    hasBeard: false,
    headwear: 'cap',
  };
}

export function clothingColorForOccupation(occupation: NpcCharacter['occupation']): string {
  switch (occupation) {
    case 'guard':
      return '#2f4f4f';
    case 'merchant':
      return '#8b4513';
    case 'blacksmith':
      return '#696969';
    case 'farmer':
      return '#556b2f';
    case 'scholar':
      return '#483d8b';
    case 'cleric':
      return '#f5f5dc';
    case 'weaver':
      return '#daa520';
    case 'baker':
      return '#deb887';
    case 'healer':
      return '#98fb98';
    case 'noble':
      return '#ffd700';
    default:
      return '#8b4513';
  }
}

export function appearanceList(): string[] {
  return ['male', 'female', 'child'];
}
