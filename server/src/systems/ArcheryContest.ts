// ============================================================
// Стрельбище Исфахана — соревнование лучников (§418)
// ============================================================
// Игрок с луком выходит на стрельбище и должен поразить пять мишеней
// за 60 секунд. Мишени — настоящие цели в мире: сервер сам считает их
// попадания, хранит лучшее время и выдаёт награду раз в 20 часов.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { ITEMS_DATABASE } from '../data/items';
import { AISystem } from './AISystem';
import { MONSTERS_DATABASE } from '../data/monsters';
import { getRegionSpawn } from '../../../shared/constants';
import { Region } from '../types/game.types';
import { logger } from '../utils/logger';

export const ARCHERY_ID = 'archery_isfahan';
export const ARCHERY_TARGET_ID = 'mob_archery_target';
export const ARCHERY_TARGETS = 5;
export const ARCHERY_TIME_LIMIT_MS = 60_000;
export const ARCHERY_REWARD_INTERVAL_MS = 20 * 60 * 60 * 1000;
export const ARCHERY_REWARD_GOLD = 300;
export const ARCHERY_REWARD_EXP = 300;
/** Минимальная дальность оружия, чтобы считать его луком. */
export const ARCHERY_MIN_RANGE = 5;

/** Центр стрельбища: смещение от якоря Исфахана. */
export const ARCHERY_OFFSET = { x: -35, z: 10 };

export interface ArcheryResult {
  ms: number;
  newBest: boolean;
  rewarded: boolean;
}

interface ActiveArchery {
  startedAt: number;
  endsAt: number;
  kills: number;
  instances: Set<string>;
}

export function archeryCenter(): { x: number; z: number } {
  const base = getRegionSpawn(Region.ISFAHAN);
  return { x: base.x + ARCHERY_OFFSET.x, z: base.z + ARCHERY_OFFSET.z };
}

/** Пять мишеней в ряд перед стрелком. */
export function archeryTargetPositions(): { x: number; y: number; z: number }[] {
  const c = archeryCenter();
  return Array.from({ length: ARCHERY_TARGETS }, (_, i) => ({
    x: c.x + (i - (ARCHERY_TARGETS - 1) / 2) * 5,
    y: 0,
    z: c.z - 14,
  }));
}

export class ArcheryContest {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();
  private ai: AISystem | null = null;
  private active = new Map<string, ActiveArchery>();
  private results = new Map<string, ArcheryResult>();

  attachAI(ai: AISystem): void {
    this.ai = ai;
  }

  isArcheryInstance(instanceId: string): boolean {
    for (const st of this.active.values()) {
      if (st.instances.has(instanceId)) return true;
    }
    return false;
  }

  private async cleanupExpired(characterId: string): Promise<ActiveArchery | null> {
    const st = this.active.get(characterId);
    if (!st) return null;
    if (Date.now() <= st.endsAt) return st;
    if (this.ai) {
      for (const id of st.instances) this.ai.removeInstance(id);
    }
    this.active.delete(characterId);
    return null;
  }

  async status(characterId: string): Promise<{
    bestMs: number | null;
    active: { kills: number; total: number; endsAt: number } | null;
    result: ArcheryResult | null;
    center: { x: number; z: number };
    timeLimitMs: number;
    rewardGold: number;
    rewardExp: number;
  }> {
    const row = await this.db.queryOne<{ best_ms: number }>(
      'SELECT best_ms FROM tournament_records WHERE character_id = $1 AND race_id = $2',
      [characterId, ARCHERY_ID],
    ).catch(() => null);
    const st = await this.cleanupExpired(characterId);
    return {
      bestMs: row?.best_ms ?? null,
      active: st ? { kills: st.kills, total: this.totalOf(st), endsAt: st.endsAt } : null,
      result: this.results.get(characterId) ?? null,
      center: archeryCenter(),
      timeLimitMs: ARCHERY_TIME_LIMIT_MS,
      rewardGold: ARCHERY_REWARD_GOLD,
      rewardExp: ARCHERY_REWARD_EXP,
    };
  }

  private totalOf(st: ActiveArchery): number {
    return Math.max(ARCHERY_TARGETS, st.instances.size + st.kills);
  }

  async start(characterId: string): Promise<
    | { ok: true; endsAt: number; targets: { x: number; z: number }[] }
    | { ok: false; code: 'no_character' | 'wrong_region' | 'too_far' | 'need_bow' | 'active' | 'no_targets' }
  > {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };
    if (character.region !== Region.ISFAHAN) return { ok: false, code: 'wrong_region' };
    const center = archeryCenter();
    const pos = character.position;
    if (Math.hypot(pos.x - center.x, pos.z - center.z) > 60) return { ok: false, code: 'too_far' };
    const eq = await this.characters.getEquipment(characterId).catch(() => null);
    const weapon = eq?.items.find((it) => it.slot === 'weapon');
    const range = weapon ? (ITEMS_DATABASE[weapon.itemId]?.weapon?.range ?? 0) : 0;
    if (range < ARCHERY_MIN_RANGE) return { ok: false, code: 'need_bow' };
    const existing = await this.cleanupExpired(characterId);
    if (existing) return { ok: false, code: 'active' };
    if (!this.ai) return { ok: false, code: 'no_targets' };

    const monster = MONSTERS_DATABASE[ARCHERY_TARGET_ID];
    const targets = archeryTargetPositions();
    const instances = new Set<string>();
    for (const p of targets) {
      const ctx = this.ai.spawnMonster(monster, p, character.serverId || 'isfahan');
      instances.add(ctx.instanceId);
    }
    const startedAt = Date.now();
    const endsAt = startedAt + ARCHERY_TIME_LIMIT_MS;
    this.active.set(characterId, { startedAt, endsAt, kills: 0, instances });
    this.results.delete(characterId);
    return { ok: true, endsAt, targets: targets.map((p) => ({ x: p.x, z: p.z })) };
  }

  async onTargetDefeated(
    instanceId: string,
    killerId: string,
  ): Promise<{ completed: boolean; kills: number; total: number } | null> {
    let owner: string | null = null;
    let st: ActiveArchery | null = null;
    for (const [characterId, state] of this.active) {
      if (state.instances.has(instanceId)) { owner = characterId; st = state; break; }
    }
    if (!owner || !st) return null;
    st.instances.delete(instanceId);
    st.kills++;
    const total = ARCHERY_TARGETS;
    logger.debug(`[Archery] ${owner}: мишень поражена (${killerId}) — ${st.kills}/${total}`);
    if (st.kills < total) return { completed: false, kills: st.kills, total };

    const ms = Math.max(1, Date.now() - st.startedAt);
    this.active.delete(owner);
    const prev = await this.db.queryOne<{ best_ms: number; last_reward_at: Date | null }>(
      'SELECT best_ms, last_reward_at FROM tournament_records WHERE character_id = $1 AND race_id = $2',
      [owner, ARCHERY_ID],
    );
    const newBest = !prev || ms < prev.best_ms;
    const last = prev?.last_reward_at ? new Date(prev.last_reward_at).getTime() : 0;
    const rewarded = !last || Date.now() - last >= ARCHERY_REWARD_INTERVAL_MS;
    await this.db.query(
      `INSERT INTO tournament_records (character_id, race_id, best_ms, last_reward_at)
       VALUES ($1, $2, $3, CASE WHEN $4::boolean THEN NOW() ELSE NULL END)
       ON CONFLICT (character_id, race_id) DO UPDATE
       SET best_ms = GREATEST(1, LEAST(tournament_records.best_ms, EXCLUDED.best_ms)),
           last_reward_at = CASE WHEN $4::boolean THEN NOW() ELSE tournament_records.last_reward_at END`,
      [owner, ARCHERY_ID, ms, rewarded],
    );
    if (rewarded) {
      await this.characters.addGoldReward(owner, ARCHERY_REWARD_GOLD).catch(() => {});
      await this.characters.addExperience(owner, ARCHERY_REWARD_EXP).catch(() => {});
    }
    const result: ArcheryResult = { ms, newBest, rewarded };
    this.results.set(owner, result);
    return { completed: true, kills: total, total };
  }
}

export const стрельбище = new ArcheryContest();
