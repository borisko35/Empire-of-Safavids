// ============================================================
// Патрули на дорогах — Empire of Safavids
// ============================================================
// Военные патрули охраняют дороги между городами. Каждый патруль
// имеет маршрут, расписание и силу. Игрок может встретить патруль
// на дороге: дружественный патруль не тронет, враждебный — атакует.
//
// ПОЧЕМУ ДАННЫЕ. Патрули описываются declaratively. Проверки
// сверяют, что регионы существуют, а сила и расписание — положительны.

import { Region } from '../types/game.types';

export type PatrolFaction = 'safavid' | 'osmanli' | 'bandit' | 'neutral';

export interface RoadPatrol {
  id: string;
  nameRu: string;
  /** Маршрут патруля: откуда-куда */
  from: Region;
  to: Region;
  /** Фракция патруля */
  faction: PatrolFaction;
  /** Количество бойцов */
  strength: number;
  /** Часы патрулирования (0-23). Пусто — круглосуточно */
  hours: { from: number; to: number } | null;
  /** Уровень угрозы для игрока (0 = дружественный) */
  threatLevel: number;
  /** Описание */
  descRu: string;
}

export const ROAD_PATROLS: readonly RoadPatrol[] = [
  { id: 'patrol_tabriz_isfahan_safavid', nameRu: 'Патруль Тебриз-Исфахан', from: Region.TABRIZ, to: Region.ISFAHAN, faction: 'safavid', strength: 8, hours: null, threatLevel: 0, descRu: 'Регулярный патруль Сефевидов на главной дороге.' },
  { id: 'patrol_isfahan_shiraz_safavid', nameRu: 'Патруль Исфахан-Шираз', from: Region.ISFAHAN, to: Region.SHIRAZ, faction: 'safavid', strength: 6, hours: null, threatLevel: 0, descRu: 'Патруль на южной дороге.' },
  { id: 'patrol_caucasus_safavid', nameRu: 'Патруль Кавказа', from: Region.TABRIZ, to: Region.CAUCASUS, faction: 'safavid', strength: 10, hours: { from: 6, to: 20 }, threatLevel: 0, descRu: 'Горный патруль в светлое время.' },
  { id: 'patrol_khorasan_safavid', nameRu: 'Патруль Хорасана', from: Region.ISFAHAN, to: Region.KHORASAN, faction: 'safavid', strength: 7, hours: { from: 8, to: 18 }, threatLevel: 0, descRu: 'Патруль на восточной дороге.' },
  { id: 'patrol_tabriz_bandit', nameRu: 'Банда на дороге Тебриз-Месопотамия', from: Region.TABRIZ, to: Region.MESOPOTAMIA, faction: 'bandit', strength: 5, hours: { from: 20, to: 6 }, threatLevel: 3, descRu: 'Ночные разбойники на западной дороге.' },
  { id: 'patrol_road_bandit_isfahan', nameRu: 'Банда на дороге Исфахан-Хорасан', from: Region.ISFAHAN, to: Region.KHORASAN, faction: 'bandit', strength: 4, hours: { from: 22, to: 5 }, threatLevel: 2, descRu: 'Налётчики на торговом пути.' },
  { id: 'patrol_osmanli_west', nameRu: 'Османский патруль', from: Region.TABRIZ, to: Region.MESOPOTAMIA, faction: 'osmanli', strength: 12, hours: null, threatLevel: 4, descRu: 'Вражеский патруль на западной границе.' },
  { id: 'patrol_neutral_caravan', nameRu: 'Караванный конвой', from: Region.ISFAHAN, to: Region.KHORASAN, faction: 'neutral', strength: 6, hours: { from: 7, to: 19 }, threatLevel: 0, descRu: 'Нейтральный конвой торговцев.' },
];

export function patrolsOnRoute(from: Region, to: Region): RoadPatrol[] {
  return ROAD_PATROLS.filter((p) => p.from === from && p.to === to);
}

export function activePatrols(hour: number): RoadPatrol[] {
  return ROAD_PATROLS.filter((p) => {
    if (!p.hours) return true;
    const { from, to } = p.hours;
    if (from <= to) return hour >= from && hour < to;
    return hour >= from || hour < to;
  });
}

export function patrolsByFaction(faction: PatrolFaction): RoadPatrol[] {
  return ROAD_PATROLS.filter((p) => p.faction === faction);
}

export function hostilePatrols(): RoadPatrol[] {
  return ROAD_PATROLS.filter((p) => p.threatLevel > 0);
}