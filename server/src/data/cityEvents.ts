// ============================================================
// События города — Empire of Safavids
// ============================================================
// Случайные события, которые происходят в городах независимо от
// игрока: базарный день, праздник, пожар, визит правителя, эпидемия.
// Каждое событие даёт эффект на город: скидки, бонус опыта, квест
// помощи, штраф и т.п. Событие активно в течение игрового дня.
//
// ПОЧЕМУ ДАННЫЕ, А НЕ КОД. События описываются declaratively, как
// монстры и квесты: проверки сверяют, что id уникальны, регион
// существует, а эффект известен. Добавить новое событие — добавить
// строку, а не править логику.

import { Region } from '../types/game.types';

export type CityEventEffect =
  | 'shop_discount'   // скидка в лавках
  | 'exp_bonus'       // бонус опыта
  | 'gold_bonus'      // бонус золота
  | 'quest_fire'      // квест: пожар
  | 'quest_plague'    // квест: эпидемия
  | 'reputation_bonus' // бонус репутации
  | 'none';           // только объявление

export interface CityEventDef {
  id: string;
  nameRu: string;
  name: string;
  region: Region;
  /** Длительность события в игровых днях */
  durationDays: number;
  /** Эффект события */
  effect: CityEventEffect;
  /** Величина эффекта (например, 0.2 = +20%) */
  magnitude: number;
  /** Описание для игрока */
  descRu: string;
}

export const CITY_EVENTS: readonly CityEventDef[] = [
  {
    id: 'market_day_tabriz',
    nameRu: 'Базарный день в Тебризе',
    name: 'Market Day in Tabriz',
    region: Region.TABRIZ,
    durationDays: 1,
    effect: 'shop_discount',
    magnitude: 0.15,
    descRu: 'Весь день на базаре Тебриза скидки на товары. Лавки открыты до позднего вечера.',
  },
  {
    id: 'festival_isfahan',
    nameRu: 'Праздник в Исфахане',
    name: 'Festival in Isfahan',
    region: Region.ISFAHAN,
    durationDays: 2,
    effect: 'exp_bonus',
    magnitude: 0.25,
    descRu: 'В Исфахане праздник: опыта за задания на 25% больше.',
  },
  {
    id: 'fire_shiraz',
    nameRu: 'Пожар в Ширазе',
    name: 'Fire in Shiraz',
    region: Region.SHIRAZ,
    durationDays: 1,
    effect: 'quest_fire',
    magnitude: 1,
    descRu: 'В Ширазе пожар! Помоги потушить и получи награду.',
  },
  {
    id: 'royal_visit_isfahan',
    nameRu: 'Визит шаха в Исфахан',
    name: 'Royal Visit to Isfahan',
    region: Region.ISFAHAN,
    durationDays: 1,
    effect: 'reputation_bonus',
    magnitude: 0.5,
    descRu: 'Шах прибыл в Исфахан: репутация у фракций растёт быстрее.',
  },
  {
    id: 'plague_mesopotamia',
    nameRu: 'Эпидемия в Месопотамии',
    name: 'Plague in Mesopotamia',
    region: Region.MESOPOTAMIA,
    durationDays: 3,
    effect: 'quest_plague',
    magnitude: 1,
    descRu: 'В Месопотамии эпидемия. Алхимики ищут лекарство.',
  },
  {
    id: 'caravan_fair_khorasan',
    nameRu: 'Ярмарка в Хорасане',
    name: 'Caravan Fair in Khorasan',
    region: Region.KHORASAN,
    durationDays: 2,
    effect: 'gold_bonus',
    magnitude: 0.3,
    descRu: 'В Хорасане ярмарка: золота за продажу товаров на 30% больше.',
  },
];

export function cityEventById(id: string): CityEventDef | null {
  return CITY_EVENTS.find((e) => e.id === id) ?? null;
}

/**
 * Выбрать активное событие для региона по игровому дню.
 * События идут по кругу: один регион — одно событие за раз.
 * Возвращает null, если для региона нет события в этот день.
 */
export function activeCityEventFor(region: Region, gameDay: number): CityEventDef | null {
  const regionEvents = CITY_EVENTS.filter((e) => e.region === region);
  if (regionEvents.length === 0) return null;
  // Простая детерминированная ротация: день % количество событий региона
  const idx = gameDay % regionEvents.length;
  return regionEvents[idx];
}

export function cityEventsForRegion(region: Region): CityEventDef[] {
  return CITY_EVENTS.filter((e) => e.region === region);
}