// ============================================================
// Цикл дня/ночи и модификаторы patrol — Empire of Safavids
// ============================================================
// Время суток влияет на частоту патрулей, дальность обнаружения
// стражей, появление NPC и шанс засады.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правильа обязана быть одинаковой на сервере
// и клиенте: время считается в миллисекундах Date.now() и
// функция timeOfDayFromHour работает на обеих сторонах.

export type TimeOfDay =
  | 'dawn'
  | 'morning'
  | 'noon'
  | 'afternoon'
  | 'dusk'
  | 'night'
  | 'midnight';

export function timeOfDayFromHour(hour: number): TimeOfDay {
  const h = hour % 24;
  if (h >= 5 && h < 7) return 'dawn';
  if (h >= 7 && h < 12) return 'morning';
  if (h >= 12 && h < 14) return 'noon';
  if (h >= 14 && h < 18) return 'afternoon';
  if (h >= 18 && h < 20) return 'dusk';
  if (h >= 20 && h < 24) return 'night';
  return 'midnight';
}

export function isNight(timeOfDay: TimeOfDay): boolean {
  return timeOfDay === 'night' || timeOfDay === 'midnight';
}

export function timeOfDayOrdinal(hour: number): number {
  const t = timeOfDayFromHour(hour);
  const order: Record<TimeOfDay, number> = {
    dawn: 1,
    morning: 2,
    noon: 3,
    afternoon: 4,
    dusk: 5,
    night: 6,
    midnight: 7,
  };
  return order[t];
}

/**
 * Множитель частоты патрулей.
 * Вечер и ночь патрулей больше.
 */
export function patrolFrequencyMultiplier(timeOfDay: TimeOfDay): number {
  const multipliers: Record<TimeOfDay, number> = {
    dawn: 1.0,
    morning: 1.0,
    noon: 0.9,
    afternoon: 0.9,
    dusk: 1.2,
    night: 1.5,
    midnight: 1.8,
  };
  return multipliers[timeOfDay];
}

/**
 * Множитель дальности обнаружения стражей.
 * Ночью зрительность стражей снижена.
 */
export function guardDetectionMultiplier(timeOfDay: TimeOfDay): number {
  const multipliers: Record<TimeOfDay, number> = {
    dawn: 0.9,
    morning: 1.0,
    noon: 1.0,
    afternoon: 1.0,
    dusk: 0.8,
    night: 0.6,
    midnight: 0.4,
  };
  return multipliers[timeOfDay];
}

/**
 * Множитель появления NPC.
 * Днем NPC много, ночью мало.
 */
export function npcSpawnMultiplier(timeOfDay: TimeOfDay): number {
  const multipliers: Record<TimeOfDay, number> = {
    dawn: 0.8,
    morning: 1.2,
    noon: 1.5,
    afternoon: 1.3,
    dusk: 0.7,
    night: 0.3,
    midnight: 0.1,
  };
  return multipliers[timeOfDay];
}

/**
 * Множитель шанса засады.
 * Засады чаще ночью и на рассвете.
 */
export function ambushChanceMultiplier(timeOfDay: TimeOfDay): number {
  const multipliers: Record<TimeOfDay, number> = {
    dawn: 1.3,
    morning: 1.0,
    noon: 0.7,
    afternoon: 0.8,
    dusk: 1.5,
    night: 2.0,
    midnight: 2.5,
  };
  return multipliers[timeOfDay];
}

/**
 * Множитель скорости передвижения для NPC.
 * Утро и день быстрее, ночь медленнее.
 */
export function npcTravelSpeedMultiplier(timeOfDay: TimeOfDay): number {
  const multipliers: Record<TimeOfDay, number> = {
    dawn: 1.0,
    morning: 1.0,
    noon: 1.1,
    afternoon: 1.05,
    dusk: 0.9,
    night: 0.6,
    midnight: 0.4,
  };
  return multipliers[timeOfDay];
}

export function timeOfDayList(): TimeOfDay[] {
  return ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'night', 'midnight'];
}

export function nextTimeOfDay(current: TimeOfDay): TimeOfDay {
  const list = timeOfDayList();
  const idx = list.indexOf(current);
  return list[(idx + 1) % list.length];
}
