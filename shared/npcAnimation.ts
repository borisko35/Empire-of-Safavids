// ============================================================
// Анимации NPC — Empire of Safavids
// ============================================================
// Состояния анимации и переходы.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: анимации берутся из одного места.

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'work'
  | 'talk'
  | 'sleep'
  | 'play';

export function animationForBehavior(behavior: string): AnimationState {
  switch (behavior) {
    case 'idle':
      return 'idle';
    case 'walking':
      return 'walk';
    case 'working':
      return 'work';
    case 'talking':
      return 'talk';
    case 'sleeping':
      return 'sleep';
    case 'playing':
      return 'play';
    default:
      return 'idle';
  }
}

export function animationList(): AnimationState[] {
  return ['idle', 'walk', 'work', 'talk', 'sleep', 'play'];
}
