// ============================================================
// Путешествия NPC — Empire of Safavids
// ============================================================
// NPC путешествуют между городами.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: путешествия берутся из одного места.

export type TravelMode = 'walk' | 'horse' | 'caravan';

export interface TravelRoute {
  fromCity: string;
  toCity: string;
  mode: TravelMode;
  distance: number;
}

export function createTravelRoute(fromCity: string, toCity: string, mode: TravelMode, distance: number): TravelRoute {
  return { fromCity, toCity, mode, distance };
}

export function travelTime(route: TravelRoute): number {
  const speed = route.mode === 'walk' ? 3 : route.mode === 'horse' ? 8 : 5;
  return Math.ceil(route.distance / speed);
}

export function travelList(): TravelMode[] {
  return ['walk', 'horse', 'caravan'];
}
