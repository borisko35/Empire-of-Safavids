// ============================================================
// Блок — Empire of Safavids
// ============================================================
// При блоке игрок снижает получаемый урон. Блок зависит от
// типа оружия/щита и характеристик.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер применяет снижение, клиент рисует анимацию.

export interface BlockConfig {
  /** Базовое снижение урона (0-1) */
  baseReduction: number;
  /** Бонус от выносливости */
  enduranceBonus: number;
  /** Бонус от щита */
  shieldBonus: number;
  /** Штраф от тяжёлого оружия */
  heavyWeaponPenalty: number;
  /** Максимальное снижение */
  maxReduction: number;
}

export const DEFAULT_BLOCK_CONFIG: BlockConfig = {
  baseReduction: 0.4,       // 40% базовое снижение
  enduranceBonus: 0.002,    // +0.2% за единицу выносливости
  shieldBonus: 0.2,         // +20% от щита
  heavyWeaponPenalty: 0.1,  // -10% от тяжёлого оружия
  maxReduction: 0.8,        // Макс 80%
};

/**
 * Рассчитать снижение урона при блоке.
 */
export function blockReduction(
  config: BlockConfig,
  endurance: number,
  hasShield: boolean,
  isHeavyWeapon: boolean,
): number {
  let reduction = config.baseReduction + endurance * config.enduranceBonus;

  if (hasShield) reduction += config.shieldBonus;
  if (isHeavyWeapon) reduction -= config.heavyWeaponPenalty;

  return Math.min(config.maxReduction, Math.max(0, reduction));
}

/**
 * Рассчитать урон после блока.
 */
export function blockedDamage(baseDamage: number, reduction: number): number {
  return Math.round(baseDamage * (1 - reduction));
}

/**
 * Проверить, выдержал ли блок (не пробит).
 */
export function blockHeld(damage: number, reduction: number, blockStamina: number): boolean {
  const actualDamage = blockedDamage(damage, reduction);
  return actualDamage <= blockStamina;
}

/**
 * Рассчитать расход выносливости при блоке.
 */
export function blockStaminaCost(damage: number, reduction: number): number {
  return Math.round(damage * (1 - reduction) * 0.5);
}

/**
 * Бонус к блоку от баффов.
 */
export function blockBuffBonus(buffType: string): number {
  switch (buffType) {
    case 'iron_will': return 0.15;    // +15%
    case 'shield_wall': return 0.25;   // +25%
    case 'defender': return 0.10;      // +10%
    default: return 0;
  }
}

/**
 * Описание блока для UI.
 */
export function blockDesc(reduction: number): string {
  return `Блок: снижение урона на ${Math.round(reduction * 100)}%`;
}