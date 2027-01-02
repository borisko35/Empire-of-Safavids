// ============================================================
// Последствия репутации — Empire of Safavids
// ============================================================
// Отрицательная ветка репутации: рост цен, враждебность NPC,
// блокировка квестов, агрессия стражей.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на сервере
// и клиенте: модификаторы применяются в обоих местах.

export type ReputationTier =
  | 'exalted'
  | 'honored'
  | 'friendly'
  | 'neutral'
  | 'unfriendly'
  | 'hostile'
  | 'hated';

export function reputationTier(reputation: number): ReputationTier {
  if (reputation >= 10000) return 'exalted';
  if (reputation >= 5000) return 'honored';
  if (reputation >= 1000) return 'friendly';
  if (reputation >= -999) return 'neutral';
  if (reputation >= -4999) return 'unfriendly';
  if (reputation >= -9999) return 'hostile';
  return 'hated';
}

export function priceMultiplier(reputation: number): number {
  const tier = reputationTier(reputation);
  const multipliers: Record<ReputationTier, number> = {
    exalted: 0.8,
    honored: 0.9,
    friendly: 0.95,
    neutral: 1.0,
    unfriendly: 1.1,
    hostile: 1.25,
    hated: 1.5,
  };
  return multipliers[tier];
}

export function isNpcHostile(reputation: number): boolean {
  return reputationTier(reputation) === 'hostile' || reputationTier(reputation) === 'hated';
}

export function canAcceptQuest(reputation: number, minReputation: number): boolean {
  return reputation >= minReputation;
}

export function reputationConsequenceDesc(reputation: number): string {
  const tier = reputationTier(reputation);
  const descs: Record<ReputationTier, string> = {
    exalted: 'Восхвалён: скидки и почёт',
    honored: 'Уважаем: хорошие цены',
    friendly: 'Дружелюбен: небольшие скидки',
    neutral: 'Нейтрален: обычные цены',
    unfriendly: 'Неприязнь: цены выше',
    hostile: 'Враждебен: NPC атакуют',
    hated: 'Ненависть: стражи атакуют',
  };
  return descs[tier];
}

export function reputationTierList(): ReputationTier[] {
  return ['exalted', 'honored', 'friendly', 'neutral', 'unfriendly', 'hostile', 'hated'];
}
