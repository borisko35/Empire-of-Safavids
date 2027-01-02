import {
  eventById,
  eventsForNpcType,
  eventList,
} from '../../../shared/npcEventSystem';

describe('npc event system', () => {
  it('eventById returns event', () => {
    const e = eventById('festival');
    expect(e).not.toBeNull();
    expect(e?.type).toBe('festival');
  });

  it('eventsForNpcType returns events', () => {
    const events = eventsForNpcType('merchant');
    expect(events.length).toBeGreaterThan(0);
  });

  it('eventList returns all types', () => {
    expect(eventList().length).toBe(6);
  });
});
