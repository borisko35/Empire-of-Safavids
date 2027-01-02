// ============================================================
// Критический удар — Empire of Safavids
// ============================================================
// При атаке есть шанс нанести критический удар с повышенным уроном.
// Шанс зависит от характеристик, оружия и баффов.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер применяет урон, клиент рисует эффект.

export interface CritConfig {
  /** Базовый шанс крита (0-1) */
  baseChance: number;
  /** Множитель крита */
  multiplier: number;
  /** Бонус от ловкости */
  agilityBonus: number;
  /** Бонус от оружия */
  weaponBonus: number;
}

export const DEFAULT_CRIT_CONFIG: CritConfig = {
  baseChance: 0.05,      // 5% базовый шанс
  multiplier: 1.5,       // x1.5 урон
  agilityBonus: 0.002,   // +0.2% за единицу ловкости
  weaponBonus: 0.05,     // +5% от оружия
};

/**
 * Рассчитать шанс критического удара.
 */
export function critChance(config: CritConfig, agility: number, weaponCritBonus: number = 0): number {
  const chance = config.baseChance
    + agility * config.agilityBonus
    + config.weaponBonus
    + weaponCritBonus;
  return Math.min(0.5, Math.max(0, chance)); // Макс 50%
}

/**
 * Рассчитать множитель урона при крите.
 */
export function critMultiplier(config: CritConfig): number {
  return config.multiplier;
}

/**
 * Проверить, является ли удар критическим.
 */
export function isCriticalHit(chance: number): boolean {
  return Math.random() < chance;
}

/**
 * Рассчитать итоговый урон с учётом крита.
 */
export function calculateDamage(
  baseDamage: number,
  chance: number,
  multiplier: number,
): { damage: number; isCrit: boolean } {
  const isCrit = isCriticalHit(chance);
  const damage = isCrit ? Math.round(baseDamage * multiplier) : baseDamage;
  return { damage, isCrit };
}

/**
 * Бонус к шансу крита от баффов.
 */
export function critBuffBonus(buffType: string): number {
  switch (buffType) {
    case 'critical_focus': return 0.10;  // +10%
    case 'berserker': return 0.15;        // +15%
    case 'precision': return 0.08;        // +8%
    default: return 0;
  }
}

/**
 * Описание критического удара для UI.
 */
export function critDesc(isCrit: boolean, multiplier: number): string {
  if (isCrit) return `Критический удар! x${multiplier}`;
  return 'Обычный удар';
}