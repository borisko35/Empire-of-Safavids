import {
  movementSpeed,
  canMove,
  movementList,
} from '../../../shared/npcMovement';

describe('npc movement', () => {
  it('movementSpeed increases for children', () => {
    expect(movementSpeed(1, true)).toBeCloseTo(1.2);
    expect(movementSpeed(1, false)).toBe(1);
  });

  it('canMove returns true during day', () => {
    expect(canMove(10)).toBe(true);
    expect(canMove(23)).toBe(false);
  });

  it('movementList returns list', () => {
    expect(movementList().length).toBe(3);
  });
});
