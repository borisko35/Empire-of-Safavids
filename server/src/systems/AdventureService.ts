// ============================================================
// Кинематографические приключения — сервис (§420)
// ============================================================
// Отдаёт сцену приключения для оверлея кат-сцен и выдаёт награду за первое
// прохождение. Повторный просмотр разрешён, но награда даётся один раз.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { ADVENTURES, adventureById, type AdventureDef } from '../data/adventures';

export interface AdventureView {
  id: string;
  title: string;
  titleRu: string;
  titleAz: string;
  desc: string;
  descRu: string;
  descAz: string;
  minLevel: number;
  rewardGold: number;
  rewardExp: number;
  completed: boolean;
  eligible: boolean;
}

export class AdventureService {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();

  private async completedIds(characterId: string): Promise<Set<string>> {
    const rows = await this.db.query<{ adventure_id: string }>(
      'SELECT adventure_id FROM character_adventures WHERE character_id = $1',
      [characterId],
    ).catch(() => []);
    return new Set(rows.map((r) => r.adventure_id));
  }

  async status(characterId: string): Promise<{ adventures: AdventureView[] }> {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    const level = character?.level ?? 0;
    const completed = await this.completedIds(characterId);
    return {
      adventures: ADVENTURES.map((a) => ({
        id: a.id,
        title: a.title,
        titleRu: a.titleRu,
        titleAz: a.titleAz,
        desc: a.desc,
        descRu: a.descRu,
        descAz: a.descAz,
        minLevel: a.minLevel,
        rewardGold: a.rewardGold,
        rewardExp: a.rewardExp,
        completed: completed.has(a.id),
        eligible: level >= a.minLevel,
      })),
    };
  }

  private async canPlay(characterId: string, def: AdventureDef): Promise<{ ok: boolean; code?: string }> {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };
    if (character.level < def.minLevel) return { ok: false, code: 'level_too_low' };
    return { ok: true };
  }

  /** Сцена для оверлея кат-сцен. Формат совместим с StoryCutscene. */
  async scene(characterId: string, adventureId: string): Promise<
    | { ok: true; cutscene: Record<string, unknown> }
    | { ok: false; code: string }
  > {
    const def = adventureById(adventureId);
    if (!def) return { ok: false, code: 'unknown_adventure' };
    const check = await this.canPlay(characterId, def);
    if (!check.ok) return { ok: false, code: check.code! };
    return {
      ok: true,
      cutscene: {
        id: def.id,
        title: def.title,
        titleRu: def.titleRu,
        titleAz: def.titleAz,
        chapterId: 'adventures',
        backdrop: def.backdrop,
        lines: def.lines,
      },
    };
  }

  async complete(characterId: string, adventureId: string): Promise<
    | { ok: true; rewarded: boolean; gold?: number; exp?: number }
    | { ok: false; code: string }
  > {
    const def = adventureById(adventureId);
    if (!def) return { ok: false, code: 'unknown_adventure' };
    const check = await this.canPlay(characterId, def);
    if (!check.ok) return { ok: false, code: check.code! };

    // Запись одна: ON CONFLICT DO NOTHING RETURNING отсекает двойную награду
    // при повторном запросе или двойном клике.
    const rows = await this.db.query<{ adventure_id: string }>(
      `INSERT INTO character_adventures (character_id, adventure_id, completed_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (character_id, adventure_id) DO NOTHING
       RETURNING adventure_id`,
      [characterId, adventureId],
    );
    if (rows.length === 0) return { ok: true, rewarded: false };

    try {
      await this.characters.addGoldReward(characterId, def.rewardGold);
      await this.characters.addExperience(characterId, def.rewardExp);
    } catch (e) {
      await this.db.query(
        'DELETE FROM character_adventures WHERE character_id = $1 AND adventure_id = $2',
        [characterId, adventureId],
      ).catch(() => {});
      throw e;
    }
    return { ok: true, rewarded: true, gold: def.rewardGold, exp: def.rewardExp };
  }
}

export const приключения = new AdventureService();
