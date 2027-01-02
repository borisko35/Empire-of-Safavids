// ============================================================
// Живые последствия действий — Empire of Safavids
// ============================================================
// Событие → изменение поведения мира: пожар уменьшает NPC,
// эпидемия закрывает лавки, визит шаха увеличивает репутацию.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на сервере
// и клиенте: множители применяются в обоих местах.

export type WorldEventType =
  | 'fire'
  | 'plague'
  | 'royal_visit'
  | 'market_day'
  | 'festival';

export interface WorldReaction {
  eventType: WorldEventType;
  npcCountMultiplier: number;
  shopStockMultiplier: number;
  patrolFrequencyMultiplier: number;
  expMultiplier: number;
  descRu: string;
}

export const WORLD_REACTIONS: Record<WorldEventType, WorldReaction> = {
  fire: {
    eventType: 'fire',
    npcCountMultiplier: 0.7,
    shopStockMultiplier: 0.5,
    patrolFrequencyMultiplier: 1.5,
    expMultiplier: 1.0,
    descRu: 'Пожар: меньше NPC, меньше товара, больше патрулей',
  },
  plague: {
    eventType: 'plague',
    npcCountMultiplier: 0.4,
    shopStockMultiplier: 0.3,
    patrolFrequencyMultiplier: 1.2,
    expMultiplier: 0.8,
    descRu: 'Эпидемия: город пустеет, лавки закрыты',
  },
  royal_visit: {
    eventType: 'royal_visit',
    npcCountMultiplier: 1.3,
    shopStockMultiplier: 1.2,
    patrolFrequencyMultiplier: 2.0,
    expMultiplier: 1.1,
    descRu: 'Визит шаха: больше NPC, больше товара, больше патрулей',
  },
  market_day: {
    eventType: 'market_day',
    npcCountMultiplier: 1.5,
    shopStockMultiplier: 1.5,
    patrolFrequencyMultiplier: 1.0,
    expMultiplier: 1.0,
    descRu: 'Базарный день: много NPC и товара',
  },
  festival: {
    eventType: 'festival',
    npcCountMultiplier: 1.4,
    shopStockMultiplier: 1.3,
    patrolFrequencyMultiplier: 0.8,
    expMultiplier: 1.25,
    descRu: 'Праздник: больше NPC, больше опыта',
  },
};

export function reactionForEvent(eventType: WorldEventType): WorldReaction {
  return WORLD_REACTIONS[eventType];
}

export function applyWorldReaction(
  baseNpcCount: number,
  baseShopStock: number,
  basePatrolFreq: number,
  baseExp: number,
  eventType: WorldEventType
): { npcCount: number; shopStock: number; patrolFreq: number; exp: number } {
  const r = WORLD_REACTIONS[eventType];
  return {
    npcCount: Math.round(baseNpcCount * r.npcCountMultiplier),
    shopStock: Math.round(baseShopStock * r.shopStockMultiplier),
    patrolFreq: basePatrolFreq * r.patrolFrequencyMultiplier,
    exp: baseExp * r.expMultiplier,
  };
}

export function worldReactionList(): WorldEventType[] {
  return Object.keys(WORLD_REACTIONS) as WorldEventType[];
}
