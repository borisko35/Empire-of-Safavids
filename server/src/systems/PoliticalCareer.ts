// ============================================================
// «Путь шаха» — Empire of Safavids (§412, §419)
// ============================================================
// Путь от простого сословия до государственного деятеля. Восемь ступеней:
// крестьянин или ремесленник, торговец, воин, командир отряда, военачальник,
// наместник провинции, влиятельный государственный деятель. Ступень одна,
// даётся по уровню и репутации фракции. Раз в 20 часов приносит жалованье:
// золото через addGoldReward (сезонный множитель — правило проекта),
// опыт через addExperience.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { ReputationService } from '../services/ReputationService';

export type PoliticalPostId =
  | 'peasant'
  | 'artisan'
  | 'merchant'
  | 'warrior'
  | 'squad_commander'
  | 'voivode'
  | 'governor'
  | 'statesman';

export interface PoliticalPostDef {
  id: PoliticalPostId;
  title: string;
  titleRu: string;
  minLevel: number;
  faction: string;
  minRep: number;
  salaryGold: number;
  salaryExp: number;
  needsCity: boolean;
}

export const POLITICAL_POSTS: readonly PoliticalPostDef[] = [
  { id: 'peasant', title: 'Peasant', titleRu: 'Крестьянин', minLevel: 1, faction: 'qizilbash', minRep: 0, salaryGold: 10, salaryExp: 10, needsCity: false },
  { id: 'artisan', title: 'Artisan', titleRu: 'Ремесленник', minLevel: 1, faction: 'merchants', minRep: 0, salaryGold: 15, salaryExp: 15, needsCity: false },
  { id: 'merchant', title: 'Merchant', titleRu: 'Торговец', minLevel: 5, faction: 'merchants', minRep: 100, salaryGold: 40, salaryExp: 40, needsCity: false },
  { id: 'warrior', title: 'Warrior', titleRu: 'Воин', minLevel: 10, faction: 'qizilbash', minRep: 150, salaryGold: 80, salaryExp: 80, needsCity: false },
  { id: 'squad_commander', title: 'Squad Commander', titleRu: 'Командир отряда', minLevel: 18, faction: 'qizilbash', minRep: 300, salaryGold: 150, salaryExp: 150, needsCity: false },
  { id: 'voivode', title: 'Army Voivode', titleRu: 'Военачальник', minLevel: 28, faction: 'qizilbash', minRep: 500, salaryGold: 250, salaryExp: 250, needsCity: false },
  { id: 'governor', title: 'Province Governor', titleRu: 'Наместник провинции', minLevel: 38, faction: 'qizilbash', minRep: 700, salaryGold: 400, salaryExp: 400, needsCity: true },
  { id: 'statesman', title: 'Statesman', titleRu: 'Государственный деятель', minLevel: 48, faction: 'merchants', minRep: 1000, salaryGold: 650, salaryExp: 650, needsCity: false },
];

/** Города, которыми можно управлять. Ключи совпадают с ключами перевода регионов. */
export const POLITICAL_CITIES = ['isfahan', 'tabriz', 'shiraz', 'herat'] as const;

/** Жалованье раз в 20 часов: сутки с запасом на заход в разное время. */
export const SALARY_INTERVAL_MS = 20 * 60 * 60 * 1000;

export function postById(id: string): PoliticalPostDef | null {
  return POLITICAL_POSTS.find((p) => p.id === id) ?? null;
}

export interface PoliticalPostView extends PoliticalPostDef {
  eligible: boolean;
  reason: string | null;
}

export interface PoliticalStatus {
  post: {
    id: PoliticalPostId;
    title: string;
    titleRu: string;
    city: string | null;
    salaryGold: number;
    salaryExp: number;
  } | null;
  posts: PoliticalPostView[];
  cities: readonly string[];
  salaryReady: boolean;
  nextSalaryAt: number | null;
}

export class PoliticalCareer {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();
  private reputation = new ReputationService();

  async status(characterId: string): Promise<PoliticalStatus> {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    const level = character?.level ?? 0;
    const reps = await this.reputation.getReputation(characterId).catch(() => [] as { faction: string; reputation: number }[]);
    const repMap = new Map(reps.map((r) => [r.faction, r.reputation]));

    const row = await this.db.queryOne<{ post: string; city: string | null; last_salary_at: Date | null }>(
      'SELECT post, city, last_salary_at FROM character_politics WHERE character_id = $1',
      [characterId],
    ).catch(() => null);

    const posts: PoliticalPostView[] = POLITICAL_POSTS.map((p) => {
      const rep = repMap.get(p.faction) ?? 0;
      const reason = level < p.minLevel
        ? 'level'
        : rep < p.minRep ? 'reputation' : null;
      return { ...p, eligible: reason === null, reason };
    });

    const current = row ? postById(row.post) : null;
    const last = row?.last_salary_at ? new Date(row.last_salary_at).getTime() : 0;
    const nextSalaryAt = current ? (last ? last + SALARY_INTERVAL_MS : null) : null;
    const salaryReady = Boolean(current) && (!last || Date.now() - last >= SALARY_INTERVAL_MS);

    return {
      post: current && row ? {
        id: current.id,
        title: current.title,
        titleRu: current.titleRu,
        city: row.city,
        salaryGold: current.salaryGold,
        salaryExp: current.salaryExp,
      } : null,
      posts,
      cities: POLITICAL_CITIES,
      salaryReady,
      nextSalaryAt,
    };
  }

  async appoint(
    characterId: string,
    postId: string,
    city?: string,
  ): Promise<{ ok: true; status: PoliticalStatus } | { ok: false; code: string }> {
    const def = postById(postId);
    if (!def) return { ok: false, code: 'unknown_post' };
    if (def.needsCity && (!city || !(POLITICAL_CITIES as readonly string[]).includes(city))) {
      return { ok: false, code: 'city_required' };
    }
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };
    if (character.level < def.minLevel) return { ok: false, code: 'level_too_low' };
    const reps = await this.reputation.getReputation(characterId).catch(() => [] as { faction: string; reputation: number }[]);
    const rep = reps.find((r) => r.faction === def.faction)?.reputation ?? 0;
    if (rep < def.minRep) return { ok: false, code: 'reputation_too_low' };

    const cityValue = def.needsCity ? city! : null;
    await this.db.query(
      `INSERT INTO character_politics (character_id, post, city, appointed_at, last_salary_at)
       VALUES ($1, $2, $3, NOW(), NULL)
       ON CONFLICT (character_id) DO UPDATE
       SET post = EXCLUDED.post, city = EXCLUDED.city,
           appointed_at = NOW()`,
      [characterId, def.id, cityValue],
    );
    const title = def.needsCity ? `${def.titleRu}: ${cityValue}` : def.titleRu;
    await this.db.query(
      `INSERT INTO character_titles (character_id, title) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [characterId, title],
    ).catch(() => {});
    return { ok: true, status: await this.status(characterId) };
  }

  async claimSalary(characterId: string): Promise<{ ok: true; gold: number; exp: number } | { ok: false; code: string }> {
    const row = await this.db.queryOne<{ post: string; last_salary_at: Date | null }>(
      'SELECT post, last_salary_at FROM character_politics WHERE character_id = $1',
      [characterId],
    );
    if (!row) return { ok: false, code: 'no_post' };
    const def = postById(row.post);
    if (!def) return { ok: false, code: 'unknown_post' };
    const last = row.last_salary_at ? new Date(row.last_salary_at).getTime() : 0;
    if (last && Date.now() - last < SALARY_INTERVAL_MS) return { ok: false, code: 'salary_not_ready' };

    // Сначала запись времени: иначе двойное нажатие выдало бы жалованье дважды.
    const запись = await this.db.query<{ character_id: string }>(
      `UPDATE character_politics SET last_salary_at = NOW()
       WHERE character_id = $1 AND (last_salary_at IS NULL OR last_salary_at <= NOW() - ($2 || ' milliseconds')::interval)
       RETURNING character_id`,
      [characterId, String(SALARY_INTERVAL_MS)],
    );
    if (запись.length === 0) return { ok: false, code: 'salary_not_ready' };

    await this.characters.addGoldReward(characterId, def.salaryGold);
    await this.characters.addExperience(characterId, def.salaryExp);
    return { ok: true, gold: def.salaryGold, exp: def.salaryExp };
  }
}

export const карьера = new PoliticalCareer();
