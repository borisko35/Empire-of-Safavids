// ============================================================
// Уклонение — Empire of Safavids
// ============================================================
// При атаке есть шанс уклониться от удара. Уклонение зависит
// от ловкости, оружия и состояния (приседание, бег).
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер проверяет попадание, клиент рисует анимацию.

export interface DodgeConfig {
  /** Базовый шанс уклонения (0-1) */
  baseChance: number;
  /** Бонус от ловкости */
  agilityBonus: number;
  /** Бонус от приседания */
  crouchBonus: number;
  /** Штраф от бега */
  sprintPenalty: number;
  /** Максимальный шанс */
  maxChance: number;
}

export const DEFAULT_DODGE_CONFIG: DodgeConfig = {
  baseChance: 0.05,      // 5% базовый шанс
  agilityBonus: 0.003,   // +0.3% за единицу ловкости
  crouchBonus: 0.10,     // +10% при приседании
  sprintPenalty: 0.05,   // -5% при беге
  maxChance: 0.40,       // Макс 40%
};

/**
 * Рассчитать шанс уклонения.
 */
export function dodgeChance(
  config: DodgeConfig,
  agility: number,
  isCrouching: boolean,
  isSprinting: boolean,
): number {
  let chance = config.baseChance + agility * config.agilityBonus;

  if (isCrouching) chance += config.crouchBonus;
  if (isSprinting) chance -= config.sprintPenalty;

  return Math.min(config.maxChance, Math.max(0, chance));
}

/**
 * Проверить, уклонился ли игрок.
 */
export function isDodged(chance: number): boolean {
  return Math.random() < chance;
}

/**
 * Рассчитать результат атаки с учётом уклонения.
 */
export function resolveAttack(
  baseDamage: number,
  dodgeChanceValue: number,
): { hit: boolean; damage: number } {
  if (isDodged(dodgeChanceValue)) {
    return { hit: false, damage: 0 };
  }
  return { hit: true, damage: baseDamage };
}

/**
 * Бонус к уклонению от баффов.
 */
export function dodgeBuffBonus(buffType: string): number {
  switch (buffType) {
    case 'evasion': return 0.15;      // +15%
    case 'wind_step': return 0.10;     // +10%
    case 'shadow_form': return 0.25;   // +25%
    default: return 0;
  }
}

/**
 * Штраф к уклонению от дебаффов.
 */
export function dodgeDebuffPenalty(debuffType: string): number {
  switch (debuffType) {
    case 'slowed': return 0.10;       // -10%
    case 'rooted': return 0.30;       // -30%
    case 'stunned': return 1.0;       // -100% (полностью)
    default: return 0;
  }
}

/**
 * Описание результата для UI.
 */
export function dodgeDesc(isDodged: boolean): string {
  if (isDodged) return 'Уклонение!';
  return 'Попадание';
}