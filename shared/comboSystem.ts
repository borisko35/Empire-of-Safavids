// ============================================================
// Комбо — Empire of Safavids
// ============================================================
// Комбо — цепочка ударов, где каждый следующий удар сильнее.
// 3-й удар наносит x1.5 урона. Комбо сбрасывается при промахе
// или задержке.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер применяет урон, клиент рисует анимацию.

export interface ComboConfig {
  /** Максимальное количество ударов в комбо */
  maxHits: number;
  /** Время между ударами для продолжения комбо (мс) */
  windowMs: number;
  /** Множители урона по номеру удара */
  multipliers: number[];
  /** Сброс комбо при промахе */
  resetOnMiss: boolean;
  /** Сброс комбо при блоке */
  resetOnBlock: boolean;
}

export const DEFAULT_COMBO_CONFIG: ComboConfig = {
  maxHits: 3,
  windowMs: 1500,           // 1.5 сек между ударами
  multipliers: [1.0, 1.1, 1.5], // 1-й x1, 2-й x1.1, 3-й x1.5
  resetOnMiss: true,
  resetOnBlock: false,
};

export interface ComboState {
  /** Текущее количество ударов в комбо */
  hits: number;
  /** Время последнего удара */
  lastHitTime: number;
  /** Общий урон комбо */
  totalDamage: number;
  /** Активно ли комбо */
  active: boolean;
}

/**
 * Создать начальное состояние комбо.
 */
export function createComboState(): ComboState {
  return {
    hits: 0,
    lastHitTime: 0,
    totalDamage: 0,
    active: false,
  };
}

/**
 * Обновить комбо при ударе.
 */
export function registerHit(
  state: ComboState,
  damage: number,
  currentTime: number,
  config: ComboConfig = DEFAULT_COMBO_CONFIG,
): ComboState {
  // Проверяем, не истекло ли время комбо
  if (state.active && (currentTime - state.lastHitTime) > config.windowMs) {
    // Время истекло — сбрасываем
    state = createComboState();
  }

  // Увеличиваем счётчик
  const newHits = Math.min(state.hits + 1, config.maxHits);

  // Получаем множитель для текущего удара
  const multiplier = config.multipliers[newHits - 1] || 1.0;
  const actualDamage = Math.round(damage * multiplier);

  return {
    hits: newHits,
    lastHitTime: currentTime,
    totalDamage: state.totalDamage + actualDamage,
    active: true,
  };
}

/**
 * Рассчитать урон с учётом комбо.
 */
export function comboDamage(
  baseDamage: number,
  hitNumber: number,
  config: ComboConfig = DEFAULT_COMBO_CONFIG,
): number {
  const multiplier = config.multipliers[hitNumber - 1] || 1.0;
  return Math.round(baseDamage * multiplier);
}

/**
 * Проверить, активно ли комбо.
 */
export function isComboActive(state: ComboState, currentTime: number, config: ComboConfig = DEFAULT_COMBO_CONFIG): boolean {
  if (!state.active) return false;
  return (currentTime - state.lastHitTime) <= config.windowMs;
}

/**
 * Сбросить комбо.
 */
export function resetCombo(): ComboState {
  return createComboState();
}

/**
 * Проверить, завершено ли комбо (достигнут максимум).
 */
export function isComboComplete(state: ComboState, config: ComboConfig = DEFAULT_COMBO_CONFIG): boolean {
  return state.hits >= config.maxHits;
}

/**
 * Бонус к комбо от навыков.
 */
export function comboSkillBonus(skillId: string): number {
  switch (skillId) {
    case 'combo_master': return 0.2;    // +20% к множителю
    case 'chain_attack': return 0.15;   // +15%
    case 'fury': return 0.25;           // +25%
    default: return 0;
  }
}

/**
 * Описание комбо для UI.
 */
export function comboDesc(hits: number, totalDamage: number): string {
  if (hits === 0) return 'Нет комбо';
  return `Комбо x${hits}! Урон: ${totalDamage}`;
}