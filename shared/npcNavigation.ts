// ============================================================
// Навигация NPC — Empire of Safavids
// ============================================================
// Маршруты передвижения и точки интереса.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: маршруты берутся из одного места.

export interface Waypoint {
  x: number;
  z: number;
  labelRu: string;
}

export interface Route {
  id: string;
  nameRu: string;
  waypoints: Waypoint[];
}

export function createRoute(id: string, nameRu: string, waypoints: Waypoint[]): Route {
  return { id, nameRu, waypoints };
}

export function routeLength(route: Route): number {
  return route.waypoints.length;
}

export function nearestWaypoint(route: Route, x: number, z: number): Waypoint | null {
  if (route.waypoints.length === 0) return null;
  let best = route.waypoints[0];
  let bestDist = (best.x - x) ** 2 + (best.z - z) ** 2;
  for (const wp of route.waypoints) {
    const dist = (wp.x - x) ** 2 + (wp.z - z) ** 2;
    if (dist < bestDist) {
      best = wp;
      bestDist = dist;
    }
  }
  return best;
}

export function routeList(): string[] {
  return ['home_to_market', 'market_to_work', 'work_to_home'];
}
