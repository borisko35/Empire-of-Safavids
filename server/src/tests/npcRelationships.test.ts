import {
  createRelation,
  updateStrength,
  isFriends,
  isEnemies,
  relationList,
} from '../../../shared/npcRelationships';

describe('npc relationships', () => {
  it('createRelation creates relation', () => {
    const r = createRelation('n1', 'n2', 'friend');
    expect(r.npcId1).toBe('n1');
    expect(r.npcId2).toBe('n2');
    expect(r.type).toBe('friend');
    expect(r.strength).toBe(50);
  });

  it('updateStrength changes strength', () => {
    const r = createRelation('n1', 'n2', 'friend');
    const updated = updateStrength(r, 30);
    expect(updated.strength).toBe(80);
  });

  it('isFriends returns true when strong friendship', () => {
    const r = createRelation('n1', 'n2', 'friend');
    const strong = updateStrength(r, 30);
    expect(isFriends(strong)).toBe(true);
  });

  it('isEnemies returns true when strong enmity', () => {
    const r = createRelation('n1', 'n2', 'enemy');
    const strong = updateStrength(r, 30);
    expect(isEnemies(strong)).toBe(true);
  });

  it('relationList returns all types', () => {
    expect(relationList().length).toBe(4);
  });
});
