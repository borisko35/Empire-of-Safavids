// ============================================================
// Взаимодействие NPC с игроком — Empire of Safavids
// ============================================================
// Доступные действия: поговорить, торговля, задание, мирное.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: доступность берётся из одного места.

import { NpcCharacter, isChild } from './npcPopulation';

export type InteractionType = 'talk' | 'trade' | 'quest' | 'gift';

export function canInteract(npc: NpcCharacter, type: InteractionType): boolean {
  if (isChild(npc)) {
    return type === 'talk' || type === 'gift';
  }
  switch (type) {
    case 'talk':
      return true;
    case 'trade':
      return npc.occupation === 'merchant' || npc.occupation === 'weaver' || npc.occupation === 'baker';
    case 'quest':
      return true;
    case 'gift':
      return true;
    default:
      return false;
  }
}

export function interactionList(): InteractionType[] {
  return ['talk', 'trade', 'quest', 'gift'];
}
