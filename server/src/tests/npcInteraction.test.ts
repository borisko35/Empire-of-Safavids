import {
  generateNpc,
} from '../../../shared/npcPopulation';
import {
  canInteract,
  interactionList,
} from '../../../shared/npcInteraction';

describe('npc interaction', () => {
  const child = generateNpc('c1', 'Хасан', 'child', 8, 'student', 'home1');
  const merchant = generateNpc('m1', 'Али', 'male', 35, 'merchant', 'home1');

  it('child can talk and gift only', () => {
    expect(canInteract(child, 'talk')).toBe(true);
    expect(canInteract(child, 'gift')).toBe(true);
    expect(canInteract(child, 'trade')).toBe(false);
    expect(canInteract(child, 'quest')).toBe(false);
  });

  it('merchant can trade', () => {
    expect(canInteract(merchant, 'trade')).toBe(true);
  });

  it('merchant can talk and quest', () => {
    expect(canInteract(merchant, 'talk')).toBe(true);
    expect(canInteract(merchant, 'quest')).toBe(true);
  });

  it('interactionList returns all types', () => {
    expect(interactionList().length).toBe(4);
  });
});
