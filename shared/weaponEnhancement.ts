// ============================================================
// Заточка оружия — Empire of Safavids
// ============================================================
// Оружие можно заточить от +0 до +20. Каждый уровень заточки
// увеличивает урон и даёт бонусы. При неудаче заточка может
// снизиться или сломаться.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер применяет бонусы, клиент рисует уровень.

export interface EnhancementLevel {
  /** Уровень заточки */
  level: number;
  /** Множитель урона */
  damageMultiplier: number;
  /** Шанс успеха заточки (0-1) */
  successChance: number;
  /** Шанс понижения при неудаче (0-1) */
  downgradeChance: number;
  /** Шанс сломать при неудаче (0-1) */
  breakChance: number;
  /** Описание */
  descRu: string;
}

export const ENHANCEMENT_LEVELS: readonly EnhancementLevel[] = [
  { level: 0, damageMultiplier: 1.0, successChance: 1.0, downgradeChance: 0, breakChance: 0, descRu: 'Без заточки' },
  { level: 1, damageMultiplier: 1.05, successChance: 0.9, downgradeChance: 0, breakChance: 0, descRu: '+1' },
  { level: 2, damageMultiplier: 1.1, successChance: 0.85, downgradeChance: 0, breakChance: 0, descRu: '+2' },
  { level: 3, damageMultiplier: 1.15, successChance: 0.8, downgradeChance: 0, breakChance: 0, descRu: '+3' },
  { level: 4, damageMultiplier: 1.2, successChance: 0.75, downgradeChance: 0.1, breakChance: 0, descRu: '+4' },
  { level: 5, damageMultiplier: 1.25, successChance: 0.7, downgradeChance: 0.15, breakChance: 0, descRu: '+5' },
  { level: 6, damageMultiplier: 1.3, successChance: 0.65, downgradeChance: 0.2, breakChance: 0, descRu: '+6' },
  { level: 7, damageMultiplier: 1.35, successChance: 0.6, downgradeChance: 0.25, breakChance: 0.05, descRu: '+7' },
  { level: 8, damageMultiplier: 1.4, successChance: 0.55, downgradeChance: 0.3, breakChance: 0.05, descRu: '+8' },
  { level: 9, damageMultiplier: 1.45, successChance: 0.5, downgradeChance: 0.35, breakChance: 0.1, descRu: '+9' },
  { level: 10, damageMultiplier: 1.5, successChance: 0.45, downgradeChance: 0.4, breakChance: 0.1, descRu: '+10' },
  { level: 11, damageMultiplier: 1.55, successChance: 0.4, downgradeChance: 0.45, breakChance: 0.15, descRu: '+11' },
  { level: 12, damageMultiplier: 1.6, successChance: 0.35, downgradeChance: 0.5, breakChance: 0.15, descRu: '+12' },
  { level: 13, damageMultiplier: 1.65, successChance: 0.3, downgradeChance: 0.5, breakChance: 0.2, descRu: '+13' },
  { level: 14, damageMultiplier: 1.7, successChance: 0.25, downgradeChance: 0.5, breakChance: 0.2, descRu: '+14' },
  { level: 15, damageMultiplier: 1.75, successChance: 0.2, downgradeChance: 0.5, breakChance: 0.25, descRu: '+15' },
  { level: 16, damageMultiplier: 1.8, successChance: 0.15, downgradeChance: 0.5, breakChance: 0.25, descRu: '+16' },
  { level: 17, damageMultiplier: 1.85, successChance: 0.1, downgradeChance: 0.5, breakChance: 0.3, descRu: '+17' },
  { level: 18, damageMultiplier: 1.9, successChance: 0.08, downgradeChance: 0.5, breakChance: 0.3, descRu: '+18' },
  { level: 19, damageMultiplier: 1.95, successChance: 0.05, downgradeChance: 0.5, breakChance: 0.35, descRu: '+19' },
  { level: 20, damageMultiplier: 2.0, successChance: 0.03, downgradeChance: 0.5, breakChance: 0.35, descRu: '+20' },
];

export type EnhancementResult = 'success' | 'fail' | 'downgrade' | 'break';

export function enhancementLevelByValue(level: number): EnhancementLevel | null {
  return ENHANCEMENT_LEVELS.find((e) => e.level === level) ?? null;
}

export function maxEnhancementLevel(): number {
  return ENHANCEMENT_LEVELS[ENHANCEMENT_LEVELS.length - 1].level;
}

export function enhancementDamageMultiplier(level: number): number {
  const info = enhancementLevelByValue(level);
  return info ? info.damageMultiplier : 1.0;
}

export function attemptEnhancement(
  currentLevel: number,
  useProtection: boolean = false,
): { result: EnhancementResult; newLevel: number } {
  const info = enhancementLevelByValue(currentLevel);
  if (!info || currentLevel >= maxEnhancementLevel()) {
    return { result: 'fail', newLevel: currentLevel };
  }

  const roll = Math.random();

  if (roll < info.successChance) {
    return { result: 'success', newLevel: currentLevel + 1 };
  }

  // Неудача
  if (!useProtection) {
    if (roll < info.successChance + info.breakChance) {
      return { result: 'break', newLevel: 0 };
    }
    if (roll < info.successChance + info.breakChance + info.downgradeChance) {
      return { result: 'downgrade', newLevel: Math.max(0, currentLevel - 1) };
    }
  }

  return { result: 'fail', newLevel: currentLevel };
}

export function enhancementDesc(level: number): string {
  const info = enhancementLevelByValue(level);
  if (!info) return 'Неизвестный уровень';
  return `${info.descRu} (x${info.damageMultiplier})`;
}