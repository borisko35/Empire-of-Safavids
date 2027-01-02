import {
  generateNpc,
} from '../../../shared/npcPopulation';
import {
  appearanceForNpc,
  clothingColorForOccupation,
  appearanceList,
} from '../../../shared/npcAppearance';

describe('npc appearance', () => {
  const child = generateNpc('c1', 'Хасан', 'child', 8, 'student', 'home1');
  const adult = generateNpc('a1', 'Али', 'male', 35, 'blacksmith', 'home1');
  const woman = generateNpc('w1', 'Фатима', 'female', 28, 'weaver', 'home2');

  it('appearanceForNpc returns descriptor', () => {
    const desc = appearanceForNpc(child);
    expect(desc).toHaveProperty('clothingColor');
    expect(desc).toHaveProperty('height');
    expect(desc).toHaveProperty('hasBeard');
    expect(desc).toHaveProperty('headwear');
  });

  it('child has cap or scarf', () => {
    const desc = appearanceForNpc(child);
    expect(['cap', 'scarf']).toContain(desc.headwear);
  });

  it('adult male has turban', () => {
    const desc = appearanceForNpc(adult);
    expect(desc.headwear).toBe('turban');
    expect(desc.hasBeard).toBe(true);
  });

  it('adult female has headscarf', () => {
    const desc = appearanceForNpc(woman);
    expect(desc.headwear).toBe('headscarf');
    expect(desc.hasBeard).toBe(false);
  });

  it('clothingColorForOccupation returns color', () => {
    const color = clothingColorForOccupation('guard');
    expect(typeof color).toBe('string');
    expect(color.startsWith('#')).toBe(true);
  });

  it('appearanceList returns categories', () => {
    expect(appearanceList().length).toBe(3);
  });
});
