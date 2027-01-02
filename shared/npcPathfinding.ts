// ============================================================
// Путь NPC — Empire of Safavids
// ============================================================
// Простое представление пути для NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: пути берутся из одного места.

export type Waypoint = { x: number; z: number };
export type Path = Waypoint[];

export function createPath(points: Waypoint[]): Path {
  return points;
}

export function pathLength(path: Path): number {
  return path.length;
}

export function pathIsEmpty(path: Path): boolean {
  return path.length === 0;
}

export function pathList(): string[] {
  return ['walk', 'run', 'patrol'];
}
