// ============================================================
// Парирование — Empire of Safavids
// ============================================================
// Парирование — это точный блок в начале атаки противника,
// который не только снижает урон, но и наносит урон атакующему.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер применяет эффект, клиент рисует анимацию.

export interface ParryConfig {
  /** Окно парирования (мс) */
  windowMs: number;
  /** Множитель урона при парировании */
  damageMultiplier: number;
  /** Шанс успеха */
  baseChance: number;
  /** Бонус от ловкости */
  agilityBonus: number;
  /** Время восстановления после парирования (мс) */
  recoveryMs: number;
}

export const DEFAULT_PARRY_CONFIG: ParryConfig = {
  windowMs: 260,          // 260мс окно
  damageMultiplier: 0.35, // 35% урона обратно
  baseChance: 0.3,        // 30% базовый шанс
  agilityBonus: 0.005,    // +0.5% за единицу ловкости
  recoveryMs: 500,        // 500мс восстановление
};

/**
 * Проверить, попал ли парирование в окно.
 */
export function isParryWindow(timing: number, windowMs: number): boolean {
  return timing >= 0 && timing <= windowMs;
}

/**
 * Рассчитать шанс успешного парирования.
 */
export function parryChance(config: ParryConfig, agility: number): number {
  const chance = config.baseChance + agility * config.agilityBonus;
  return Math.min(0.7, Math.max(0, chance)); // Макс 70%
}

/**
 * Проверить, успешно ли парировано.
 */
export function isParried(chance: number): boolean {
  return Math.random() < chance;
}

/**
 * Рассчитать урон при парировании.
 */
export function parryDamage(incomingDamage: number, multiplier: number): number {
  return Math.round(incomingDamage * multiplier);
}

/**
 * Рассчитать результат парирования.
 */
export function resolveParry(
  incomingDamage: number,
  timing: number,
  config: ParryConfig,
  agility: number,
): { parried: boolean; damageTaken: number; damageDealt: number } {
  if (!isParryWindow(timing, config.windowMs)) {
    return { parried: false, damageTaken: incomingDamage, damageDealt: 0 };
  }

  const chance = parryChance(config, agility);
  if (isParried(chance)) {
    const dealt = parryDamage(incomingDamage, config.damageMultiplier);
    return { parried: true, damageTaken: 0, damageDealt: dealt };
  }

  return { parried: false, damageTaken: incomingDamage, damageDealt: 0 };
}

/**
 * Бонус к парированию от баффов.
 */
export function parryBuffBonus(buffType: string): number {
  switch (buffType) {
    case 'parry_master': return 0.15;   // +15%
    case 'reflexes': return 0.10;       // +10%
    case 'counter_stance': return 0.20; // +20%
    default: return 0;
  }
}

/**
 * Описание парирования для UI.
 */
export function parryDesc(parried: boolean): string {
  if (parried) return 'Парирование! Контратака!';
  return 'Не удалось парировать';
}