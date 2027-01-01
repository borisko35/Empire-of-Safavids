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
}

export const бестиарий = new Bestiary();
