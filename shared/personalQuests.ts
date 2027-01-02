// ============================================================
// Уникальные личные квесты — Empire of Safavids
// ============================================================
// Генерация личных квестов на основе привычек игрока.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правильа обязана быть одинаковой на сервере
// и клиенте: генерация квеста зависит только от входных данных.

export type QuestType = 'kill' | 'collect' | 'explore' | 'talk' | 'craft';

export interface PersonalQuest {
  id: string;
  type: QuestType;
  titleRu: string;
  descriptionRu: string;
  target: number;
  reward: { gold: number; exp: number };
  difficulty: number; // 1-5
}

export interface PlayerHabits {
  /** Сколько монстров убил за последнюю сессию */
  kills: number;
  /** Сколько предметов собрал */
  itemsCollected: number;
  /** Сколько зон посетил */
  zonesExplored: number;
  /** Сколько NPC пообщался */
  npcsTalked: number;
  /** Сколько предметов скрафтил */
  itemsCrafted: number;
}

/** Генерирует личный квест на основе привычек игрока. */
export function generatePersonalQuest(habits: PlayerHabits, level: number): PersonalQuest {
  // Выбираем тип на основе максимальной активности
  let type: QuestType = 'kill';
  let max = habits.kills;
  if (habits.itemsCollected > max) { type = 'collect'; max = habits.itemsCollected; }
  if (habits.zonesExplored > max) { type = 'explore'; max = habits.zonesExplored; }
  if (habits.npcsTalked > max) { type = 'talk'; max = habits.npcsTalked; }
  if (habits.itemsCrafted > max) { type = 'craft'; max = habits.itemsCrafted; }

  const target = Math.max(1, Math.floor(max * 0.5 + level * 0.2));
  const difficulty = Math.min(5, Math.max(1, Math.floor(level / 20)));
  const reward = {
    gold: 10 * level * difficulty,
    exp: 50 * level * difficulty,
  };

  const titles: Record<QuestType, string> = {
    kill: 'Охотник',
    collect: 'Собиратель',
    explore: 'Исследователь',
    talk: 'Болтун',
    craft: 'Ремесленник',
  };

  return {
    id: `personal_${type}_${Date.now()}`,
    type,
    titleRu: titles[type],
    descriptionRu: `Выполните ${target} действий`,
    target,
    reward,
    difficulty,
  };
}

export function questTypeList(): QuestType[] {
  return ['kill', 'collect', 'explore', 'talk', 'craft'];
}

export function isQuestComplete(quest: PersonalQuest, progress: number): boolean {
  return progress >= quest.target;
}
