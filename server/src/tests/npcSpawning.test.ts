import {
  spawnNpc,
  spawnList,
} from '../../../shared/npcSpawning';

describe('npc spawning', () => {
  it('spawnNpc creates npc', () => {
    const npc = spawnNpc('n1', 'Хасан', 'child', 8, 'student', 'home1');
    expect(npc.id).toBe('n1');
    expect(npc.nameRu).toBe('Хасан');
    expect(npc.gender).toBe('child');
    expect(npc.age).toBe(8);
  });

  it('spawnList returns list', () => {
    expect(spawnList().length).toBeGreaterThan(0);
  });
});
