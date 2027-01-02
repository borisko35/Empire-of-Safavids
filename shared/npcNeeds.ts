// ============================================================
// Потребности NPC — Empire of Safavids
// ============================================================
// Голод, отдых и т.д.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: потребности берутся из одного места.

export interface NpcNeeds {
  hunger: number; // 0-100
  rest: number; // 0-100
  social: number; // 0-100
}

export function defaultNeeds(): NpcNeeds {
  return { hunger: 50, rest: 50, social: 50 };
}

export function updateNeeds(needs: NpcNeeds, hour: number): NpcNeeds {
  const h = ((hour % 24) + 24) % 24;
  const hunger = Math.min(100, needs.hunger + (h >= 12 && h < 14 ? 10 : 2));
  const rest = Math.max(0, needs.rest - (h >= 22 || h < 6 ? 5 : 1));
  const social = Math.min(100, needs.social + (h >= 18 && h < 21 ? 8 : 1));
  return { hunger, rest, social };
}

export function needsList(): string[] {
  return ['hunger', 'rest', 'social'];
}
