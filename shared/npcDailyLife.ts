// ============================================================
// Повседневная жизнь NPC — Empire of Safavids
// ============================================================
// Распорядок дня и текущее действие по часу.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: расписания берутся из одного места.

export type DailyAction =
  | 'waking'
  | 'working'
  | 'eating'
  | 'sleeping'
  | 'socializing'
  | 'playing'
  | 'helping';

export interface DailySlot {
  fromHour: number;
  toHour: number;
  action: DailyAction;
  descRu: string;
}

export const defaultDailySchedule: DailySlot[] = [
  { fromHour: 6, toHour: 8, action: 'waking', descRu: 'Просыпается' },
  { fromHour: 8, toHour: 12, action: 'working', descRu: 'Работает' },
  { fromHour: 12, toHour: 13, action: 'eating', descRu: 'Обедает' },
  { fromHour: 13, toHour: 18, action: 'working', descRu: 'Продолжает занятия' },
  { fromHour: 18, toHour: 21, action: 'socializing', descRu: 'Общается' },
  { fromHour: 21, toHour: 6, action: 'sleeping', descRu: 'Спит' },
];

export function actionAtHour(slots: DailySlot[], hour: number): DailyAction {
  const h = ((hour % 24) + 24) % 24;
  for (const slot of slots) {
    if (slot.fromHour <= slot.toHour) {
      if (h >= slot.fromHour && h < slot.toHour) return slot.action;
    } else {
      if (h >= slot.fromHour || h < slot.toHour) return slot.action;
    }
  }
  return 'idle' as DailyAction;
}

export function dailyLifeList(): string[] {
  return ['adult', 'child', 'merchant', 'guard'];
}
