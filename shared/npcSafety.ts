// ============================================================
// Безопасность детских NPC — Empire of Safavids
// ============================================================
// Дети — небоевые персонажи: на них нельзя нападать,
// они не участвуют в PvP и не получают боевой урон.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер запрещает урон, клиент не рисует цель.

import { NpcCharacter, isChild } from './npcPopulation';

export function isCombatAllowed(npc: NpcCharacter): boolean {
  return !isChild(npc);
}

export function canAttack(npc: NpcCharacter): boolean {
  return isCombatAllowed(npc);
}

export function canTakeDamage(npc: NpcCharacter): boolean {
  return isCombatAllowed(npc);
}

export function canPvp(npc: NpcCharacter): boolean {
  return isCombatAllowed(npc);
}

export function isPeaceful(npc: NpcCharacter): boolean {
  return isChild(npc);
}

export function safetyDesc(npc: NpcCharacter): string {
  if (isChild(npc)) return 'Дети не участвуют в боях';
  return 'Боевой персонаж';
}

export function childSafetyRules(): string[] {
  return [
    'Дети могут передвигаться по миру',
    'Игроки могут разговаривать с детьми',
    'Дети участвуют в мирных заданиях',
    'Дети не получают боевой урон',
    'Дети не участвуют в PvP',
  ];
}
