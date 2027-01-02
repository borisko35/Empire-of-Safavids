import {
  randomName,
  namePool,
  nameList,
} from '../../../shared/npcNameGenerator';

describe('npc name generator', () => {
  it('randomName returns male name', () => {
    const name = randomName('male', () => 0.5);
    expect(typeof name).toBe('string');
    expect(name.length).toBeGreaterThan(0);
  });

  it('randomName returns female name', () => {
    const name = randomName('female', () => 0.5);
    expect(typeof name).toBe('string');
  });

  it('namePool returns non-empty array', () => {
    expect(namePool('male').length).toBeGreaterThan(0);
    expect(namePool('female').length).toBeGreaterThan(0);
  });

  it('nameList returns combined list', () => {
    expect(nameList().length).toBeGreaterThan(0);
  });
});
