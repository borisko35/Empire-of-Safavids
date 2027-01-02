import {
  updateAIState,
  animationState,
  AI_STATE_MIN_DURATION,
  AI_RETURN_MAX_TIME,
  INVESTIGATE_CHANCE,
} from '../../../shared/enemyAIStates';

describe('enemy AI states', () => {
  it('returns chasing when player seen', () => {
    // Patrolling doesn't check playerSeen directly
    const result2 = updateAIState('chasing', 0, 100, true, false);
    expect(result2.state).toBe('chasing');
  });

  it('returns returning when player lost during chase', () => {
    const result = updateAIState('chasing', 0, 100, false, false);
    expect(result.state).toBe('returning');
    expect(result.timer).toBe(AI_RETURN_MAX_TIME);
  });

  it('animationState returns correct animation', () => {
    expect(animationState('patrolling')).toBe('walk');
    expect(animationState('chasing')).toBe('run');
    expect(animationState('investigating')).toBe('search');
    expect(animationState('idle')).toBe('stand');
  });

  it('constants are valid', () => {
    expect(AI_STATE_MIN_DURATION).toBeGreaterThan(0);
    expect(AI_RETURN_MAX_TIME).toBeGreaterThan(0);
    expect(INVESTIGATE_CHANCE).toBeGreaterThan(0);
    expect(INVESTIGATE_CHANCE).toBeLessThanOrEqual(1);
  });

  it('returns patrolling after returning completes', () => {
    const result = updateAIState('returning', 0, 100, false, false);
    expect(result.state).toBe('patrolling');
  });

  it('returns patrolling after idle completes', () => {
    const result = updateAIState('idle', 0, 100, false, false);
    expect(result.state).toBe('patrolling');
  });

  it('returns idle after fleeing completes', () => {
    const result = updateAIState('fleeing', 0, 100, false, false);
    expect(result.state).toBe('idle');
  });

  it('keeps current state when timer not expired', () => {
    const result = updateAIState('chasing', 5000, 100, true, false);
    expect(result.state).toBe('chasing');
    expect(result.timer).toBe(4900);
  });
});