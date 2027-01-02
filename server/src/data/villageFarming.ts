// ============================================================
// Хозяйство деревень — Empire of Safavids
// ============================================================
// Крестьяне в деревнях занимаются хозяйством: пашут поля,
// собирают урожай, ухаживают за скотом, чинят ограды.
// Каждая деревня имеет набор занятий, которые меняются по сезонам.
//
// ПОЧЕМУ ДАННЫЕ. Занятия описываются declaratively, как маршруты
// и события. Проверки сверяют, что регион существует, а тип занятия
// известен.

import { Region } from '../types/game.types';
import { Season } from '../systems/WorldTimeSystem';

export type FarmingActivityType =
  | 'plowing'       // пахота
  | 'sowing'        // посев
  | 'harvesting'    // сбор урожая
  | 'tending_livestock' // уход за скотом
  | 'repairing'     // починка ограды/крыши
  | 'watering'      // полив
  | 'threshing';    // обмолот

export interface VillageActivity {
  id: string;
  villageName: string;
  region: Region;
  /** Тип занятия */
  activity: FarmingActivityType;
  /** Сезоны, в которые занятие актуально */
  seasons: Season[];
  /** Количество крестьян, занятых */
  workerCount: number;
  /** Описание */
  descRu: string;
}

export const VILLAGE_ACTIVITIES: readonly VillageActivity[] = [
  // Тебриз — окраины
  { id: 'tabriz_plow', villageName: 'Деревня у Тебриза', region: Region.TABRIZ, activity: 'plowing', seasons: ['spring'], workerCount: 6, descRu: 'Крестьяне пашут поля весной.' },
  { id: 'tabriz_sow', villageName: 'Деревня у Тебриза', region: Region.TABRIZ, activity: 'sowing', seasons: ['spring'], workerCount: 4, descRu: 'Посев пшеницы и ячменя.' },
  { id: 'tabriz_harvest', villageName: 'Деревня у Тебриза', region: Region.TABRIZ, activity: 'harvesting', seasons: ['summer', 'autumn'], workerCount: 8, descRu: 'Сбор урожая пшеницы.' },
  { id: 'tabriz_livestock', villageName: 'Деревня у Тебриза', region: Region.TABRIZ, activity: 'tending_livestock', seasons: ['spring', 'summer', 'autumn', 'winter'], workerCount: 3, descRu: 'Уход за овцами и козами.' },
  // Исфахан — окрестности
  { id: 'isfahan_water', villageName: 'Деревня у Исфахана', region: Region.ISFAHAN, activity: 'watering', seasons: ['summer'], workerCount: 5, descRu: 'Полив садов в жару.' },
  { id: 'isfahan_harvest', villageName: 'Деревня у Исфахана', region: Region.ISFAHAN, activity: 'harvesting', seasons: ['autumn'], workerCount: 7, descRu: 'Сбор фруктов и орехов.' },
  { id: 'isfahan_repair', villageName: 'Деревня у Исфахана', region: Region.ISFAHAN, activity: 'repairing', seasons: ['winter'], workerCount: 2, descRu: 'Починка крыш после дождей.' },
  { id: 'isfahan_livestock', villageName: 'Деревня у Исфахана', region: Region.ISFAHAN, activity: 'tending_livestock', seasons: ['spring', 'summer', 'autumn', 'winter'], workerCount: 4, descRu: 'Уход за верблюдами и лошадьми.' },
  // Шираз — сельская местность
  { id: 'shiraz_harvest', villageName: 'Деревня у Шираза', region: Region.SHIRAZ, activity: 'harvesting', seasons: ['summer'], workerCount: 6, descRu: 'Сбор роз и винограда.' },
  { id: 'shiraz_thresh', villageName: 'Деревня у Шираза', region: Region.SHIRAZ, activity: 'threshing', seasons: ['autumn'], workerCount: 4, descRu: 'Обмолот зерна.' },
  { id: 'shiraz_livestock', villageName: 'Деревня у Шираза', region: Region.SHIRAZ, activity: 'tending_livestock', seasons: ['spring', 'summer', 'autumn', 'winter'], workerCount: 3, descRu: 'Уход за овцами.' },
  // Хорасан — дальние деревни
  { id: 'khorasan_plow', villageName: 'Деревня в Хорасане', region: Region.KHORASAN, activity: 'plowing', seasons: ['spring'], workerCount: 3, descRu: 'Пахота в сухой земле.' },
  { id: 'khorasan_harvest', villageName: 'Деревня в Хорасане', region: Region.KHORASAN, activity: 'harvesting', seasons: ['autumn'], workerCount: 4, descRu: 'Сбор зерна и фруктов.' },
  { id: 'khorasan_livestock', villageName: 'Деревня в Хорасане', region: Region.KHORASAN, activity: 'tending_livestock', seasons: ['spring', 'summer', 'autumn', 'winter'], workerCount: 2, descRu: 'Уход за козами.' },
];

export function activitiesForRegion(region: Region): VillageActivity[] {
  return VILLAGE_ACTIVITIES.filter((a) => a.region === region);
}

export function activitiesForSeason(season: Season): VillageActivity[] {
  return VILLAGE_ACTIVITIES.filter((a) => a.seasons.includes(season));
}

export function activitiesForRegionAndSeason(region: Region, season: Season): VillageActivity[] {
  return VILLAGE_ACTIVITIES.filter((a) => a.region === region && a.seasons.includes(season));
}

export function villagesInRegion(region: Region): string[] {
  const set = new Set<string>();
  for (const a of VILLAGE_ACTIVITIES) {
    if (a.region === region) set.add(a.villageName);
  }
  return Array.from(set);
}