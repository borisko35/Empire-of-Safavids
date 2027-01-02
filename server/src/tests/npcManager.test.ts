import {
  createNpc,
  removeNpc,
  findNpc,
  npcList,
} from '../../../shared/npcManager';

describe('npc manager', () => {
  it('createNpc creates npc', () => {
    const npc = createNpc({
      id: 'n1',
      nameRu: 'Али',
      gender: 'male',
      age: 35,
      occupation: 'merchant',
      homeId: 'home1',
    });
    expect(npc.id).toBe('n1');
    expect(npc.nameRu).toBe('Али');
    expect(npc.gender).toBe('male');
    expect(npc.age).toBe(35);
    expect(npc.occupation).toBe('merchant');
  });

  it('removeNpc returns true', () => {
    expect(removeNpc('n1')).toBe(true);
  });

  it('findNpc returns null', () => {
    expect(findNpc('n1')).toBeNull();
  });

  it('npcList returns list', () => {
    expect(npcList().length).toBe(5);
  });
});
