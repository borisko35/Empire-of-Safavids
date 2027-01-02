// ============================================================
// Качество крафта — Empire of Safavids
// ============================================================
// Предметы, созданные крафтом, могут иметь разное качество:
// от обычного до легендарного. Качество зависит от навыка
// крафтера, материалов и удачи.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер определяет качество, клиент рисует цвет.

export type CraftQuality = 'poor' | 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface QualityModifier {
  /** Множитель характеристик */
  statMultiplier: number;
  /** Множитель цены */
  priceMultiplier: number;
  /** Шанс выпадения (0-1) */
  chance: number;
  /** Цвет для UI */
  color: string;
  /** Описание */
  descRu: string;
}

export const QUALITY_MODIFIERS: Record<CraftQuality, QualityModifier> = {
  poor:      { statMultiplier: 0.8,  priceMultiplier: 0.5,  chance: 0.15, color: '#9d9d9d', descRu: 'Плохое — ниже нормы' },
  common:    { statMultiplier: 1.0,  priceMultiplier: 1.0,  chance: 0.40, color: '#ffffff', descRu: 'Обычное' },
  uncommon:  { statMultiplier: 1.15, priceMultiplier: 1.5,  chance: 0.25, color: '#1eff00', descRu: 'Необычное' },
  rare:      { statMultiplier: 1.35, priceMultiplier: 3.0,  chance: 0.12, color: '#0070dd', descRu: 'Редкое' },
  epic:      { statMultiplier: 1.6,  priceMultiplier: 8.0,  chance: 0.06, color: '#a335ee', descRu: 'Эпическое' },
  legendary: { statMultiplier: 2.0,  priceMultiplier: 20.0, chance: 0.02, color: '#ff8000', descRu: 'Легендарное' },
};

export interface CraftAttempt {
  /** Уровень навыка крафтера (1-100) */
  skillLevel: number;
  /** Качество материалов (0-100) */
  materialQuality: number;
  /** Бонус удачи (0-1) */
  luckBonus: number;
}

/**
 * Рассчитать итоговое качество крафта.
 * Формула: базовый шанс + бонус от навыка + бонус от материалов + удача.
 */
export function rollCraftQuality(attempt: CraftAttempt): CraftQuality {
  const { skillLevel, materialQuality, luckBonus } = attempt;

  // Базовый шанс на каждое качество
  const baseChances: Record<CraftQuality, number> = {
    poor: 0.15,
    common: 0.40,
    uncommon: 0.25,
    rare: 0.12,
    epic: 0.06,
    legendary: 0.02,
  };

  // Бонус от навыка: +1% за уровень (макс +50%)
  const skillBonus = Math.min(0.5, skillLevel / 100 * 0.5);

  // Бонус от материалов: +0.5% за качество материала
  const materialBonus = materialQuality / 100 * 0.3;

  // Бросок
  const roll = Math.random();

  // Определяем качество по накопленным шансам
  let cumulative = 0;
  const qualities: CraftQuality[] = ['legendary', 'epic', 'rare', 'uncommon', 'common', 'poor'];

  for (const q of qualities) {
    cumulative += baseChances[q] * (1 + skillBonus + materialBonus + luckBonus);
    if (roll < cumulative) return q;
  }

  return 'common';
}

/**
 * Рассчитать множитель характеристик для качества.
 */
export function qualityStatMultiplier(quality: CraftQuality): number {
  return QUALITY_MODIFIERS[quality].statMultiplier;
}

/**
 * Рассчитать цену предмета с учётом качества.
 */
export function qualityPrice(basePrice: number, quality: CraftQuality): number {
  return Math.round(basePrice * QUALITY_MODIFIERS[quality].priceMultiplier);
}

/**
 * Получить цвет качества для UI.
 */
export function qualityColor(quality: CraftQuality): string {
  return QUALITY_MODIFIERS[quality].color;
}

/**
 * Проверить, является ли качество высоким (редкое и выше).
 */
export function isHighQuality(quality: CraftQuality): boolean {
  return quality === 'rare' || quality === 'epic' || quality === 'legendary';
}