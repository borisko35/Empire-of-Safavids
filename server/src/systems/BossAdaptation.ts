// ============================================================
// Адаптивные боссы — Empire of Safavids (§413)
// ============================================================
// Босс запоминает, как группа его бьёт: вплотную или издали, сколько
// бойцов в бою. По этим признакам меняется вес его способностей:
//   anti_range  — группа бьёт издали: босс чаще берёт дальние навыки
//                 и замедление/страх, чтобы дотянуться до стрелков;
//   anti_melee  — группа рубит вплотную: босс чаще берёт площадь;
//   anti_group  — бойцов трое и больше: площадь важнее одиночного удара.
// Чистые функции: считаются без базы и без ИИ, проверяются напрямую.
export type BossStance = 'balanced' | 'anti_range' | 'anti_melee' | 'anti_group';

export interface BossMemory {
  closeHits: number;
  farHits: number;
  skillHits: number;
}

export function emptyBossMemory(): BossMemory {
  return { closeHits: 0, farHits: 0, skillHits: 0 };
}

/** Заметить удар игрока по боссу: близко/издали и навыком/обычным ударом. */
export function recordBossHit(memory: BossMemory, hit: { distance: number; usedSkill: boolean }): void {
  if (hit.usedSkill) memory.skillHits++;
  if (hit.distance <= 5) memory.closeHits++;
  else memory.farHits++;
}

/** Стойка босса по накопленным ударам и числу бойцов в бою. */
export function bossStance(memory: BossMemory, participants: number): BossStance {
  if (participants >= 3) return 'anti_group';
  const total = memory.closeHits + memory.farHits;
  if (total >= 4 && memory.farHits > memory.closeHits * 1.5) return 'anti_range';
  if (total >= 4 && memory.closeHits > memory.farHits * 1.5) return 'anti_melee';
  return 'balanced';
}

/**
 * Во сколько раз чаще босс берёт эту способность в данной стойке.
 * Единица — без изменений; копии в выборке дают тот же эффект, что вес.
 */
export function bossSkillBonus(
  skill: { damage: number; range: number; aoe: boolean; effect?: string },
  stance: BossStance,
): number {
  if (stance === 'anti_range') {
    let bonus = 1;
    if (skill.range >= 8) bonus += 1;
    if (skill.effect === 'slow' || skill.effect === 'stun' || skill.effect === 'fear') bonus += 1;
    return bonus;
  }
  if (stance === 'anti_melee') {
    let bonus = 1;
    if (skill.aoe) bonus += 2;
    else if (skill.range <= 5 && skill.damage > 0) bonus += 1;
    return bonus;
  }
  if (stance === 'anti_group') {
    return skill.aoe ? 3 : 1;
  }
  return 1;
}
