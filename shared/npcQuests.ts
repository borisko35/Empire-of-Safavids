// ============================================================
// Мирные задания NPC — Empire of Safavids
// ============================================================
// Генерация мирных заданий от NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: задания берутся из одного места.

export type QuestType = 'delivery' | 'gather' | 'talk' | 'craft';

export interface QuestReward {
  gold: number;
  xp: number;
}

export interface NpcQuest {
  id: string;
  npcId: string;
  type: QuestType;
  titleRu: string;
  descRu: string;
  reward: QuestReward;
  completed: boolean;
}

export function createQuest(id: string, npcId: string, type: QuestType, titleRu: string, descRu: string, reward: QuestReward): NpcQuest {
  return { id, npcId, type, titleRu, descRu, reward, completed: false };
}

export function completeQuest(quest: NpcQuest): NpcQuest {
  return { ...quest, completed: true };
}

export function questList(): QuestType[] {
  return ['delivery', 'gather', 'talk', 'craft'];
}
