// ============================================================
// События NPC — Empire of Safavids
// ============================================================
// События, влияющие на мир и NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: события берутся из одного места.

export type EventType = 'market_day' | 'festival' | 'fire' | 'plague' | 'rain' | 'storm';

export interface GameEvent {
  id: string;
  type: EventType;
  nameRu: string;
  durationMinutes: number;
  affectedNpcTypes: string[];
}

export const GAME_EVENTS: readonly GameEvent[] = [
  { id: 'market_day', type: 'market_day', nameRu: 'Базарный день', durationMinutes: 240, affectedNpcTypes: ['merchant', 'farmer'] },
  { id: 'festival', type: 'festival', nameRu: 'Праздник', durationMinutes: 120, affectedNpcTypes: ['merchant', 'guard', 'noble'] },
  { id: 'fire', type: 'fire', nameRu: 'Пожар', durationMinutes: 60, affectedNpcTypes: ['guard', 'farmer'] },
  { id: 'plague', type: 'plague', nameRu: 'Эпидемия', durationMinutes: 180, affectedNpcTypes: ['healer', 'farmer'] },
  { id: 'rain', type: 'rain', nameRu: 'Дождь', durationMinutes: 60, affectedNpcTypes: ['merchant', 'farmer'] },
  { id: 'storm', type: 'storm', nameRu: 'Буря', durationMinutes: 30, affectedNpcTypes: ['guard', 'farmer'] },
];

export function eventById(id: string): GameEvent | null {
  return GAME_EVENTS.find(e => e.id === id) ?? null;
}

export function eventsForNpcType(type: string): GameEvent[] {
  return GAME_EVENTS.filter(e => e.affectedNpcTypes.includes(type));
}

export function eventList(): EventType[] {
  return ['market_day', 'festival', 'fire', 'plague', 'rain', 'storm'];
}
