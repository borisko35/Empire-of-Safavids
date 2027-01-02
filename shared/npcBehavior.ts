// ============================================================
// Поведение NPC — Empire of Safavids
// ============================================================
// Состояния поведения и переходы между ними.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: состояния берутся из одного места.

export type BehaviorState =
  | 'idle'
  | 'walking'
  | 'working'
  | 'talking'
  | 'sleeping'
  | 'playing';

export function nextBehavior(_state: BehaviorState, hour: number, isChild: boolean): BehaviorState {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 22 || h < 6) return 'sleeping';
  if (isChild) {
    if (h >= 8 && h < 12) return 'walking';
    if (h >= 12 && h < 17) return 'playing';
    if (h >= 17 && h < 19) return 'working';
    return 'idle';
  }
  if (h >= 8 && h < 12) return 'working';
  if (h >= 12 && h < 13) return 'idle';
  if (h >= 13 && h < 18) return 'working';
  if (h >= 18 && h < 21) return 'talking';
  return 'idle';
}

export function behaviorDesc(state: BehaviorState): string {
  switch (state) {
    case 'idle':
      return 'Стоит';
    case 'walking':
      return 'Идёт';
    case 'working':
      return 'Работает';
    case 'talking':
      return 'Разговаривает';
    case 'sleeping':
      return 'Спит';
    case 'playing':
      return 'Играет';
    default:
      return 'Неизвестно';
  }
}

export function behaviorList(): BehaviorState[] {
  return ['idle', 'walking', 'working', 'talking', 'sleeping', 'playing'];
}
