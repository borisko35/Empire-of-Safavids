// ============================================================
// Бестиарий — журнал охотника (§425)
// ============================================================
// Каждое убийство монстра записывается в журнал персонажа. Первое
// убийство вида открывает запись и даёт небольшой опыт, следующие
// увеличивают счётчик. Список видов берётся из MONSTERS_DATABASE, чтобы
// бестиарий не разошёлся с миром.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { MONSTERS_DATABASE } from '../data/monsters';
import type { Region } from '../types/game.types';

export const BESTIARY_FIRST_KILL_EXP = 25;

/** Ступени награды за число открытых видов (§427) */
export const BESTIARY_MILESTONES: readonly { count: number; gold: number; exp: number }[] = [
  { count: 5, gold: 100, exp: 100 },
  { count: 10, gold: 250, exp: 250 },
  { count: 15, gold: 500, exp: 500 },
  { count: 20, gold: 800, exp: 800 },
  { count: 25, gold: 1200, exp: 1200 },
  { count: 30, gold: 2000, exp: 2000 },
];

export interface BestiaryMilestone {
  count: number;
  gold: number;
  exp: number;
  reached: boolean;
  claimed: boolean;
}

export interface BestiaryMilestones {
  discovered: number;
  milestones: BestiaryMilestone[];
}

export interface BestiaryEntry {
  id: string;
  nameRu: string;
  name: string;
  level: number;
  type: string;
  region: Region;
  description: string;
  kills: number;
  discovered: boolean;
}

export interface BestiaryList {
  discovered: number;
  total: number;
  entries: BestiaryEntry[];
}

export class Bestiary {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();

  /** Записать убийство. Возвращает true, если вид открыт впервые. */
  async recordKill(characterId: string, monsterId: string): Promise<boolean> {
    if (!MONSTERS_DATABASE[monsterId]) return false;
    const row = await this.db.queryOne<{ kills: number }>(
      `INSERT INTO bestiary_kills (character_id, monster_id, kills, first_kill_at, last_kill_at)
       VALUES ($1, $2, 1, NOW(), NOW())
       ON CONFLICT (character_id, monster_id) DO UPDATE
         SET kills = bestiary_kills.kills + 1, last_kill_at = NOW()
       RETURNING kills`,
      [characterId, monsterId],
    );
    const first = Number(row?.kills ?? 0) === 1;
    if (first) {
      await this.characters.addExperience(characterId, BESTIARY_FIRST_KILL_EXP).catch(() => {});
    }
    return first;
  }

  async list(characterId: string): Promise<BestiaryList> {
    const rows = await this.db.query<{ monster_id: string; kills: number }>(
      'SELECT monster_id, kills FROM bestiary_kills WHERE character_id = $1',
      [characterId],
    ).catch(() => []);
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.monster_id, Number(r.kills));

    const entries: BestiaryEntry[] = Object.values(MONSTERS_DATABASE).map((m) => ({
      id: m.id,
      nameRu: m.nameRu,
      name: m.name,
      level: m.level,
      type: m.type,
      region: m.region,
      description: m.description,
      kills: counts.get(m.id) ?? 0,
      discovered: counts.has(m.id),
    }));
    entries.sort((a, b) => {
      if (a.discovered !== b.discovered) return a.discovered ? -1 : 1;
      if (a.level !== b.level) return a.level - b.level;
      return a.nameRu.localeCompare(b.nameRu, 'ru');
    });
    return {
      discovered: entries.filter((e) => e.discovered).length,
      total: entries.length,
      entries,
    };
  }

  async milestones(characterId: string): Promise<BestiaryMilestones> {
    const list = await this.list(characterId);
    const rows = await this.db.query<{ milestone: number }>(
      'SELECT milestone FROM bestiary_milestones WHERE character_id = $1',
      [characterId],
    ).catch(() => []);
    const claimed = new Set(rows.map((r) => Number(r.milestone)));
    return {
      discovered: list.discovered,
      milestones: BESTIARY_MILESTONES.map((m) => ({
        ...m,
        reached: list.discovered >= m.count,
        claimed: claimed.has(m.count),
      })),
    };
  }

  async claimMilestone(characterId: string, count: number): Promise<
    | { ok: true; gold: number; exp: number }
    | { ok: false; code: 'bad_milestone' | 'not_reached' | 'already_claimed' }
  > {
    const def = BESTIARY_MILESTONES.find((m) => m.count === Number(count));
    if (!def) return { ok: false, code: 'bad_milestone' };
    const list = await this.list(characterId);
    if (list.discovered < def.count) return { ok: false, code: 'not_reached' };
    const inserted = await this.db.query<{ milestone: number }>(
      `INSERT INTO bestiary_milestones (character_id, milestone, claimed_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (character_id, milestone) DO NOTHING
       RETURNING milestone`,
      [characterId, def.count],
    ).catch(() => []);
    if (!inserted.length) return { ok: false, code: 'already_claimed' };
    await this.characters.addGoldReward(characterId, def.gold);
    await this.characters.addExperience(characterId, def.exp);
    return { ok: true, gold: def.gold, exp: def.exp };
  }
}

export const бестиарий = new Bestiary();
