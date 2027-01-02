// ============================================================
// Стража NPC — Empire of Safavids
// ============================================================
// Стражники и патрули.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: стража берётся из одного места.

export type GuardRank = 'militia' | 'soldier' | 'veteran' | 'elite';

export interface Guard {
  id: string;
  rank: GuardRank;
  patrolRoute: string[];
  active: boolean;
}

export function createGuard(id: string, rank: GuardRank, patrolRoute: string[]): Guard {
  return { id, rank, patrolRoute, active: true };
}

export function deactivate(guard: Guard): Guard {
  return { ...guard, active: false };
}

export function guardList(): GuardRank[] {
  return ['militia', 'soldier', 'veteran', 'elite'];
}
