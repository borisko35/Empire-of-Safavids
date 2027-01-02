import {
  clothingForOccupation,
  clothingList,
} from '../../../shared/npcClothing';

describe('npc clothing', () => {
  it('child gets child clothes', () => {
    const c = clothingForOccupation('student', 'child');
    expect(c.type).toBe('child_clothes');
  });

  it('guard gets armor', () => {
    const c = clothingForOccupation('guard', 'male');
    expect(c.type).toBe('armor');
  });

  it('female gets dress', () => {
    const c = clothingForOccupation('merchant', 'female');
    expect(c.type).toBe('dress');
  });

  it('scholar gets robe', () => {
    const c = clothingForOccupation('scholar', 'male');
    expect(c.type).toBe('robe');
  });

  it('clothingList returns all types', () => {
    expect(clothingList().length).toBe(5);
  });
});
