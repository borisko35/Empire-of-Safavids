import {
  animationForBehavior,
  animationList,
} from '../../../shared/npcAnimation';

describe('npc animation', () => {
  it('animationForBehavior maps working to work', () => {
    expect(animationForBehavior('working')).toBe('work');
  });

  it('animationForBehavior maps sleeping to sleep', () => {
    expect(animationForBehavior('sleeping')).toBe('sleep');
  });

  it('animationForBehavior defaults to idle', () => {
    expect(animationForBehavior('unknown')).toBe('idle');
  });

  it('animationList returns all states', () => {
    expect(animationList().length).toBe(6);
  });
});
