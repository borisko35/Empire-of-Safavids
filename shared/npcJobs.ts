// ============================================================
// Работа NPC — Empire of Safavids
// ============================================================
// Занятия и доходы NPC.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: работы берутся из одного места.

export type JobType = 'merchant' | 'guard' | 'farmer' | 'artisan' | 'scholar' | 'healer' | 'teacher';

export interface Job {
  type: JobType;
  nameRu: string;
  incomePerDay: number;
  requiresAge: number;
}

export const JOBS: readonly Job[] = [
  { type: 'merchant', nameRu: 'Купец', incomePerDay: 20, requiresAge: 18 },
  { type: 'guard', nameRu: 'Стражник', incomePerDay: 15, requiresAge: 18 },
  { type: 'farmer', nameRu: 'Крестьянин', incomePerDay: 8, requiresAge: 16 },
  { type: 'artisan', nameRu: 'Ремесленник', incomePerDay: 12, requiresAge: 16 },
  { type: 'scholar', nameRu: 'Учёный', incomePerDay: 18, requiresAge: 20 },
  { type: 'healer', nameRu: 'Целитель', incomePerDay: 14, requiresAge: 20 },
  { type: 'teacher', nameRu: 'Наставник', incomePerDay: 10, requiresAge: 20 },
];

export function jobByType(type: JobType): Job | null {
  return JOBS.find(j => j.type === type) ?? null;
}

export function canWork(job: Job, age: number): boolean {
  return age >= job.requiresAge;
}

export function jobList(): JobType[] {
  return ['merchant', 'guard', 'farmer', 'artisan', 'scholar', 'healer', 'teacher'];
}
