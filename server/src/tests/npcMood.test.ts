import {
  MOOD_MODIFIERS,
  MOOD_EVENTS,
  moodModifier,
  moodEventById,
  moodEventsForTrigger,
  priceForMood,
  expForMood,
} from '../../../shared/npcMood';

describe('NPC mood', () => {
  it('has all mood types', () => {
    const moods = Object.keys(MOOD_MODIFIERS);
    expect(moods.length).toBe(7);
    expect(moods).toContain('happy');
    expect(moods).toContain('angry');
  });

  it('moodModifier returns correct modifier', () => {
    const mod = moodModifier('happy');
    expect(mod.priceMod).toBe(0.9);
    expect(mod.expMod).toBe(1.2);
  });

  it('has at least 8 mood events', () => {
    expect(MOOD_EVENTS.length).toBeGreaterThanOrEqual(8);
  });

  it('moodEventById returns correct event', () => {
    const e = moodEventById('rain');
    expect(e).not.toBeNull();
    expect(e!.mood).toBe('grumpy');
  });

  it('moodEventById returns null for unknown', () => {
    expect(moodEventById('nonexistent')).toBeNull();
  });

  it('moodEventsForTrigger filters correctly', () => {
    const events = moodEventsForTrigger('weather_rain');
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.trigger).toBe('weather_rain');
    }
  });

  it('priceForMood applies modifier', () => {
    expect(priceForMood(100, 'happy')).toBe(90);
    expect(priceForMood(100, 'angry')).toBe(125);
  });

  it('expForMood applies modifier', () => {
    expect(expForMood(100, 'happy')).toBe(120);
    expect(expForMood(100, 'angry')).toBe(70);
  });
});