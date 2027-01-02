// ============================================================
// Сложность квестов — Empire of Safavids
// ============================================================
// Квесты имеют уровни сложности, влияющие на награды и
// требования к уровню игрока.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер проверяет требования, клиент показывает.

export type QuestDifficulty = 'easy' | 'normal' | 'hard' | 'elite' | 'legendary';

export interface DifficultyModifier {
  /** Множитель опыта */
  expMultiplier: number;
  /** Множитель золота */
  goldMultiplier: number;
  /** Минимальный уровень игрока */
  minPlayerLevel: number;
  /** Множитель HP врагов */
  enemyHpMultiplier: number;
  /** Множитель урона врагов */
  enemyDamageMultiplier: number;
  /** Цвет для UI */
  color: string;
  /** Описание */
  descRu: string;
}

export const DIFFICULTY_MODIFIERS: Record<QuestDifficulty, DifficultyModifier> = {
  easy:      { expMultiplier: 0.8,  goldMultiplier: 0.8,  minPlayerLevel: 1,  enemyHpMultiplier: 0.8,  enemyDamageMultiplier: 0.8,  color: '#1eff00', descRu: 'Лёгкий — для новичков' },
  normal:    { expMultiplier: 1.0,  goldMultiplier: 1.0,  minPlayerLevel: 1,  enemyHpMultiplier: 1.0,  enemyDamageMultiplier: 1.0,  color: '#ffffff', descRu: 'Обычный' },
  hard:      { expMultiplier: 1.3,  goldMultiplier: 1.3,  minPlayerLevel: 10, enemyHpMultiplier: 1.5,  enemyDamageMultiplier: 1.3,  color: '#0070dd', descRu: 'Сложный — для опытных' },
  elite:     { expMultiplier: 1.6,  goldMultiplier: 1.6,  minPlayerLevel: 25, enemyHpMultiplier: 2.0,  enemyDamageMultiplier: 1.6,  color: '#a335ee', descRu: 'Элитный — для ветеранов' },
  legendary: { expMultiplier: 2.0,  goldMultiplier: 2.0,  minPlayerLevel: 50, enemyHpMultiplier: 3.0,  enemyDamageMultiplier: 2.0,  color: '#ff8000', descRu: 'Легендарный — для мастеров' },
};

export interface QuestDifficultyInfo {
  difficulty: QuestDifficulty;
  modifier: DifficultyModifier;
}

export function difficultyModifier(difficulty: QuestDifficulty): DifficultyModifier {
  return DIFFICULTY_MODIFIERS[difficulty];
}

export function canAcceptQuest(difficulty: QuestDifficulty, playerLevel: number): boolean {
  return playerLevel >= DIFFICULTY_MODIFIERS[difficulty].minPlayerLevel;
}

export function scaledReward(baseReward: number, difficulty: QuestDifficulty, type: 'exp' | 'gold'): number {
  const mod = DIFFICULTY_MODIFIERS[difficulty];
  const multiplier = type === 'exp' ? mod.expMultiplier : mod.goldMultiplier;
  return Math.round(baseReward * multiplier);
}

export function scaledEnemyHp(baseHp: number, difficulty: QuestDifficulty): number {
  return Math.round(baseHp * DIFFICULTY_MODIFIERS[difficulty].enemyHpMultiplier);
}

export function scaledEnemyDamage(baseDamage: number, difficulty: QuestDifficulty): number {
  return Math.round(baseDamage * DIFFICULTY_MODIFIERS[difficulty].enemyDamageMultiplier);
}

export function difficultyColor(difficulty: QuestDifficulty): string {
  return DIFFICULTY_MODIFIERS[difficulty].color;
}