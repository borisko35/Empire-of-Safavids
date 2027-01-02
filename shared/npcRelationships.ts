// ============================================================
// Отношения NPC — Empire of Safavids
// ============================================================
// Между NPC установлены связи: дружба, вражья, родство.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: отношения берутся из одного места.

export type RelationType = 'friend' | 'enemy' | 'relative' | 'acquaintance';

export interface Relation {
  npcId1: string;
  npcId2: string;
  type: RelationType;
  strength: number; // 0-100
}

export function createRelation(id1: string, id2: string, type: RelationType): Relation {
  return { npcId1: id1, npcId2: id2, type, strength: 50 };
}

export function updateStrength(relation: Relation, change: number): Relation {
  return { ...relation, strength: Math.max(0, Math.min(100, relation.strength + change)) };
}

export function isFriends(relation: Relation): boolean {
  return relation.type === 'friend' && relation.strength > 70;
}

export function isEnemies(relation: Relation): boolean {
  return relation.type === 'enemy' && relation.strength > 70;
}

export function relationList(): RelationType[] {
  return ['friend', 'enemy', 'relative', 'acquaintance'];
}
