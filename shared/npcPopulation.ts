// ============================================================
// Живое население Сефевидской империи — Empire of Safavids
// ============================================================
// Типы, категории и расписания NPC. Сервер создаёт NPC,
// клиент рисует их по тем же данным.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: категории и расписания берутся из одного места.

export type Gender = 'male' | 'female' | 'child';

export type AgeCategory =
  | 'infant'
  | 'child'
  | 'teen'
  | 'adult'
  | 'elder';

export type Occupation =
  | 'merchant'
  | 'guard'
  | 'blacksmith'
  | 'farmer'
  | 'scholar'
  | 'stable_hand'
  | 'elder'
  | 'cleric'
  | 'weaver'
  | 'baker'
  | 'healer'
  | 'noble'
  | 'student'
  | 'apprentice';

export interface NpcAppearance {
  /** Цвет одежды (hex) */
  clothingColor: string;
  /** Рост (относительный) */
  height: number;
  /** Есть ли борода (для мужчин) */
  hasBeard: boolean;
}

export interface ScheduleEntry {
  fromHour: number;
  toHour: number;
  activity: string;
  descRu: string;
}

export interface NpcCharacter {
  id: string;
  nameRu: string;
  gender: Gender;
  age: number;
  ageCategory: AgeCategory;
  occupation: Occupation;
  homeId: string;
  schedule: ScheduleEntry[];
  appearance: NpcAppearance;
}

export function ageCategoryFromAge(age: number): AgeCategory {
  if (age < 3) return 'infant';
  if (age < 12) return 'child';
  if (age < 18) return 'teen';
  if (age < 60) return 'adult';
  return 'elder';
}

export function isChild(npc: NpcCharacter): boolean {
  return npc.ageCategory === 'child' || npc.ageCategory === 'infant' || npc.ageCategory === 'teen';
}

export function isAdult(npc: NpcCharacter): boolean {
  return npc.ageCategory === 'adult' || npc.ageCategory === 'elder';
}

export function occupationsForGender(gender: Gender, age: AgeCategory): Occupation[] {
  if (age === 'child' || age === 'infant' || age === 'teen') {
    return ['student', 'apprentice'];
  }
  if (gender === 'male') {
    return ['merchant', 'guard', 'blacksmith', 'farmer', 'scholar', 'stable_hand', 'elder', 'cleric'];
  }
  if (gender === 'female') {
    return ['merchant', 'weaver', 'baker', 'healer', 'noble', 'farmer'];
  }
  return [];
}

export function defaultSchedule(occupation: Occupation, age: AgeCategory): ScheduleEntry[] {
  const base: ScheduleEntry[] = [
    { fromHour: 6, toHour: 8, activity: 'waking', descRu: 'Просыпается' },
    { fromHour: 8, toHour: 12, activity: 'working', descRu: 'Работает' },
    { fromHour: 12, toHour: 13, activity: 'eating', descRu: 'Обедает' },
    { fromHour: 13, toHour: 18, activity: 'working', descRu: 'Продолжает занятия' },
    { fromHour: 18, toHour: 21, activity: 'socializing', descRu: 'Общается' },
    { fromHour: 21, toHour: 6, activity: 'sleeping', descRu: 'Спит' },
  ];

  if (age === 'child' || age === 'teen') {
    return [
      { fromHour: 7, toHour: 8, activity: 'waking', descRu: 'Просыпается' },
      { fromHour: 8, toHour: 12, activity: 'studying', descRu: 'Учится' },
      { fromHour: 12, toHour: 13, activity: 'eating', descRu: 'Обедает' },
      { fromHour: 13, toHour: 17, activity: 'playing', descRu: 'Играет' },
      { fromHour: 17, toHour: 19, activity: 'helping', descRu: 'Помогает взрослым' },
      { fromHour: 19, toHour: 21, activity: 'socializing', descRu: 'Общается' },
      { fromHour: 21, toHour: 7, activity: 'sleeping', descRu: 'Спит' },
    ];
  }

  if (occupation === 'merchant') {
    return [
      { fromHour: 6, toHour: 8, activity: 'waking', descRu: 'Просыпается' },
      { fromHour: 8, toHour: 18, activity: 'trading', descRu: 'Торгует' },
      { fromHour: 18, toHour: 20, activity: 'eating', descRu: 'Ужинает' },
      { fromHour: 20, toHour: 22, activity: 'socializing', descRu: 'Общается' },
      { fromHour: 22, toHour: 6, activity: 'sleeping', descRu: 'Спит' },
    ];
  }

  return base;
}

export function generateNpc(
  id: string,
  nameRu: string,
  gender: Gender,
  age: number,
  occupation: Occupation,
  homeId: string
): NpcCharacter {
  const ageCategory = ageCategoryFromAge(age);
  const appearance: NpcAppearance = {
    clothingColor: gender === 'male' ? '#8b4513' : gender === 'female' ? '#cd853f' : '#deb887',
    height: age < 12 ? 0.6 : age < 18 ? 0.8 : 1.0,
    hasBeard: gender === 'male' && age >= 18,
  };

  return {
    id,
    nameRu,
    gender,
    age,
    ageCategory,
    occupation,
    homeId,
    schedule: defaultSchedule(occupation, ageCategory),
    appearance,
  };
}

export function activityAtHour(npc: NpcCharacter, hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  for (const entry of npc.schedule) {
    if (entry.fromHour <= entry.toHour) {
      if (h >= entry.fromHour && h < entry.toHour) return entry.activity;
    } else {
      if (h >= entry.fromHour || h < entry.toHour) return entry.activity;
    }
  }
  return 'resting';
}

export function npcPopulationList(): string[] {
  return ['male', 'female', 'child'];
}
