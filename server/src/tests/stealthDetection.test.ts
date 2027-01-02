import {
  StealthDetectionContext,
  stealthNoise,
  stealthVisibility,
  detectionScore,
  isDetected,
  alertLevel,
  detectionRadius,
  alertLevelFromContext,
  detectionDesc,
} from '../../../shared/stealthDetection';

describe('stealth detection layer', () => {
  const baseCtx: StealthDetectionContext = {
    distance: 5,
    observerPerception: 80,
    lightLevel: 0.8,
    noise: 0.5,
    crouching: false,
    moving: false,
    weatherVisibility: 1,
  };

  it('detectionScore is within 0-1', () => {
    const score = detectionScore(baseCtx);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(1);
  });

  it('crouching reduces noise and visibility', () => {
    const crouchCtx = { ...baseCtx, crouching: true };
    expect(stealthNoise(crouchCtx)).toBeLessThan(stealthNoise(baseCtx));
    expect(stealthVisibility(crouchCtx)).toBeLessThan(stealthVisibility(baseCtx));
  });

  it('moving increases noise and visibility', () => {
    const moveCtx = { ...baseCtx, moving: true };
    expect(stealthNoise(moveCtx)).toBeGreaterThan(stealthNoise(baseCtx));
    expect(stealthVisibility(moveCtx)).toBeGreaterThan(stealthVisibility(baseCtx));
  });

  it('isDetected respects threshold', () => {
    const high = { ...baseCtx, distance: 1, noise: 1, lightLevel: 1 };
    const low = { ...baseCtx, distance: 19, noise: 0, lightLevel: 0.1 };
    expect(isDetected(high)).toBe(true);
    expect(isDetected(low)).toBe(false);
  });

  it('alertLevel returns correct level', () => {
    expect(alertLevel(0.1)).toBe('unaware');
    expect(alertLevel(0.3)).toBe('suspicious');
    expect(alertLevel(0.5)).toBe('searching');
    expect(alertLevel(0.8)).toBe('alerted');
  });

  it('detectionRadius is non-negative', () => {
    const radius = detectionRadius(20, baseCtx);
    expect(radius).toBeGreaterThanOrEqual(0);
  });

  it('detectionDesc returns string', () => {
    expect(typeof detectionDesc('unaware')).toBe('string');
    expect(detectionDesc('alerted')).toContain('Обнаружен');
  });

  it('alertLevelFromContext matches alertLevel', () => {
    const score = detectionScore(baseCtx);
    expect(alertLevelFromContext(baseCtx)).toBe(alertLevel(score));
  });
});
