// ============================================================
// Баффы и дебаффы — Empire of Safavids
// ============================================================
// Баффы усиливают персонажа, дебаффы ослабляют. Могут быть
// временными или постоянными. Стекаются или заменяют друг друга.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинакowo на обеих
// сторонах: сервер применяет эффекты, клиент рисует индикаторы.

export type BuffType = 'buff' | 'debuff';

export interface Buff {
  id: string;
  nameRu: string;
  type: BuffType;
  /** Длительность (мс), 0 = постоянный */
  duration: number;
  /** Модификатор урона (1 = без изменений) */
  damageMod: number;
  /** Модификатор защиты (1 = без изменений) */
  defenseMod: number;
  /** Модификатор скорости (1 = без изменений) */
  speedMod: number;
  /** Модификатор регенерации HP (в секунду) */
  hpRegen: number;
  /** Стекается ли */
  stackable: boolean;
  /** Максимальное количество стаков */
  maxStacks: number;
  /** Описание */
  descRu: string;
}

export const BUFFS: readonly Buff[] = [
  { id: 'strength_potion', nameRu: 'Зелье силы', type: 'buff', duration: 300000, damageMod: 1.2, defenseMod: 1.0, speedMod: 1.0, hpRegen: 0, stackable: false, maxStacks: 1, descRu: '+20% урона на 5 минут' },
  { id: 'shield_spell', nameRu: 'Заклинание щита', type: 'buff', duration: 120000, damageMod: 1.0, defenseMod: 1.5, speedMod: 1.0, hpRegen: 0, stackable: false, maxStacks: 1, descRu: '+50% защиты на 2 минуты' },
  { id: 'haste', nameRu: 'Ускорение', type: 'buff', duration: 60000, damageMod: 1.0, defenseMod: 1.0, speedMod: 1.3, hpRegen: 0, stackable: false, maxStacks: 1, descRu: '+30% скорости на 1 минуту' },
  { id: 'regeneration', nameRu: 'Регенерация', type: 'buff', duration: 180000, damageMod: 1.0, defenseMod: 1.0, speedMod: 1.0, hpRegen: 5, stackable: true, maxStacks: 3, descRu: '+5 HP/с на 3 минуты, стекается' },
  { id: 'poison', nameRu: 'Яд', type: 'debuff', duration: 30000, damageMod: 1.0, defenseMod: 1.0, speedMod: 1.0, hpRegen: -3, stackable: true, maxStacks: 5, descRu: '-3 HP/с на 30 секунд, стекается' },
  { id: 'slow', nameRu: 'Замедление', type: 'debuff', duration: 15000, damageMod: 1.0, defenseMod: 1.0, speedMod: 0.7, hpRegen: 0, stackable: false, maxStacks: 1, descRu: '-30% скорости на 15 секунд' },
  { id: 'weakness', nameRu: 'Слабость', type: 'debuff', duration: 20000, damageMod: 0.8, defenseMod: 1.0, speedMod: 1.0, hpRegen: 0, stackable: false, maxStacks: 1, descRu: '-20% урона на 20 секунд' },
  { id: 'stun', nameRu: 'Оглушение', type: 'debuff', duration: 2000, damageMod: 0, defenseMod: 1.0, speedMod: 0, hpRegen: 0, stackable: false, maxStacks: 1, descRu: 'Невозможность действовать на 2 секунды' },
  { id: 'bleed', nameRu: 'Кровотечение', type: 'debuff', duration: 10000, damageMod: 1.0, defenseMod: 1.0, speedMod: 1.0, hpRegen: -2, stackable: true, maxStacks: 3, descRu: '-2 HP/с на 10 секунд, стекается' },
];

export interface ActiveBuff {
  buffId: string;
  stacks: number;
  startTime: number;
  endTime: number;
}

export function buffById(id: string): Buff | null {
  return BUFFS.find((b) => b.id === id) ?? null;
}

export function buffsByType(type: BuffType): Buff[] {
  return BUFFS.filter((b) => b.type === type);
}

export function isBuffActive(buff: ActiveBuff, currentTime: number): boolean {
  return buff.endTime === 0 || currentTime < buff.endTime;
}

export function remainingBuffTime(buff: ActiveBuff, currentTime: number): number {
  if (buff.endTime === 0) return Infinity;
  return Math.max(0, buff.endTime - currentTime);
}

export function calculateDamageMod(buffs: ActiveBuff[], currentTime: number): number {
  let mod = 1.0;
  for (const ab of buffs) {
    if (!isBuffActive(ab, currentTime)) continue;
    const buff = buffById(ab.buffId);
    if (buff) mod *= buff.damageMod ** ab.stacks;
  }
  return mod;
}

export function calculateDefenseMod(buffs: ActiveBuff[], currentTime: number): number {
  let mod = 1.0;
  for (const ab of buffs) {
    if (!isBuffActive(ab, currentTime)) continue;
    const buff = buffById(ab.buffId);
    if (buff) mod *= buff.defenseMod ** ab.stacks;
  }
  return mod;
}

export function calculateSpeedMod(buffs: ActiveBuff[], currentTime: number): number {
  let mod = 1.0;
  for (const ab of buffs) {
    if (!isBuffActive(ab, currentTime)) continue;
    const buff = buffById(ab.buffId);
    if (buff) mod *= buff.speedMod ** ab.stacks;
  }
  return mod;
}

export function calculateHpRegen(buffs: ActiveBuff[], currentTime: number): number {
  let regen = 0;
  for (const ab of buffs) {
    if (!isBuffActive(ab, currentTime)) continue;
    const buff = buffById(ab.buffId);
    if (buff) regen += buff.hpRegen * ab.stacks;
  }
  return regen;
}

export function canStack(buff: Buff, currentStacks: number): boolean {
  if (!buff.stackable) return currentStacks === 0;
  return currentStacks < buff.maxStacks;
}