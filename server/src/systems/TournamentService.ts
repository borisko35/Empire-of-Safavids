// ============================================================
// Конные турниры и фестивали — Empire of Safavids (§414)
// ============================================================
// Скачки по контрольным точкам региона. Игрок верхом проходит ворота
// по порядку; сервер проверяет позицию по каждому пакету движения,
// поэтому рекорд нельзя прислать с клиента. Лучшее время хранится в
// базе, награда за финиш выдаётся не чаще раза в 20 часов.
// Праздник берётся из SeasonalEventService — он уже даёт множители.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { MountSystem } from './MountSystem';
import { seasonalEvent, type ActiveFestival } from '../services/SeasonalEventService';
import { getRegionSpawn } from '../../../shared/constants';
import { Region } from '../types/game.types';

export interface RaceDef {
  id: string;
  name: string;
  nameRu: string;
  region: Region;
  /** Смещения контрольных точек от центра региона */
  offsets: readonly { x: number; z: number }[];
  timeLimitMs: number;
  rewardGold: number;
  rewardExp: number;
}

export const RACES: readonly RaceDef[] = [
  {
    id: 'isfahan_race', name: 'Isfahan Race', nameRu: 'Скачки Исфахана',
    region: Region.ISFAHAN,
    offsets: [{ x: 35, z: 15 }, { x: 70, z: 45 }, { x: 55, z: 95 }, { x: 10, z: 70 }],
    timeLimitMs: 120_000, rewardGold: 400, rewardExp: 400,
  },
  {
    id: 'tabriz_race', name: 'Tabriz Race', nameRu: 'Скачки Тебриза',
    region: Region.TABRIZ,
    offsets: [{ x: 35, z: 20 }, { x: 70, z: -10 }, { x: 45, z: -55 }, { x: 0, z: -30 }],
    timeLimitMs: 120_000, rewardGold: 500, rewardExp: 500,
  },
  {
    id: 'shiraz_race', name: 'Shiraz Race', nameRu: 'Скачки Шираза',
    region: Region.SHIRAZ,
    offsets: [{ x: 30, z: 20 }, { x: 65, z: 55 }, { x: 35, z: 90 }, { x: -5, z: 50 }],
    timeLimitMs: 120_000, rewardGold: 600, rewardExp: 600,
  },
];

export const RACE_RADIUS = 8;
export const RACE_REWARD_INTERVAL_MS = 20 * 60 * 60 * 1000;

export function raceById(id: string): RaceDef | null {
  return RACES.find((r) => r.id === id) ?? null;
}

/** Мировые координаты контрольных точек трассы. */
export function raceCheckpoints(def: RaceDef): { x: number; z: number }[] {
  const base = getRegionSpawn(def.region);
  return def.offsets.map((o) => ({ x: base.x + o.x, z: base.z + o.z }));
}

interface ActiveRace {
  raceId: string;
  startedAt: number;
  endsAt: number;
  next: number;
}

export interface RaceResult {
  raceId: string;
  ms: number;
  newBest: boolean;
  rewarded: boolean;
}

export class TournamentService {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();
  private mounts = new MountSystem();
  private active = new Map<string, ActiveRace>();
  private results = new Map<string, RaceResult>();

  async status(characterId: string): Promise<{
    races: (RaceDef & { bestMs: number | null; checkpoints: { x: number; z: number }[] })[];
    active: { raceId: string; next: { x: number; z: number }; checkpoint: number; total: number; endsAt: number } | null;
    result: RaceResult | null;
    festival: ActiveFestival | null;
  }> {
    const rows = await this.db.query<{ race_id: string; best_ms: number }>(
      'SELECT race_id, best_ms FROM tournament_records WHERE character_id = $1',
      [characterId],
    ).catch(() => [] as { race_id: string; best_ms: number }[]);
    const best = new Map(rows.map((r) => [r.race_id, r.best_ms]));

    let active = this.active.get(characterId) ?? null;
    let activeView = null;
    if (active) {
      const def = raceById(active.raceId);
      if (!def || Date.now() > active.endsAt) {
        this.active.delete(characterId);
        active = null;
      } else {
        const points = raceCheckpoints(def);
        activeView = {
          raceId: active.raceId,
          next: points[Math.min(active.next, points.length - 1)],
          checkpoint: active.next,
          total: points.length,
          endsAt: active.endsAt,
        };
      }
    }

    return {
      races: RACES.map((r) => ({
        ...r,
        bestMs: best.get(r.id) ?? null,
        checkpoints: raceCheckpoints(r),
      })),
      active: activeView,
      result: this.results.get(characterId) ?? null,
      festival: seasonalEvent.getActive(),
    };
  }

  async start(characterId: string, raceId: string): Promise<{ ok: true; endsAt: number; next: { x: number; z: number } } | { ok: false; code: string }> {
    const def = raceById(raceId);
    if (!def) return { ok: false, code: 'unknown_race' };
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };
    if (character.region !== def.region) return { ok: false, code: 'wrong_region' };
    const mount = await this.mounts.getActiveMount(characterId).catch(() => null);
    if (!mount) return { ok: false, code: 'mount_required' };
    const current = this.active.get(characterId);
    if (current && Date.now() < current.endsAt) return { ok: false, code: 'race_active' };

    const startedAt = Date.now();
    const endsAt = startedAt + def.timeLimitMs;
    this.active.set(characterId, { raceId: def.id, startedAt, endsAt, next: 0 });
    this.results.delete(characterId);
    return { ok: true, endsAt, next: raceCheckpoints(def)[0] };
  }

  /**
   * Проверка позиции на каждом шаге движения. Возвращает финиш, если он
   * случился, — вызывающий только логирует; результат игрок увидит в панели.
   */
  async onMove(characterId: string, position: { x: number; z: number }): Promise<RaceResult | null> {
    const active = this.active.get(characterId);
    if (!active) return null;
    if (Date.now() > active.endsAt) {
      this.active.delete(characterId);
      return null;
    }
    const def = raceById(active.raceId);
    if (!def) {
      this.active.delete(characterId);
      return null;
    }
    const points = raceCheckpoints(def);
    const target = points[active.next];
    if (!target) return null;
    if (Math.hypot(position.x - target.x, position.z - target.z) > RACE_RADIUS) return null;
    active.next++;
    if (active.next < points.length) return null;

    // Финиш: сначала снимаем активную гонку, чтобы двойной пакет не выдал награду дважды.
    this.active.delete(characterId);
    const ms = Math.max(1, Date.now() - active.startedAt);
    const prev = await this.db.queryOne<{ best_ms: number; last_reward_at: Date | null }>(
      'SELECT best_ms, last_reward_at FROM tournament_records WHERE character_id = $1 AND race_id = $2',
      [characterId, def.id],
    );
    const newBest = !prev || ms < prev.best_ms;
    const last = prev?.last_reward_at ? new Date(prev.last_reward_at).getTime() : 0;
    const rewarded = !last || Date.now() - last >= RACE_REWARD_INTERVAL_MS;

    await this.db.query(
      `INSERT INTO tournament_records (character_id, race_id, best_ms, last_reward_at)
       VALUES ($1, $2, $3, CASE WHEN $4::boolean THEN NOW() ELSE NULL END)
       ON CONFLICT (character_id, race_id) DO UPDATE
       SET best_ms = GREATEST(1, LEAST(tournament_records.best_ms, EXCLUDED.best_ms)),
           last_reward_at = CASE WHEN $4::boolean THEN NOW() ELSE tournament_records.last_reward_at END`,
      [characterId, def.id, ms, rewarded],
    );
    if (rewarded) {
      await this.characters.addGoldReward(characterId, def.rewardGold);
      await this.characters.addExperience(characterId, def.rewardExp);
    }
    const result: RaceResult = { raceId: def.id, ms, newBest, rewarded };
    this.results.set(characterId, result);
    return result;
  }
}

export const турниры = new TournamentService();
