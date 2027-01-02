// ============================================================
// Путешествия NPC между городами — Empire of Safavids
// ============================================================
// NPC (купцы, путники, гонцы) путешествуют между городами по
// дорогам. Каждый маршрут имеет время в пути и опасность.
// Игрок может встретить путника на дороге, сопроводить его или
// ограбить (карма).
//
// ПОЧЕМУ ДАННЫЕ. Маршруты — это граф городов. Проверки сверяют,
// что города существуют (Region), а время и опасность — положительны.

import { Region } from '../types/game.types';

export interface TravelRoute {
  id: string;
  from: Region;
  to: Region;
  /** Время в пути в игровых часах */
  travelHours: number;
  /** Уровень опасности 1-5 */
  danger: number;
  /** Тип путешественника */
  travelerType: 'merchant' | 'messenger' | 'pilgrim' | 'guard_patrol';
  /** Описание маршрута */
  descRu: string;
}

export const TRAVEL_ROUTES: readonly TravelRoute[] = [
  { id: 'tabriz_isfahan', from: Region.TABRIZ, to: Region.ISFAHAN, travelHours: 4, danger: 2, travelerType: 'merchant', descRu: 'Караванный путь из Тебриза в Исфахан через горы.' },
  { id: 'isfahan_shiraz', from: Region.ISFAHAN, to: Region.SHIRAZ, travelHours: 3, danger: 1, travelerType: 'merchant', descRu: 'Дорога из Исфахана в Шираз через пустыню.' },
  { id: 'isfahan_herat', from: Region.ISFAHAN, to: Region.HERAT, travelHours: 8, danger: 4, travelerType: 'guard_patrol', descRu: 'Дальний путь в Герат через Хорасан.' },
  { id: 'tabriz_caucasus', from: Region.TABRIZ, to: Region.CAUCASUS, travelHours: 5, danger: 3, travelerType: 'guard_patrol', descRu: 'Горный путь к кавказским крепостям.' },
  { id: 'isfahan_khorasan', from: Region.ISFAHAN, to: Region.KHORASAN, travelHours: 6, danger: 3, travelerType: 'merchant', descRu: 'Шёлковый путь в Хорасан.' },
  { id: 'isfahan_mesopotamia', from: Region.ISFAHAN, to: Region.MESOPOTAMIA, travelHours: 5, danger: 2, travelerType: 'pilgrim', descRu: 'Путь к святыням Месопотамии.' },
  { id: 'herat_khorasan', from: Region.HERAT, to: Region.KHORASAN, travelHours: 4, danger: 3, travelerType: 'messenger', descRu: 'Гонец между Гератом и Хорасаном.' },
  { id: 'tabriz_mesopotamia', from: Region.TABRIZ, to: Region.MESOPOTAMIA, travelHours: 7, danger: 4, travelerType: 'guard_patrol', descRu: 'Дальний путь на запад.' },
];

export function routesFrom(region: Region): TravelRoute[] {
  return TRAVEL_ROUTES.filter((r) => r.from === region);
}

export function routesTo(region: Region): TravelRoute[] {
  return TRAVEL_ROUTES.filter((r) => r.to === region);
}

export function routeBetween(from: Region, to: Region): TravelRoute | null {
  return TRAVEL_ROUTES.find((r) => r.from === from && r.to === to) ?? null;
}

export function allRoutesFor(region: Region): TravelRoute[] {
  return TRAVEL_ROUTES.filter((r) => r.from === region || r.to === region);
}