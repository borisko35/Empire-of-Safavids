import {
  createHouse,
  addOccupant,
  removeOccupant,
  isFull,
  housingList,
} from '../../../shared/npcHousingSystem';

describe('npc housing system', () => {
  it('createHouse creates house', () => {
    const house = createHouse('h1', 'house', 4, 'tehran');
    expect(house.id).toBe('h1');
    expect(house.type).toBe('house');
    expect(house.capacity).toBe(4);
    expect(house.occupants.length).toBe(0);
  });

  it('addOccupant adds npc', () => {
    const house = createHouse('h2', 'hut', 2, 'village');
    const updated = addOccupant(house, 'n1');
    expect(updated.occupants.length).toBe(1);
    expect(updated.occupants).toContain('n1');
  });

  it('addOccupant does not duplicate', () => {
    const house = createHouse('h3', 'hut', 2, 'village');
    const updated = addOccupant(addOccupant(house, 'n1'), 'n1');
    expect(updated.occupants.length).toBe(1);
  });

  it('addOccupant respects capacity', () => {
    const house = createHouse('h4', 'hut', 1, 'village');
    const full = addOccupant(house, 'n1');
    const over = addOccupant(full, 'n2');
    expect(over.occupants.length).toBe(1);
  });

  it('removeOccupant removes npc', () => {
    const house = createHouse('h5', 'house', 4, 'tehran');
    const withNpc = addOccupant(house, 'n1');
    const removed = removeOccupant(withNpc, 'n1');
    expect(removed.occupants.length).toBe(0);
  });

  it('isFull checks capacity', () => {
    const house = createHouse('h6', 'hut', 1, 'village');
    const full = addOccupant(house, 'n1');
    expect(isFull(full)).toBe(true);
    expect(isFull(house)).toBe(false);
  });

  it('housingList returns all types', () => {
    expect(housingList().length).toBe(4);
  });
});
