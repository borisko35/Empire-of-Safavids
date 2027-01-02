import {
  defaultNeeds,
  updateNeeds,
  needsList,
} from '../../../shared/npcNeeds';

describe('npc needs', () => {
  it('defaultNeeds returns defaults', () => {
    const needs = defaultNeeds();
    expect(needs.hunger).toBe(50);
    expect(needs.rest).toBe(50);
    expect(needs.social).toBe(50);
  });

  it('updateNeeds increases hunger at noon', () => {
    const needs = defaultNeeds();
    const updated = updateNeeds(needs, 13);
    expect(updated.hunger).toBeGreaterThan(needs.hunger);
  });

  it('needsList returns all needs', () => {
    expect(needsList().length).toBe(3);
  });
});
