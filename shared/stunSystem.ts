// ============================================================
// Оглушение — Empire of Safavids
// ============================================================
// Оглушение временно лишает цель возможности действовать.
// Может быть вызвано парированием, ударами в спину и навыками.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер применяет эффект, клиент рисует анимацию.

export interface StunConfig {
  /** Базовая длительность оглушения (мс) */
  baseDuration: number;
  /** Множитель от силы */
  strengthMultiplier: number;
  /** Снижение длительности при высокой выносливости */
  enduranceReduction: number;
  /** Максимальная длительность */
  maxDuration: number;
}

export const DEFAULT_STUN_CONFIG: StunConfig = {
  baseDuration: 800,          // 800мс базовое
  strengthMultiplier: 0.05,  // +5% за единицу силы
  enduranceReduction: 0.003,  // -0.3% за единицу выносливости
  maxDuration: 3000,         // Макс 3 сек
};

/**
 * Рассчитать длительность оглушения.
 */
export function stunDuration(
  config: StunConfig,
  strength: number,
  targetEndurance: number,
): number {
  const duration = config.baseDuration
    * (1 + strength * config.strengthMultiplier)
    * (1 - targetEndurance * config.enduranceReduction);

  return Math.min(config.maxDuration, Math.max(0, Math.round(duration)));
}

/**
 * Проверить, оглушена ли цель.
 */
export function isStunned(stunEndTime: number, currentTime: number): boolean {
  return currentTime < stunEndTime;
}

/**
 * Рассчитать оставшееся время оглушения.
 */
export function remainingStunTime(stunEndTime: number, currentTime: number): number {
  return Math.max(0, stunEndTime - currentTime);
}

/**
 * Бонус к длительности оглушения от навыков.
 */
export function stunSkillBonus(skillId: string): number {
  switch (skillId) {
    case 'stun_strike': return 1.5;      // x1.5
    case 'shield_bash': return 1.2;      // x1.2
    case 'headbutt': return 2.0;         // x2.0
    default: return 1.0;
  }
}

/**
 * Шанс оглушения от атаки.
 */
export function stunChance(
  baseChance: number,
  strength: number,
  targetEndurance: number,
): number {
  const chance = baseChance + strength * 0.002 - targetEndurance * 0.001;
  return Math.min(0.5, Math.max(0, chance));
}

/**
 * Проверить, оглушит ли атака.
 */
export function willStun(chance: number): boolean {
  return Math.random() < chance;
}

/**
 * Описание оглушения для UI.
 */
export function stunDesc(duration: number): string {
  if (duration <= 0) return 'Не оглушён';
  return `Оглушён на ${Math.round(duration / 1000 * 10) / 10}с`;
}