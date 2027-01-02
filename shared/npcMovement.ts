// ============================================================
// Передвижение NPC — Empire of Safavids
// ============================================================
// Скорость и перемещение.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: скорость берётся из одного места.

export function movementSpeed(base: number, isChild: boolean): number {
  return isChild ? base * 1.2 : base;
}

export function canMove(hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  return h >= 6 && h < 22;
}

export function movementList(): string[] {
  return ['walk', 'run', 'idle'];
}
