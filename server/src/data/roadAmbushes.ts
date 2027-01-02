// ============================================================
// Засады на дорогах — Empire of Safavids
// ============================================================
// Разбойники нападают на путешественников на дорогах. Каждая
// засада имеет место, силу, время суток и тип жертвы.
//
// ПОЧЕМУ ДАННЫЕ. Засады описываются declaratively. Проверки
// сверяют, что регионы существуют, а сила — положительна.

import { Region } from '../types/game.types';

export type AmbushTarget = 'merchant' | 'pilgrim' | 'caravan' | 'patrol' | 'player';

export interface RoadAmbush {
  id: string;
  nameRu: string;
  region: Region;
  /** Тип жертвы */
  target: AmbushTarget;
  /** Количество разбойников */
  banditCount: number;
  /** Часы активности (0-23). Пусто — круглосуточно */
  hours: { from: number; to: number } | null;
  /** Уровень угрозы 1-5 */
  threatLevel: number;
  /** Награда за отражение засады */
  rewardGold: number;
  rewardExp: number;
  /** Описание */
  descRu: string;
}

export const ROAD_AMBUSHES: readonly RoadAmbush[] = [
  { id: 'ambush_tabriz_merchant', nameRu: 'Засада на купца у Тебриза', region: Region.TABRIZ, target: 'merchant', banditCount: 4, hours: { from: 20, to: 5 }, threatLevel: 2, rewardGold: 150, rewardExp: 200, descRu: 'Разбойники подкарауливают купцов на окраине Тебриза.' },
  { id: 'ambush_isfahan_caravan', nameRu: 'Засада на караван у Исфахана', region: Region.ISFAHAN, target: 'caravan', banditCount: 6, hours: { from: 22, to: 4 }, threatLevel: 3, rewardGold: 300, rewardExp: 400, descRu: 'Налётчики грабят караваны на подступах к Исфахану.' },
  { id: 'ambush_shiraz_pilgrim', nameRu: 'Засада на паломника у Шираза', region: Region.SHIRAZ, target: 'pilgrim', banditCount: 3, hours: { from: 18, to: 6 }, threatLevel: 1, rewardGold: 80, rewardExp: 120, descRu: 'Бандиты грабят паломников на пути к Ширазу.' },
  { id: 'ambush_khorasan_patrol', nameRu: 'Засада на патруль в Хорасане', region: Region.KHORASAN, target: 'patrol', banditCount: 8, hours: null, threatLevel: 4, rewardGold: 500, rewardExp: 700, descRu: 'Крупная банда нападает на патрули в Хорасане.' },
  { id: 'ambush_caucasus_caravan', nameRu: 'Засада на караван на Кавказе', region: Region.CAUCASUS, target: 'caravan', banditCount: 5, hours: { from: 19, to: 7 }, threatLevel: 3, rewardGold: 350, rewardExp: 500, descRu: 'Горные разбойники грабят караваны на перевалах.' },
  { id: 'ambush_mesopotamia_merchant', nameRu: 'Засада на купца в Месопотамии', region: Region.MESOPOTAMIA, target: 'merchant', banditCount: 4, hours: { from: 21, to: 5 }, threatLevel: 2, rewardGold: 200, rewardExp: 250, descRu: 'Бандиты на западной дороге.' },
  { id: 'ambush_herat_caravan', nameRu: 'Засада на караван в Герате', region: Region.HERAT, target: 'caravan', banditCount: 7, hours: null, threatLevel: 4, rewardGold: 600, rewardExp: 800, descRu: 'Крупная банда на дальнем востоке.' },
];

export function ambushesInRegion(region: Region): RoadAmbush[] {
  return ROAD_AMBUSHES.filter((a) => a.region === region);
}

export function activeAmbushes(hour: number): RoadAmbush[] {
  return ROAD_AMBUSHES.filter((a) => {
    if (!a.hours) return true;
    const { from, to } = a.hours;
    if (from <= to) return hour >= from && hour < to;
    return hour >= from || hour < to;
  });
}

export function ambushesByTarget(target: AmbushTarget): RoadAmbush[] {
  return ROAD_AMBUSHES.filter((a) => a.target === target);
}

export function highThreatAmbushes(): RoadAmbush[] {
  return ROAD_AMBUSHES.filter((a) => a.threatLevel >= 3);
}