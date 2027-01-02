// ============================================================
// Расписание патрулей NPC с учетом времени суток — Empire of Safavids
// ============================================================
// Время суток влияет на активность стражников: ночью патрули чаще,
// днем fewer. Это модуль применяет множители из dayNightCycle к
// активности NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правильа обязана быть одинаковой на сервере
// и клиенте: множители вычисляются по той же формуле timeOfDayFromHour.

import { timeOfDayFromHour, patrolFrequencyMultiplier, npcTravelSpeedMultiplier } from './dayNightCycle';

export type NpcPatrolActivity =
  | 'patrolling'
  | 'resting'
  | 'eating'
  | 'sleeping'
  | 'socializing';

export interface PatrolScheduleEntry {
  fromHour: number;
  toHour: number;
  activity: NpcPatrolActivity;
  descRu: string;
  /** Множитель частоты патруля от времени суток */
  frequencyMultiplier: number;
  /** Множитель скорости передвижения NPC */
  speedMultiplier: number;
}

/** Применяет множители времени суток к.entries.
 *  Возвращает новый массив с заполненными полями frequencyMultiplier и speedMultiplier.
 */
export function applyTimeOfDayMultipliers(
  entries: PatrolScheduleEntry[],
  hour: number
): PatrolScheduleEntry[] {
  const tod = timeOfDayFromHour(hour);
  return entries.map(entry => ({
    ...entry,
    frequencyMultiplier: patrolFrequencyMultiplier(tod),
    speedMultiplier: npcTravelSpeedMultiplier(tod),
  }));
}

/** Возвращает активность NPC на основе часа и расписания.
 *  Учитывает множители, но решает только активность (не зависит от множителей).
 */
export function activityAtHourWithTime(
  entries: PatrolScheduleEntry[],
  hour: number
): NpcPatrolActivity {
  for (const entry of entries) {
    if (entry.fromHour <= entry.toHour) {
      if (hour >= entry.fromHour && hour < entry.toHour) return entry.activity;
    } else {
      // Overnight entry (e.g., 22 to 6)
      if (hour >= entry.fromHour || hour < entry.toHour) return entry.activity;
    }
  }
  return 'resting' as NpcPatrolActivity;
}

export function patrolList(): string[] {
  return ['guard', 'night_guard', 'merchant', 'farmer', 'artisan', 'noble'].map(
    t => `npc_${t}`
  );
}
