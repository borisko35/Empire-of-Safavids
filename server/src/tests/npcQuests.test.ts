import {
  createQuest,
  completeQuest,
  questList,
} from '../../../shared/npcQuests';

describe('npc quests', () => {
  it('createQuest creates quest', () => {
    const quest = createQuest('q1', 'n1', 'delivery', 'Доставка', 'Доставить железо', { gold: 10, xp: 5 });
    expect(quest.id).toBe('q1');
    expect(quest.npcId).toBe('n1');
    expect(quest.type).toBe('delivery');
    expect(quest.completed).toBe(false);
  });

  it('completeQuest marks completed', () => {
    const quest = createQuest('q2', 'n2', 'gather', 'Сбор', 'Собрать травы', { gold: 5, xp: 3 });
    const done = completeQuest(quest);
    expect(done.completed).toBe(true);
  });

  it('questList returns all types', () => {
    expect(questList().length).toBe(4);
  });
});
