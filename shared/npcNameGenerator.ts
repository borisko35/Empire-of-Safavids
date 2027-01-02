// ============================================================
// Имена NPC — Empire of Safavids
// ============================================================
// Генерация имён по полу.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: имена берутся из одного места.

const MALE_NAMES = ['Али', 'Хасан', 'Мухаммад', 'Хусейн', 'Реза', 'Ахмад', 'Исмаил', 'Тахир'];
const FEMALE_NAMES = ['Фатима', 'Зейнаб', 'Мариам', 'Хадиджа', 'Лейла', 'Сара', 'Нурия', 'Ширин'];

export function randomName(gender: 'male' | 'female' | 'child', rng: () => number): string {
  const pool = gender === 'female' ? FEMALE_NAMES : MALE_NAMES;
  return pool[Math.floor(rng() * pool.length)];
}

export function namePool(gender: 'male' | 'female'): string[] {
  return gender === 'female' ? [...FEMALE_NAMES] : [...MALE_NAMES];
}

export function nameList(): string[] {
  return [...MALE_NAMES, ...FEMALE_NAMES];
}
