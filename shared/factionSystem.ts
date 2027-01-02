// ============================================================
// Фракции — Empire of Safavids
// ============================================================
// Игрок может иметь репутацию у разных фракций. Репутация
// влияет на доступ к квестам, торговле и PvP.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер хранит репутацию, клиент показывает.

export type FactionId =
  | 'qizilbash'      // Кызылбаши (гвардия)
  | 'bazaar'         // Базарные торговцы
  | 'sufi'           // Суфии
  | 'nomads'         // Кочевники
  | 'ottomans'       // Османы (враждебные)
  | 'merchants'      // Купцы
  | 'scholars';      // Учёные

export interface Faction {
  id: FactionId;
  nameRu: string;
  name: string;
  /** Описание */
  descRu: string;
  /** Враждебна ли по умолчанию */
  hostile: boolean;
  /** Цвет для UI */
  color: string;
}

export const FACTIONS: readonly Faction[] = [
  { id: 'qizilbash', nameRu: 'Кызылбаши', name: 'Qizilbash', descRu: 'Гвардия шаха, элитные воины', hostile: false, color: '#c0392b' },
  { id: 'bazaar', nameRu: 'Базар', name: 'Bazaar', descRu: 'Торговцы и ремесленники базара', hostile: false, color: '#f39c12' },
  { id: 'sufi', nameRu: 'Суфии', name: 'Sufi', descRu: 'Духовные наставники', hostile: false, color: '#27ae60' },
  { id: 'nomads', nameRu: 'Кочевники', name: 'Nomads', descRu: 'Племена кочевников', hostile: false, color: '#8e44ad' },
  { id: 'ottomans', nameRu: 'Османы', name: 'Ottomans', descRu: 'Враждебная империя', hostile: true, color: '#2c3e50' },
  { id: 'merchants', nameRu: 'Купцы', name: 'Merchants', descRu: 'Торговые гильдии', hostile: false, color: '#2980b9' },
  { id: 'scholars', nameRu: 'Учёные', name: 'Scholars', descRu: 'Учёные и алхимики', hostile: false, color: '#16a085' },
];

export type FactionTier =
  | 'hated'       // -10000..-6000
  | 'hostile'     // -5999..-3000
  | 'unfriendly'  // -2999..-1
  | 'neutral'     // 0..2999
  | 'friendly'    // 3000..8999
  | 'honored'     // 9000..20999
  | 'revered'     // 21000..41999
  | 'exalted';    // 42000+

export interface FactionReputation {
  factionId: FactionId;
  value: number;
  tier: FactionTier;
}

export interface FactionReward {
  /** Награда за достижение уровня */
  tier: FactionTier;
  /** Награда */
  reward: string;
  /** Описание */
  descRu: string;
}

export const FACTION_REWARDS: readonly FactionReward[] = [
  { tier: 'friendly', reward: 'discount_10', descRu: 'Скидка 10% у торговцев фракции' },
  { tier: 'honored', reward: 'special_quest', descRu: 'Доступ к специальным квестам' },
  { tier: 'revered', reward: 'unique_item', descRu: 'Уникальный предмет фракции' },
  { tier: 'exalted', reward: 'title', descRu: 'Титул фракции' },
];

export function factionById(id: FactionId): Faction | null {
  return FACTIONS.find((f) => f.id === id) ?? null;
}

export function factionTier(value: number): FactionTier {
  if (value >= 42000) return 'exalted';
  if (value >= 21000) return 'revered';
  if (value >= 9000) return 'honored';
  if (value >= 3000) return 'friendly';
  if (value >= 0) return 'neutral';
  if (value >= -2999) return 'unfriendly';
  if (value >= -5999) return 'hostile';
  return 'hated';
}

export function factionReputation(factionId: FactionId, value: number): FactionReputation {
  return {
    factionId,
    value: Math.max(-10000, Math.min(42000, value)),
    tier: factionTier(value),
  };
}

export function factionPriceMod(tier: FactionTier): number {
  switch (tier) {
    case 'hated': return 2.0;
    case 'hostile': return 1.5;
    case 'unfriendly': return 1.2;
    case 'neutral': return 1.0;
    case 'friendly': return 0.9;
    case 'honored': return 0.8;
    case 'revered': return 0.7;
    case 'exalted': return 0.5;
  }
}

export function factionExpMod(tier: FactionTier): number {
  switch (tier) {
    case 'hated': return 0.5;
    case 'hostile': return 0.7;
    case 'unfriendly': return 0.9;
    case 'neutral': return 1.0;
    case 'friendly': return 1.1;
    case 'honored': return 1.2;
    case 'revered': return 1.3;
    case 'exalted': return 1.5;
  }
}

export function applyFactionEvent(currentValue: number, delta: number): number {
  return Math.max(-10000, Math.min(42000, currentValue + delta));
}