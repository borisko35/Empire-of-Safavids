// ============================================================
// Живая история Сефевидов (§417)
// ============================================================
// Игрок делает исторический выбор. Он остаётся за персонажем,
// меняет репутацию фракции, даёт титул и награду. Другие игроки
// видят, сколько героев выбрали каждый путь.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { ReputationService } from '../services/ReputationService';
import { HISTORICAL_EVENTS, historicalEventById, type HistoricalEventDef, type HistoricalChoice } from '../data/historicalEvents';
import { ITEMS_DATABASE } from '../data/items';
import { logger } from '../utils/logger';

export interface HistoryChoiceView extends HistoricalChoice {
  votes: number;
  chosenByMe: boolean;
}

export interface HistoryEventView extends Omit<HistoricalEventDef, 'choices'> {
  choices: HistoryChoiceView[];
  chosenChoiceId: string | null;
  eligible: boolean;
}

export interface HistoryStatus {
  events: HistoryEventView[];
  totalChoices: number;
}

export class LivingHistory {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();
  private reputation = new ReputationService();

  async status(characterId: string): Promise<HistoryStatus> {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    const level = character?.level ?? 1;
    const mine = await this.db.query<{ event_id: string; choice_id: string }>(
      'SELECT event_id, choice_id FROM character_history WHERE character_id = $1',
      [characterId],
    ).catch(() => [] as { event_id: string; choice_id: string }[]);
    const myChoice = new Map(mine.map((r) => [r.event_id, r.choice_id]));
    const votes = await this.db.query<{ event_id: string; choice_id: string; votes: number }>(
      'SELECT event_id, choice_id, COUNT(*)::int AS votes FROM character_history GROUP BY event_id, choice_id',
    ).catch(() => [] as { event_id: string; choice_id: string; votes: number }[]);
    const voteMap = new Map(votes.map((r) => [`${r.event_id}:${r.choice_id}`, Number(r.votes)]));

    const events: HistoryEventView[] = HISTORICAL_EVENTS.map((e) => ({
      ...e,
      choices: e.choices.map((c) => ({
        ...c,
        votes: voteMap.get(`${e.id}:${c.id}`) ?? 0,
        chosenByMe: myChoice.get(e.id) === c.id,
      })),
      chosenChoiceId: myChoice.get(e.id) ?? null,
      eligible: level >= e.minLevel,
    }));
    return { events, totalChoices: mine.length };
  }

  async choose(characterId: string, eventId: string, choiceId: string): Promise<
    | { ok: true; event: HistoricalEventDef; choice: HistoricalChoice; reputation: { newRep: number; rankUp: boolean; newRank?: string }; status: HistoryStatus }
    | { ok: false; code: 'unknown_event' | 'unknown_choice' | 'level_too_low' | 'already_chosen' | 'no_character' }
  > {
    const event = historicalEventById(eventId);
    if (!event) return { ok: false, code: 'unknown_event' };
    const choice = event.choices.find((c) => c.id === choiceId);
    if (!choice) return { ok: false, code: 'unknown_choice' };
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };
    if (character.level < event.minLevel) return { ok: false, code: 'level_too_low' };

    // Сначала запись выбора: повторное или двойное нажатие не выдаст награду дважды.
    const вставка = await this.db.query<{ event_id: string }>(
      `INSERT INTO character_history (character_id, event_id, choice_id, chosen_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (character_id, event_id) DO NOTHING
       RETURNING event_id`,
      [characterId, event.id, choice.id],
    );
    if (вставка.length === 0) return { ok: false, code: 'already_chosen' };

    try {
      const reputation = await this.reputation.addReputation(characterId, choice.faction, choice.rep);
      await this.db.query(
        'INSERT INTO character_titles (character_id, title) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [characterId, choice.title],
      ).catch(() => {});
      if (choice.gold) await this.characters.addGoldReward(characterId, choice.gold);
      if (choice.exp) await this.characters.addExperience(characterId, choice.exp);
      if (choice.itemId && ITEMS_DATABASE[choice.itemId]) {
        await this.characters.addItems(characterId, [{ itemId: choice.itemId, qty: choice.qty ?? 1 }]);
      }
      logger.info(`[History] ${characterId}: ${event.id} -> ${choice.id} (${choice.branch})`);
      return { ok: true, event, choice, reputation, status: await this.status(characterId) };
    } catch (e) {
      // Награда не выдана — снимаем выбор, чтобы его можно было сделать снова.
      await this.db.query(
        'DELETE FROM character_history WHERE character_id = $1 AND event_id = $2',
        [characterId, event.id],
      ).catch(() => {});
      throw e;
    }
  }
}

export const история = new LivingHistory();
