// ============================================================
// «Осада Тебриза» — первое сражение новичка (§416)
// ============================================================
// Новый персонаж (уровень 1–3) при входе в мир оказывается у ворот
// Тебриза. Командир просит защитить жителей, рядом появляется отряд
// врагов. За каждого убитого идёт счёт; после пяти побед персонаж
// получает награду и открывается основная сюжетная линия.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { QuestService } from '../services/QuestService';
import { AISystem } from './AISystem';
import { MONSTERS_DATABASE } from '../data/monsters';
import { getRegionSpawn } from '../../../shared/constants';
import { Region } from '../types/game.types';
import { logger } from '../utils/logger';

export const SIEGE_TOTAL = 5;
export const SIEGE_MONSTER_ID = 'mob_siege_raider';
export const SIEGE_REWARD_GOLD = 300;
export const SIEGE_REWARD_EXP = 300;
export const SIEGE_TITLE = 'Защитник Тебриза';
export const SIEGE_QUEST_ID = 'main_001_awakening';

/** Короткая метка: осада идёт только для новых персонажей. */
export const SIEGE_MAX_LEVEL = 3;

interface ActiveSiege {
  shardId: string;
  instances: Set<string>;
  kills: number;
  total: number;
}

export interface SiegeStatus {
  active: boolean;
  completed: boolean;
  kills: number;
  total: number;
}

export class SiegeOnboarding {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();
  private quests = new QuestService();
  private ai: AISystem | null = null;
  private active = new Map<string, ActiveSiege>();

  attachAI(ai: AISystem): void {
    this.ai = ai;
  }

  /**
   * Вызывается при входе в мир. Персонажу без записи об осаде ставит
   * точку у ворот Тебриза и запускает первую волну. Возвращает true,
   * если персонаж перенесён к воротам.
   */
  async ensureStarted(
    character: { id: string; level: number; region: string; position: { x: number; y: number; z: number } },
    shardId: string,
  ): Promise<boolean> {
    if (character.level > SIEGE_MAX_LEVEL) return false;
    const row = await this.db.queryOne<{ kills: number; total: number; completed_at: Date | null }>(
      'SELECT kills, total, completed_at FROM character_siege WHERE character_id = $1',
      [character.id],
    ).catch(() => null);
    if (row?.completed_at) return false;

    let moved = false;
    let kills = Number(row?.kills ?? 0);
    const total = Number(row?.total ?? SIEGE_TOTAL);
    if (!row) {
      const spawn = getRegionSpawn(Region.TABRIZ);
      const position = { x: spawn.x, y: 0, z: spawn.z - 26 };
      await this.db.query(
        "UPDATE characters SET region = 'tabriz', position = $1, zone = NULL, updated_at = NOW() WHERE id = $2",
        [JSON.stringify(position), character.id],
      ).catch(() => {});
      await this.db.query(
        `INSERT INTO character_siege (character_id, kills, total, started_at)
         VALUES ($1, 0, $2, NOW())
         ON CONFLICT (character_id) DO NOTHING`,
        [character.id, SIEGE_TOTAL],
      ).catch(() => {});
      character.region = Region.TABRIZ;
      character.position = position;
      moved = true;
      kills = 0;
    }

    if (character.region !== Region.TABRIZ) return moved;
    const current = this.active.get(character.id);
    if (!current || current.instances.size === 0) {
      const remaining = Math.max(0, total - kills);
      const instances = new Set<string>();
      if (this.ai && remaining > 0) {
        const monster = MONSTERS_DATABASE[SIEGE_MONSTER_ID];
        for (let i = 0; i < remaining; i++) {
          const angle = (i / remaining) * Math.PI * 2;
          const pos = {
            x: character.position.x + Math.cos(angle) * 9,
            y: 0,
            z: character.position.z + Math.sin(angle) * 9,
          };
          try {
            const ctx = this.ai.spawnMonster(monster, pos, shardId);
            instances.add(ctx.instanceId);
          } catch (e) {
            logger.warn('[Siege] не удалось породить врага осады:', e);
          }
        }
      }
      this.active.set(character.id, { shardId, instances, kills, total });
      logger.info(`[Siege] ${character.id}: осада начата (${remaining} врагов, ${kills}/${total})`);
    }
    return moved;
  }

  isSiegeInstance(instanceId: string): boolean {
    for (const st of this.active.values()) {
      if (st.instances.has(instanceId)) return true;
    }
    return false;
  }

  async status(characterId: string): Promise<SiegeStatus> {
    const row = await this.db.queryOne<{ kills: number; total: number; completed_at: Date | null }>(
      'SELECT kills, total, completed_at FROM character_siege WHERE character_id = $1',
      [characterId],
    ).catch(() => null);
    if (!row) return { active: false, completed: false, kills: 0, total: SIEGE_TOTAL };
    const completed = Boolean(row.completed_at);
    const active = !completed && this.active.has(characterId);
    return { active, completed, kills: Number(row.kills), total: Number(row.total) };
  }

  async onMonsterDefeated(
    instanceId: string,
    killerId: string,
  ): Promise<{ completed: boolean; kills: number; total: number } | null> {
    let owner: string | null = null;
    let st: ActiveSiege | null = null;
    for (const [characterId, state] of this.active) {
      if (state.instances.has(instanceId)) {
        owner = characterId;
        st = state;
        break;
      }
    }
    if (!owner || !st) return null;
    st.instances.delete(instanceId);
    st.kills++;
    const row = await this.db.queryOne<{ kills: number; total: number }>(
      `UPDATE character_siege
          SET kills = kills + 1
        WHERE character_id = $1 AND completed_at IS NULL
        RETURNING kills, total`,
      [owner],
    ).catch(() => null);
    const kills = Number(row?.kills ?? st.kills);
    const total = Number(row?.total ?? st.total);
    st.kills = kills;
    st.total = total;
    logger.debug(`[Siege] ${owner}: враг повержен (${killerId}) — ${kills}/${total}`);
    if (kills < total) return { completed: false, kills, total };

    await this.db.query(
      'UPDATE character_siege SET completed_at = NOW() WHERE character_id = $1 AND completed_at IS NULL',
      [owner],
    ).catch(() => {});
    await this.finish(owner);
    this.active.delete(owner);
    return { completed: true, kills, total };
  }

  /** Победа: награда, титул и открытие основной сюжетной линии. */
  async finish(characterId: string): Promise<void> {
    await this.characters.addGoldReward(characterId, SIEGE_REWARD_GOLD).catch(() => {});
    await this.characters.addExperience(characterId, SIEGE_REWARD_EXP).catch(() => {});
    await this.characters.addItems(characterId, [{ itemId: 'con_health_potion_s', qty: 3 }]).catch(() => {});
    await this.db.query(
      'INSERT INTO character_titles (character_id, title) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [characterId, SIEGE_TITLE],
    ).catch(() => {});
    try {
      await this.quests.accept(characterId, SIEGE_QUEST_ID);
    } catch (e) {
      logger.debug('[Siege] основная сюжетная линия уже открыта или недоступна:', e);
    }
    logger.info(`[Siege] ${characterId}: осада Тебриза отбита, сюжет открыт`);
  }
}

export const осада = new SiegeOnboarding();
