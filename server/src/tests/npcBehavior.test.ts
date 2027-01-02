import {
  nextBehavior,
  behaviorDesc,
  behaviorList,
} from '../../../shared/npcBehavior';

describe('npc behavior', () => {
  it('nextBehavior returns sleeping at night', () => {
    expect(nextBehavior('idle', 23, false)).toBe('sleeping');
  });

  it('nextBehavior returns working during day', () => {
    expect(nextBehavior('idle', 10, false)).toBe('working');
  });

  it('nextBehavior returns playing for child afternoon', () => {
    expect(nextBehavior('idle', 14, true)).toBe('playing');
  });

  it('behaviorDesc returns text', () => {
    expect(behaviorDesc('sleeping')).toBe('Спит');
  });

  it('behaviorList returns all states', () => {
    expect(behaviorList().length).toBe(6);
  });
});
