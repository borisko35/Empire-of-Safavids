// ============================================================
// Сплетни NPC — Empire of Safavids
// ============================================================
// Распространение информации между NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сплетни берутся из одного места.

export type GossipTopic = 'player' | 'weather' | 'market' | 'family' | 'danger' | 'festival';

export interface GossipEntry {
  id: string;
  topic: GossipTopic;
  textRu: string;
  spread: number; // 0-100
  sourceNpcId: string;
}

export function createGossip(id: string, topic: GossipTopic, textRu: string, sourceNpcId: string): GossipEntry {
  return { id, topic, textRu, spread: 10, sourceNpcId };
}

export function spreadGossip(entry: GossipEntry, amount: number): GossipEntry {
  return { ...entry, spread: Math.min(100, entry.spread + amount) };
}

export function isGossipKnown(entry: GossipEntry, threshold: number = 50): boolean {
  return entry.spread >= threshold;
}

export function gossipList(): GossipTopic[] {
  return ['player', 'weather', 'market', 'family', 'danger', 'festival'];
}
