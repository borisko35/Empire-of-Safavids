// ============================================================
// Репутация у NPC — Empire of Safavids
// ============================================================
// Каждый NPC запоминает отношения с игроком: помог ли, напал ли,
// торговал ли. Репутация влияет на цены, диалоги и доступ к квестам.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер хранит репутацию, клиент показывает индикатор.

export type ReputationTier =
  | 'hostile'    // враждебный (-100..-50)
  | 'unfriendly' // недружелюбный (-49..-10)
  | 'neutral'    // нейтральный (-9..9)
  | 'friendly'   // дружелюбный (10..49)
  | 'honored'    // уважаемый (50..89)
  | 'exalted';   // прославленный (90..100)

export interface ReputationModifier {
  /** Множитель цен */
  priceMod: number;
  /** Множитель опыта за квест */
  expMod: number;
  /** Доступ к специальным квестам */
  specialQuests: boolean;
  /** Описание */
  descRu: string;
}

export const REPUTATION_MODIFIERS: Record<ReputationTier, ReputationModifier> = {
  hostile:    { priceMod: 2.0,  expMod: 0.5,  specialQuests: false, descRu: 'Враждебный — цены вдвое выше' },
  unfriendly: { priceMod: 1.3,  expMod: 0.8,  specialQuests: false, descRu: 'Недружелюбный — цены выше' },
  neutral:    { priceMod: 1.0,  expMod: 1.0,  specialQuests: false, descRu: 'Нейтральный' },
  friendly:   { priceMod: 0.9,  expMod: 1.1,  specialQuests: true,  descRu: 'Дружелюбный — скидки и бонусы' },
  honored:    { priceMod: 0.75, expMod: 1.25, specialQuests: true,  descRu: 'Уважаемый — большие скидки' },
  exalted:    { priceMod: 0.5,  expMod: 1.5,  specialQuests: true,  descRu: 'Прославленный — лучшие цены' },
};

export interface ReputationEvent {
  id: string;
  /** Тип события */
  type: 'help' | 'trade' | 'attack' | 'gift' | 'quest_complete' | 'quest_fail';
  /** Изменение репутации */
  delta: number;
  /** Описание */
  descRu: string;
}

export const REPUTATION_EVENTS: readonly ReputationEvent[] = [
  { id: 'help_npc', type: 'help', delta: 5, descRu: 'Помощь NPC' },
  { id: 'trade_buy', type: 'trade', delta: 1, descRu: 'Покупка у NPC' },
  { id: 'trade_sell', type: 'trade', delta: 1, descRu: 'Продажа NPC' },
  { id: 'attack_npc', type: 'attack', delta: -10, descRu: 'Нападение на NPC' },
  { id: 'gift_item', type: 'gift', delta: 3, descRu: 'Подарок NPC' },
  { id: 'quest_complete', type: 'quest_complete', delta: 10, descRu: 'Выполнение квеста NPC' },
  { id: 'quest_fail', type: 'quest_fail', delta: -5, descRu: 'Провал квеста NPC' },
];

export function reputationTier(value: number): ReputationTier {
  if (value >= 90) return 'exalted';
  if (value >= 50) return 'honored';
  if (value >= 10) return 'friendly';
  if (value >= -9) return 'neutral';
  if (value >= -49) return 'unfriendly';
  return 'hostile';
}

export function reputationModifier(tier: ReputationTier): ReputationModifier {
  return REPUTATION_MODIFIERS[tier];
}

export function applyReputationEvent(currentValue: number, eventId: string): number {
  const event = REPUTATION_EVENTS.find((e) => e.id === eventId);
  if (!event) return currentValue;
  return Math.max(-100, Math.min(100, currentValue + event.delta));
}

export function reputationEventById(id: string): ReputationEvent | null {
  return REPUTATION_EVENTS.find((e) => e.id === id) ?? null;
}

export function reputationEventsByType(type: ReputationEvent['type']): ReputationEvent[] {
  return REPUTATION_EVENTS.filter((e) => e.type === type);
}

export function reputationPrice(basePrice: number, tier: ReputationTier): number {
  return Math.round(basePrice * REPUTATION_MODIFIERS[tier].priceMod);
}

export function reputationExp(baseExp: number, tier: ReputationTier): number {
  return Math.round(baseExp * REPUTATION_MODIFIERS[tier].expMod);
}