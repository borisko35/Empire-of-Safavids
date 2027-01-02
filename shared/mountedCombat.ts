// ============================================================
// Бой верхом — Empire of Safavids
// ============================================================
// Игрок, сидящий на скакуне, получает доступ к особым атакам
// и бонусам. Бой верхом отличается от пешего: больше скорость,
// но меньше манёвренность.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер применяет бонусы и проверяет античитом, клиент
// рисует анимации и индикаторы.

export interface MountedAbility {
  id: string;
  nameRu: string;
  name: string;
  /** Тип способности */
  type: 'attack' | 'charge' | 'defend' | 'skill';
  /** Множитель урона (1 = базовый) */
  damageMultiplier: number;
  /** Дальность атаки */
  range: number;
  /** Время перезарядки, мс */
  cooldownMs: number;
  /** Требуемый уровень скакуна */
  mountLevel: number;
  /** Описание */
  descRu: string;
}

export const MOUNTED_ABILITIES: readonly MountedAbility[] = [
  { id: 'mount_charge', nameRu: 'Конный натиск', name: 'Mounted Charge', type: 'charge', damageMultiplier: 2.0, range: 8, cooldownMs: 8000, mountLevel: 1, descRu: 'Скакун разгоняется и наносит двойной урон при столкновении.' },
  { id: 'mount_slash', nameRu: 'Удар с седла', name: 'Saddle Slash', type: 'attack', damageMultiplier: 1.3, range: 3, cooldownMs: 1500, mountLevel: 1, descRu: 'Быстрый удар с седла, бонус к урону от скорости скакуна.' },
  { id: 'mount_lance', nameRu: 'Копьё', name: 'Lance Thrust', type: 'attack', damageMultiplier: 1.8, range: 5, cooldownMs: 3000, mountLevel: 5, descRu: 'Длинный выпад копьём, высокий урон, но долгая перезарядка.' },
  { id: 'mount_shield', nameRu: 'Щит с седла', name: 'Saddle Shield', type: 'defend', damageMultiplier: 0, range: 0, cooldownMs: 5000, mountLevel: 3, descRu: 'Поднимает щит, блокирует 80% урона на 3 секунды.' },
  { id: 'mount_leap', nameRu: 'Прыжок скакуна', name: 'Mount Leap', type: 'skill', damageMultiplier: 1.5, range: 6, cooldownMs: 6000, mountLevel: 5, descRu: 'Скакун прыгает через цель, нанося урон в полёте.' },
  { id: 'mount_trample', nameRu: 'Топот', name: 'Trample', type: 'skill', damageMultiplier: 1.2, range: 4, cooldownMs: 4000, mountLevel: 2, descRu: 'Скакун топчет врагов вокруг, урон по площади.' },
];

export function mountedAbilityById(id: string): MountedAbility | null {
  return MOUNTED_ABILITIES.find((a) => a.id === id) ?? null;
}

export function abilitiesForMountLevel(level: number): MountedAbility[] {
  return MOUNTED_ABILITIES.filter((a) => a.mountLevel <= level);
}

export function abilitiesByType(type: MountedAbility['type']): MountedAbility[] {
  return MOUNTED_ABILITIES.filter((a) => a.type === type);
}

/** Множитель скорости атаки верхом */
export const MOUNTED_SPEED_BONUS = 1.3;

/** Штраф к точности при атаке верхом */
export const MOUNTED_ACCURACY_PENALTY = 0.85;

/** Минимальный уровень скакуна для боя верхом */
export const MIN_MOUNT_LEVEL_FOR_COMBAT = 1;