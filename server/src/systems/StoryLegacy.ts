// ============================================================
// Наследие героя — последствия сюжета (§422)
// ============================================================
// Собирает след персонажа в мире: пройденные главы сюжета и сделанные
// исторические выборы. Когда след заметен (два последствия), персонаж
// получает наследие: титул «Наследник Сефевидов», золото и опыт. Один раз.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { CHAPTERS } from '../data/chapters';
import { HISTORICAL_EVENTS } from '../data/historicalEvents';

export const LEGACY_REQUIRED_CONSEQUENCES = 2;
export const LEGACY_TITLE_RU = 'Наследник Сефевидов';
export const LEGACY_TITLE = 'Heir of the Safavids';
export const LEGACY_GOLD = 500;
export const LEGACY_EXP = 500;

export interface LegacyConsequence {
  id: string;
  kind: 'chapter' | 'history';
  title: string;
  titleRu: string;
  titleAz?: string;
  detail?: string;
  detailRu?: string;
  detailAz?: string;
}

export interface LegacyStatus {
  consequences: LegacyConsequence[];
  claimed: boolean;
  eligible: boolean;
  required: number;
  title: string;
  titleRu: string;
  rewardGold: number;
  rewardExp: number;
}

export class StoryLegacy {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();

  async status(characterId: string): Promise<LegacyStatus> {
    const rows = await this.db.query<{ quest_id: string }>(
      "SELECT quest_id FROM character_quests WHERE character_id = $1 AND status = 'completed'",
      [characterId],
    ).catch(() => [] as { quest_id: string }[]);
    const done = new Set(rows.map((r) => r.quest_id));

    const consequences: LegacyConsequence[] = [];
    for (const ch of [...CHAPTERS].sort((a, b) => a.order - b.order)) {
      if (ch.quests.length && ch.quests.every((q) => done.has(q))) {
        consequences.push({
          id: `chapter:${ch.id}`,
          kind: 'chapter',
          title: ch.title,
          titleRu: ch.titleRu,
          detail: ch.description,
          detailRu: ch.descriptionRu,
        });
      }
    }

    const choices = await this.db.query<{ event_id: string; choice_id: string }>(
      'SELECT event_id, choice_id FROM character_history WHERE character_id = $1',
      [characterId],
    ).catch(() => [] as { event_id: string; choice_id: string }[]);
    for (const row of choices) {
      const ev = HISTORICAL_EVENTS.find((e) => e.id === row.event_id);
      const choice = ev?.choices.find((c) => c.id === row.choice_id);
      if (!ev || !choice) continue;
      consequences.push({
        id: `history:${ev.id}`,
        kind: 'history',
        title: ev.title,
        titleRu: ev.titleRu,
        titleAz: ev.titleAz,
        detail: choice.outcome,
        detailRu: choice.outcomeRu,
        detailAz: choice.outcomeAz,
      });
    }

    const claimedRow = await this.db.queryOne<{ character_id: string }>(
      'SELECT character_id FROM character_legacy WHERE character_id = $1',
      [characterId],
    ).catch(() => null);

    return {
      consequences,
      claimed: Boolean(claimedRow),
      eligible: !claimedRow && consequences.length >= LEGACY_REQUIRED_CONSEQUENCES,
      required: LEGACY_REQUIRED_CONSEQUENCES,
      title: LEGACY_TITLE,
      titleRu: LEGACY_TITLE_RU,
      rewardGold: LEGACY_GOLD,
      rewardExp: LEGACY_EXP,
    };
  }

  async claim(characterId: string): Promise<
    | { ok: true; rewarded: boolean; title: string; titleRu: string; gold?: number; exp?: number }
    | { ok: false; code: 'not_eligible' | 'already_claimed' }
  > {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'not_eligible' };
    const st = await this.status(characterId);
    if (st.claimed) return { ok: false, code: 'already_claimed' };
    if (!st.eligible) return { ok: false, code: 'not_eligible' };

    const rows = await this.db.query<{ character_id: string }>(
      `INSERT INTO character_legacy (character_id, title, granted_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (character_id) DO NOTHING
       RETURNING character_id`,
      [characterId, LEGACY_TITLE_RU],
    );
    if (rows.length === 0) return { ok: false, code: 'already_claimed' };

    try {
      await this.db.query(
        'INSERT INTO character_titles (character_id, title) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [characterId, LEGACY_TITLE_RU],
      ).catch(() => {});
      await this.characters.addGoldReward(characterId, LEGACY_GOLD);
      await this.characters.addExperience(characterId, LEGACY_EXP);
    } catch (e) {
      await this.db.query('DELETE FROM character_legacy WHERE character_id = $1', [characterId]).catch(() => {});
      throw e;
    }
    return { ok: true, rewarded: true, title: LEGACY_TITLE, titleRu: LEGACY_TITLE_RU, gold: LEGACY_GOLD, exp: LEGACY_EXP };
  }
}

export const наследие = new StoryLegacy();
