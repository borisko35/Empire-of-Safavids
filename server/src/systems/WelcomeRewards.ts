// ============================================================
// «7 дней героя Империи» — приветственные награды (§415)
// ============================================================
// Семь дней подряд персонаж получает награду: исторический костюм,
// золото, редкие материалы, улучшение оружия, питомца, титул и
// уникального скакуна. Между выдачами — не меньше 20 часов.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';
import { PetService } from '../services/PetService';
import { MountSystem } from './MountSystem';
import { EquipmentCache } from '../services/EquipmentCache';
import { logger } from '../utils/logger';

export const WELCOME_DAYS_COUNT = 7;
/** Пауза между наградами — 20 часов, как у жалованья и поручений. */
export const WELCOME_INTERVAL_MS = 20 * 60 * 60 * 1000;

export type WelcomeReward =
  | { kind: 'item'; itemId: string; qty: number; enhancement?: number }
  | { kind: 'gold'; amount: number }
  | { kind: 'pet'; petId: string }
  | { kind: 'title'; title: string }
  | { kind: 'mount'; mountId: string };

export interface WelcomeDayDef {
  day: number;
  title: string;
  titleRu: string;
  desc: string;
  descRu: string;
  reward: WelcomeReward;
}

export const WELCOME_DAYS: readonly WelcomeDayDef[] = [
  {
    day: 1,
    title: 'Historical Costume',
    titleRu: 'Исторический костюм',
    desc: 'Khalat of the Hero of the Empire — a festive robe for a new hero.',
    descRu: 'Халат Героя Империи — праздничная одежда нового героя.',
    reward: { kind: 'item', itemId: 'arm_hero_khalat', qty: 1 },
  },
  {
    day: 2,
    title: 'Gold',
    titleRu: 'Золото',
    desc: '1000 gold for the first purchases and the road.',
    descRu: '1000 золота на первые покупки и дорогу.',
    reward: { kind: 'gold', amount: 1000 },
  },
  {
    day: 3,
    title: 'Rare Materials',
    titleRu: 'Редкие материалы',
    desc: '3 Simurgh Feathers for legendary crafting.',
    descRu: '3 пера Симурга для легендарного крафта.',
    reward: { kind: 'item', itemId: 'mat_dragon_scale', qty: 3 },
  },
  {
    day: 4,
    title: 'Weapon Upgrade',
    titleRu: 'Улучшение оружия',
    desc: 'Your equipped weapon gets +1 enhancement. No weapon? You get a tempered class weapon.',
    descRu: 'Надетое оружие получает +1 к заточке. Если оружия нет — вы получите закалённое оружие своего класса.',
    reward: { kind: 'item', itemId: 'weapon_upgrade', qty: 1 },
  },
  {
    day: 5,
    title: 'Decorative Pet',
    titleRu: 'Декоративный питомец',
    desc: 'Imperial Falcon — a loyal companion.',
    descRu: 'Имперский Сокол — верный спутник.',
    reward: { kind: 'pet', petId: 'pet_hero_falcon' },
  },
  {
    day: 6,
    title: 'Special Title',
    titleRu: 'Особый титул',
    desc: 'The title «Hero of the Empire».',
    descRu: 'Титул «Герой Империи».',
    reward: { kind: 'title', title: 'Герой Империи' },
  },
  {
    day: 7,
    title: 'Unique Mount',
    titleRu: 'Уникальный скакун',
    desc: 'The Hero Steed — a swift horse only the seven-day program gives.',
    descRu: 'Скакун Героя — быстрый конь, которого даёт только программа семи дней.',
    reward: { kind: 'mount', mountId: 'mount_hero_steed' },
  },
];

export function welcomeDay(day: number): WelcomeDayDef | null {
  return WELCOME_DAYS.find((d) => d.day === day) ?? null;
}

const CLASS_WEAPON: Record<string, string> = {
  qizilbash: 'wpn_qizilbash_saber',
  sufi_mystic: 'wpn_sufi_staff',
  persian_archer: 'wpn_persian_composite_bow',
  bazaar_merchant: 'wpn_iron_sword',
  court_diplomat: 'wpn_iron_sword',
};

export interface WelcomeStatus {
  daysClaimed: number;
  completed: boolean;
  nextDay: number | null;
  ready: boolean;
  nextAt: number | null;
  days: (WelcomeDayDef & { claimed: boolean; current: boolean })[];
}

export class WelcomeRewards {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();
  private pets = new PetService();
  private mounts = new MountSystem();
  private equipment = EquipmentCache.getInstance();

  async status(characterId: string): Promise<WelcomeStatus> {
    const row = await this.db.queryOne<{ days_claimed: number; last_claim_at: Date | null }>(
      'SELECT days_claimed, last_claim_at FROM character_welcome_rewards WHERE character_id = $1',
      [characterId],
    ).catch(() => null);
    const claimed = Math.max(0, Math.min(WELCOME_DAYS_COUNT, Number(row?.days_claimed ?? 0)));
    const completed = claimed >= WELCOME_DAYS_COUNT;
    const last = row?.last_claim_at ? new Date(row.last_claim_at).getTime() : 0;
    const nextAt = !completed && last ? last + WELCOME_INTERVAL_MS : null;
    const ready = !completed && (!last || Date.now() - last >= WELCOME_INTERVAL_MS);
    const nextDay = completed ? null : claimed + 1;
    return {
      daysClaimed: claimed,
      completed,
      nextDay,
      ready,
      nextAt,
      days: WELCOME_DAYS.map((d) => ({
        ...d,
        claimed: d.day <= claimed,
        current: d.day === nextDay,
      })),
    };
  }

  async claim(characterId: string): Promise<
    | { ok: true; day: number; title: string; titleRu: string; status: WelcomeStatus }
    | { ok: false; code: 'complete' | 'not_ready' | 'no_character' }
  > {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };

    const prev = await this.db.queryOne<{ days_claimed: number; last_claim_at: Date | null; completed_at: Date | null }>(
      'SELECT days_claimed, last_claim_at, completed_at FROM character_welcome_rewards WHERE character_id = $1',
      [characterId],
    );
    if (prev && Number(prev.days_claimed) >= WELCOME_DAYS_COUNT) return { ok: false, code: 'complete' };

    const запись = await this.db.query<{ days_claimed: number }>(
      `INSERT INTO character_welcome_rewards (character_id, days_claimed, last_claim_at, completed_at)
       VALUES ($1, 1, NOW(), NULL)
       ON CONFLICT (character_id) DO UPDATE
       SET days_claimed = character_welcome_rewards.days_claimed + 1,
           last_claim_at = NOW(),
           completed_at = CASE WHEN character_welcome_rewards.days_claimed + 1 >= $3
                               THEN NOW() ELSE character_welcome_rewards.completed_at END
       WHERE character_welcome_rewards.days_claimed < $3
         AND (character_welcome_rewards.last_claim_at IS NULL
              OR character_welcome_rewards.last_claim_at <= NOW() - ($2 || ' milliseconds')::interval)
       RETURNING days_claimed`,
      [characterId, String(WELCOME_INTERVAL_MS), WELCOME_DAYS_COUNT],
    );
    if (запись.length === 0) return { ok: false, code: 'not_ready' };
    const day = Number(запись[0].days_claimed);
    const def = welcomeDay(day);
    if (!def) return { ok: false, code: 'complete' };

    try {
      await this.grant(characterId, character.class, def.reward);
    } catch (err) {
      // Награда не выдана — возвращаем счётчик назад, чтобы день не пропал.
      await this.db.query(
        `UPDATE character_welcome_rewards
            SET days_claimed = $2, last_claim_at = $3, completed_at = $4
          WHERE character_id = $1`,
        [characterId, prev?.days_claimed ?? 0, prev?.last_claim_at ?? null, prev?.completed_at ?? null],
      ).catch(() => {});
      logger.error(`[Welcome] не удалось выдать день ${day} персонажу ${characterId}:`, err);
      return { ok: false, code: 'not_ready' };
    }

    return { ok: true, day, title: def.title, titleRu: def.titleRu, status: await this.status(characterId) };
  }

  private async grant(characterId: string, charClass: string, reward: WelcomeReward): Promise<void> {
    switch (reward.kind) {
      case 'item': {
        if (reward.itemId === 'weapon_upgrade') {
          await this.upgradeWeapon(characterId, charClass);
          return;
        }
        await this.characters.addItems(characterId, [{ itemId: reward.itemId, qty: reward.qty, enhancement: reward.enhancement ?? 0 }]);
        return;
      }
      case 'gold':
        await this.characters.addGoldReward(characterId, reward.amount);
        return;
      case 'pet':
        try {
          await this.pets.acquirePet(characterId, reward.petId);
        } catch (e) {
          // Питомец уже есть — награда дня не должна пропасть.
          if (!String((e as Error).message).includes('Already own')) throw e;
        }
        return;
      case 'title':
        await this.db.query(
          'INSERT INTO character_titles (character_id, title) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [characterId, reward.title],
        );
        return;
      case 'mount':
        await this.mounts.addMount(characterId, reward.mountId);
        return;
    }
  }

  /** День 4: +1 к заточке надетого оружия, либо закалённое оружие класса. */
  private async upgradeWeapon(characterId: string, charClass: string): Promise<void> {
    const weapon = await this.db.queryOne<{ item_id: string; enhancement: number }>(
      "SELECT item_id, enhancement FROM character_equipment WHERE character_id = $1 AND slot = 'weapon'",
      [characterId],
    );
    if (weapon) {
      await this.db.query(
        "UPDATE character_equipment SET enhancement = LEAST(20, enhancement + 1) WHERE character_id = $1 AND slot = 'weapon'",
        [characterId],
      );
      this.equipment.invalidate(characterId);
      return;
    }
    const itemId = CLASS_WEAPON[charClass] ?? 'wpn_iron_sword';
    await this.characters.addItems(characterId, [{ itemId, qty: 1, enhancement: 1 }]);
  }
}

export const приветствие = new WelcomeRewards();
