// ============================================================
// Настроение NPC — Empire of Safavids
// ============================================================
// NPC имеют настроение, которое меняется от событий: погода,
// время суток, взаимодействие с игроком, события города.
// Настроение влияет на диалоги, цены и готовность помочь.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер применяет модификаторы, клиент рисует индикатор.

export type NpcMood =
  | 'happy'      // доволен
  | 'content'    // спокоен
  | 'neutral'    // нейтрален
  | 'grumpy'     // недоволен
  | 'angry'      // зол
  | 'scared'     // напуган
  | 'excited';   // взволнован

export interface MoodModifier {
  /** Модификатор цен (1 = без изменений) */
  priceMod: number;
  /** Модификатор опыта за квест (1 = без изменений) */
  expMod: number;
  /** Модификатор репутации за взаимодействие */
  repMod: number;
  /** Описание настроения */
  descRu: string;
}

export const MOOD_MODIFIERS: Record<NpcMood, MoodModifier> = {
  happy:   { priceMod: 0.9,  expMod: 1.2,  repMod: 1.5,  descRu: 'Доволен — скидки и бонусы' },
  content: { priceMod: 0.95, expMod: 1.1,  repMod: 1.2,  descRu: 'Спокоен — небольшие бонусы' },
  neutral: { priceMod: 1.0,  expMod: 1.0,  repMod: 1.0,  descRu: 'Нейтрален' },
  grumpy:  { priceMod: 1.1,  expMod: 0.9,  repMod: 0.8,  descRu: 'Недоволен — цены выше' },
  angry:   { priceMod: 1.25, expMod: 0.7,  repMod: 0.5,  descRu: 'Зол — дорогие цены, мало опыта' },
  scared:  { priceMod: 1.0,  expMod: 1.0,  repMod: 1.0,  descRu: 'Напуган — не торгует' },
  excited: { priceMod: 0.85, expMod: 1.3,  repMod: 2.0,  descRu: 'Взволнован — большие бонусы' },
};

export interface MoodEvent {
  id: string;
  /** Событие, меняющее настроение */
  trigger: string;
  /** Новое настроение */
  mood: NpcMood;
  /** Длительность в игровых минутах */
  durationMinutes: number;
  /** Описание */
  descRu: string;
}

export const MOOD_EVENTS: readonly MoodEvent[] = [
  { id: 'rain', trigger: 'weather_rain', mood: 'grumpy', durationMinutes: 60, descRu: 'Дождь портит настроение' },
  { id: 'storm', trigger: 'weather_storm', mood: 'scared', durationMinutes: 30, descRu: 'Буря пугает' },
  { id: 'festival', trigger: 'city_festival', mood: 'excited', durationMinutes: 120, descRu: 'Праздник радует' },
  { id: 'market_day', trigger: 'city_market_day', mood: 'happy', durationMinutes: 240, descRu: 'Базарный день' },
  { id: 'fire', trigger: 'city_fire', mood: 'scared', durationMinutes: 60, descRu: 'Пожар пугает' },
  { id: 'plague', trigger: 'city_plague', mood: 'angry', durationMinutes: 180, descRu: 'Эпидемия злит' },
  { id: 'night', trigger: 'time_night', mood: 'content', durationMinutes: 480, descRu: 'Ночью спокойно' },
  { id: 'player_help', trigger: 'player_helped', mood: 'happy', durationMinutes: 30, descRu: 'Игрок помог' },
  { id: 'player_attack', trigger: 'player_attacked', mood: 'angry', durationMinutes: 60, descRu: 'Игрок напал' },
];

export function moodModifier(mood: NpcMood): MoodModifier {
  return MOOD_MODIFIERS[mood];
}

export function moodEventById(id: string): MoodEvent | null {
  return MOOD_EVENTS.find((e) => e.id === id) ?? null;
}

export function moodEventsForTrigger(trigger: string): MoodEvent[] {
  return MOOD_EVENTS.filter((e) => e.trigger === trigger);
}

export function priceForMood(basePrice: number, mood: NpcMood): number {
  return Math.round(basePrice * MOOD_MODIFIERS[mood].priceMod);
}

export function expForMood(baseExp: number, mood: NpcMood): number {
  return Math.round(baseExp * MOOD_MODIFIERS[mood].expMod);
}