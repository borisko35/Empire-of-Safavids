import { generatePersonalQuest, questTypeList, isQuestComplete } from '../../../shared/personalQuests';

describe('shared personal quests', () => {
  it('generates a quest with correct structure', () => {
    const habits = {
      kills: 100,
      itemsCollected: 10,
      zonesExplored: 20,
      npcsTalked: 5,
      itemsCrafted: 2,
    };
    const quest = generatePersonalQuest(habits, 20);
    expect(quest).toHaveProperty('id');
    expect(quest).toHaveProperty('type');
    expect(quest).toHaveProperty('titleRu');
    expect(quest).toHaveProperty('descriptionRu');
    expect(quest).toHaveProperty('target');
    expect(quest).toHaveProperty('reward');
    expect(quest).toHaveProperty('difficulty');
  });

  it('chooses quest type based on highest habit', () => {
    const habits = { kills: 5, itemsCollected: 50, zonesExplored: 10, npcsTalked: 3, itemsCrafted: 1 };
    const quest = generatePersonalQuest(habits, 10);
    expect(quest.type).toBe('collect');
  });

  it('quest target scales with level', () => {
    const habits = { kills: 10, itemsCollected: 10, zonesExplored: 10, npcsTalked: 1, itemsCrafted: 1 };
    const q1 = generatePersonalQuest(habits, 10);
    const q2 = generatePersonalQuest(habits, 40);
    expect(q2.target).toBeGreaterThanOrEqual(q1.target);
  });

  it('reward scales with level and difficulty', () => {
    const habits = { kills: 10, itemsCollected: 10, zonesExplored: 10, npcsTalked: 10, itemsCrafted: 1 };
    const q = generatePersonalQuest(habits, 30);
    expect(q.reward.gold).toBeGreaterThan(0);
    expect(q.reward.exp).toBeGreaterThan(0);
  });

  it('returns correct quest type list', () => {
    expect(questTypeList().length).toBe(5);
    expect(questTypeList()).toContain('kill');
    expect(questTypeList()).toContain('collect');
    expect(questTypeList()).toContain('explore');
    expect(questTypeList()).toContain('talk');
    expect(questTypeList()).toContain('craft');
  });

  it('isQuestComplete returns true when progress >= target', () => {
    const quest = { target: 5 } as any;
    expect(isQuestComplete(quest, 5)).toBe(true);
    expect(isQuestComplete(quest, 4)).toBe(false);
  });
});
