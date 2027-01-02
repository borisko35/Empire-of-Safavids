// ============================================================
// Расписание NPC на день — Empire of Safavids
// ============================================================
// NPC следуют расписанию: утром работают, днём торгуют,
// вечером идут домой, ночью спят. Расписание зависит от
// профессии и времени суток.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер применяет расписание, клиент рисует анимации.

export type NpcActivity =
  | 'working'     // работает
  | 'trading'     // торгует
  | 'walking'     // идёт
  | 'resting'     // отдыхает
  | 'sleeping'    // спит
  | 'eating'      // ест
  | 'socializing' // общается
  | 'patrolling'; // патрулирует

export interface ScheduleEntry {
  /** Час начала (0-23) */
  fromHour: number;
  /** Час окончания (0-23) */
  toHour: number;
  /** Активность */
  activity: NpcActivity;
  /** Описание */
  descRu: string;
}

export interface NpcSchedule {
  npcType: string;
  nameRu: string;
  /** Расписание на день */
  entries: ScheduleEntry[];
}

export const NPC_SCHEDULES: readonly NpcSchedule[] = [
  {
    npcType: 'merchant',
    nameRu: 'Купец',
    entries: [
      { fromHour: 6, toHour: 8, activity: 'walking', descRu: 'Идёт на базар' },
      { fromHour: 8, toHour: 18, activity: 'trading', descRu: 'Торгует на базаре' },
      { fromHour: 18, toHour: 20, activity: 'eating', descRu: 'Ужинает' },
      { fromHour: 20, toHour: 22, activity: 'socializing', descRu: 'Общается в таверне' },
      { fromHour: 22, toHour: 6, activity: 'sleeping', descRu: 'Спит' },
    ],
  },
  {
    npcType: 'guard',
    nameRu: 'Стражник',
    entries: [
      { fromHour: 6, toHour: 12, activity: 'patrolling', descRu: 'Патрулирует улицы' },
      { fromHour: 12, toHour: 14, activity: 'eating', descRu: 'Обедает' },
      { fromHour: 14, toHour: 20, activity: 'patrolling', descRu: 'Патрулирует улицы' },
      { fromHour: 20, toHour: 22, activity: 'resting', descRu: 'Отдыхает' },
      { fromHour: 22, toHour: 6, activity: 'sleeping', descRu: 'Спит' },
    ],
  },
  {
    npcType: 'night_guard',
    nameRu: 'Ночной стражник',
    entries: [
      { fromHour: 20, toHour: 22, activity: 'patrolling', descRu: 'Начинает патруль' },
      { fromHour: 22, toHour: 4, activity: 'patrolling', descRu: 'Патрулирует ночью' },
      { fromHour: 4, toHour: 6, activity: 'resting', descRu: 'Отдыхает перед сменой' },
      { fromHour: 6, toHour: 20, activity: 'sleeping', descRu: 'Спит днём' },
    ],
  },
  {
    npcType: 'farmer',
    nameRu: 'Крестьянин',
    entries: [
      { fromHour: 5, toHour: 7, activity: 'walking', descRu: 'Идёт на поле' },
      { fromHour: 7, toHour: 12, activity: 'working', descRu: 'Работает на поле' },
      { fromHour: 12, toHour: 13, activity: 'eating', descRu: 'Обедает' },
      { fromHour: 13, toHour: 18, activity: 'working', descRu: 'Работает на поле' },
      { fromHour: 18, toHour: 20, activity: 'walking', descRu: 'Идёт домой' },
      { fromHour: 20, toHour: 5, activity: 'sleeping', descRu: 'Спит' },
    ],
  },
  {
    npcType: 'artisan',
    nameRu: 'Ремесленник',
    entries: [
      { fromHour: 7, toHour: 9, activity: 'walking', descRu: 'Идёт в мастерскую' },
      { fromHour: 9, toHour: 17, activity: 'working', descRu: 'Работает в мастерской' },
      { fromHour: 17, toHour: 19, activity: 'trading', descRu: 'Продаёт товары' },
      { fromHour: 19, toHour: 21, activity: 'socializing', descRu: 'Общается' },
      { fromHour: 21, toHour: 7, activity: 'sleeping', descRu: 'Спит' },
    ],
  },
  {
    npcType: 'noble',
    nameRu: 'Вельможа',
    entries: [
      { fromHour: 8, toHour: 10, activity: 'eating', descRu: 'Завтракает' },
      { fromHour: 10, toHour: 14, activity: 'socializing', descRu: 'Приём посетителей' },
      { fromHour: 14, toHour: 16, activity: 'eating', descRu: 'Обедает' },
      { fromHour: 16, toHour: 20, activity: 'socializing', descRu: 'Вечерний приём' },
      { fromHour: 20, toHour: 8, activity: 'sleeping', descRu: 'Спит' },
    ],
  },
];

export function scheduleForNpcType(npcType: string): NpcSchedule | null {
  return NPC_SCHEDULES.find((s) => s.npcType === npcType) ?? null;
}

export function activityAtHour(schedule: NpcSchedule, hour: number): NpcActivity {
  const h = ((hour % 24) + 24) % 24;
  for (const entry of schedule.entries) {
    if (entry.fromHour <= entry.toHour) {
      if (h >= entry.fromHour && h < entry.toHour) return entry.activity;
    } else {
      // Overnight entry (e.g., 22 to 6)
      if (h >= entry.fromHour || h < entry.toHour) return entry.activity;
    }
  }
  return 'resting';
}

export function isNpcActive(schedule: NpcSchedule, hour: number): boolean {
  const activity = activityAtHour(schedule, hour);
  return activity !== 'sleeping';
}

export function npcTypes(): string[] {
  return NPC_SCHEDULES.map((s) => s.npcType);
}