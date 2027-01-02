// ============================================================
// Городская жизнь NPC — Empire of Safavids
// ============================================================
// NPC в городе: рынок, таверна, храм, улицы.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: городская жизнь берётся из одного места.

export type CityPlace = 'market' | 'tavern' | 'temple' | 'street' | 'home' | 'workshop';

export function placeForHour(hour: number, isChild: boolean): CityPlace {
  const h = ((hour % 24) + 24) % 24;
  if (isChild) {
    if (h >= 8 && h < 12) return 'street';
    if (h >= 12 && h < 17) return 'street';
    if (h >= 17 && h < 19) return 'home';
    return 'home';
  }
  if (h >= 8 && h < 12) return 'market';
  if (h >= 12 && h < 14) return 'tavern';
  if (h >= 14 && h < 18) return 'workshop';
  if (h >= 18 && h < 21) return 'tavern';
  return 'home';
}

export function cityPlaceList(): CityPlace[] {
  return ['market', 'tavern', 'temple', 'street', 'home', 'workshop'];
}
