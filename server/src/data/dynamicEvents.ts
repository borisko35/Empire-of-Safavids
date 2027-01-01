// ============================================================
// Динамические мировые события — Empire of Safavids (§411)
// ============================================================
// Пять событий, которые идут по кругу без участия игрока: нападение
// на город, восстание, нашествие, защита торгового пути и осада.
// Каждое событие поднимает отряд монстров в своём регионе на время;
// игроки сбивают отряд, и все участники получают золото и опыт.
//
// ПОЧЕМУ МОНСТРЫ СУЩЕСТВУЮЩИЕ. Событие не рисует новых врагов: оно
// берёт вид из MONSTERS_DATABASE. Проверка сверяет, что вид есть и его
// регион совпадает с регионом события — иначе клиент не показал бы
// монстра там, где идёт бой.
import { Region } from '../types/game.types';

export interface DynamicEventDef {
  id: string;
  nameRu: string;
  name: string;
  region: Region;
  /** Вид монстра из MONSTERS_DATABASE: его регион обязан совпадать с region */
  monsterId: string;
  count: number;
  /** Радиус кольца вокруг центра региона, метры */
  radius: number;
  durationMs: number;
  /** Награда каждому участнику после победы */
  rewardGold: number;
  rewardExp: number;
  /** Что происходит в мире: показывается игроку в объявлении */
  descRu: string;
}

const MINUTE = 60 * 1000;

export const DYNAMIC_EVENTS: readonly DynamicEventDef[] = [
  {
    id: 'raid_tabriz',
    nameRu: 'Нападение на Тебриз',
    name: 'Raid on Tabriz',
    region: Region.TABRIZ,
    monsterId: 'mob_assassin_acolyte',
    count: 4,
    radius: 30,
    durationMs: 10 * MINUTE,
    rewardGold: 300,
    rewardExp: 500,
    descRu: 'Послушники ассасинов вышли из подземелий к городу. Отбей нападение.',
  },
  {
    id: 'revolt_isfahan',
    nameRu: 'Восстание в Исфахане',
    name: 'Revolt in Isfahan',
    region: Region.ISFAHAN,
    monsterId: 'mob_bandit_warrior',
    count: 4,
    radius: 30,
    durationMs: 10 * MINUTE,
    rewardGold: 250,
    rewardExp: 450,
    descRu: 'Разбойники подняли мятеж на окраинах столицы. Подави восстание.',
  },
  {
    id: 'invasion_mesopotamia',
    nameRu: 'Нашествие дивов',
    name: 'Invasion of the Divs',
    region: Region.MESOPOTAMIA,
    monsterId: 'mob_div_fire',
    count: 3,
    radius: 30,
    durationMs: 12 * MINUTE,
    rewardGold: 500,
    rewardExp: 900,
    descRu: 'Огненные дивы перешли границу Месопотамии. Останови их.',
  },
  {
    id: 'trade_route_isfahan',
    nameRu: 'Защита торгового пути',
    name: 'Defend the trade road',
    region: Region.ISFAHAN,
    monsterId: 'mob_road_bandit',
    count: 5,
    radius: 28,
    durationMs: 10 * MINUTE,
    rewardGold: 250,
    rewardExp: 400,
    descRu: 'Разбойники с большой дороги грабят караваны. Очисти путь.',
  },
  {
    id: 'siege_caucasus',
    nameRu: 'Осада кавказской крепости',
    name: 'Siege of the Caucasus fortress',
    region: Region.CAUCASUS,
    monsterId: 'mob_mongol_raider',
    count: 3,
    radius: 30,
    durationMs: 12 * MINUTE,
    rewardGold: 500,
    rewardExp: 800,
    descRu: 'Монгольские наездники обложили крепость на перевале. Сними осаду.',
  },
];

export function dynamicEventById(id: string): DynamicEventDef | null {
  return DYNAMIC_EVENTS.find((e) => e.id === id) ?? null;
}
