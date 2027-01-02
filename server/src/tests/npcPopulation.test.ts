import {
  ageCategoryFromAge,
  isChild,
  isAdult,
  occupationsForGender,
  defaultSchedule,
  generateNpc,
  activityAtHour,
  npcPopulationList,
} from '../../../shared/npcPopulation';

describe('npc population', () => {
  it('ageCategoryFromAge returns correct category', () => {
    expect(ageCategoryFromAge(1)).toBe('infant');
    expect(ageCategoryFromAge(8)).toBe('child');
    expect(ageCategoryFromAge(15)).toBe('teen');
    expect(ageCategoryFromAge(30)).toBe('adult');
    expect(ageCategoryFromAge(70)).toBe('elder');
  });

  it('isChild and isAdult work correctly', () => {
    const child = generateNpc('c1', 'Хасан', 'child', 8, 'student', 'home1');
    const adult = generateNpc('a1', 'Али', 'male', 35, 'blacksmith', 'home1');
    expect(isChild(child)).toBe(true);
    expect(isAdult(child)).toBe(false);
    expect(isChild(adult)).toBe(false);
    expect(isAdult(adult)).toBe(true);
  });

  it('occupationsForGender returns non-empty arrays', () => {
    const maleOccs = occupationsForGender('male', 'adult');
    const femaleOccs = occupationsForGender('female', 'adult');
    const childOccs = occupationsForGender('child', 'child');
    expect(maleOccs.length).toBeGreaterThan(0);
    expect(femaleOccs.length).toBeGreaterThan(0);
    expect(childOccs.length).toBeGreaterThan(0);
  });

  it('defaultSchedule returns entries', () => {
    const sched = defaultSchedule('merchant', 'adult');
    expect(sched.length).toBeGreaterThan(0);
  });

  it('generateNpc creates valid NPC', () => {
    const npc = generateNpc('n1', 'Фатима', 'female', 28, 'weaver', 'home2');
    expect(npc.id).toBe('n1');
    expect(npc.nameRu).toBe('Фатима');
    expect(npc.gender).toBe('female');
    expect(npc.age).toBe(28);
    expect(npc.ageCategory).toBe('adult');
    expect(npc.occupation).toBe('weaver');
    expect(npc.homeId).toBe('home2');
    expect(npc.schedule.length).toBeGreaterThan(0);
    expect(npc.appearance).toHaveProperty('clothingColor');
  });

  it('activityAtHour returns activity', () => {
    const npc = generateNpc('n2', 'Мухаммад', 'male', 65, 'elder', 'home3');
    const act = activityAtHour(npc, 10);
    expect(typeof act).toBe('string');
    expect(act.length).toBeGreaterThan(0);
  });

  it('npcPopulationList returns categories', () => {
    expect(npcPopulationList().length).toBe(3);
  });
});
