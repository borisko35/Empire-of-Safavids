// ============================================================
// Приглашение друга по промо-коду (§423)
// ============================================================
// У каждого персонажа есть код приглашения. Новый игрок (уровень не выше
// PROMO_NEWCOMER_MAX_LEVEL) вводит код один раз и получает награду, а
// пригласивший — свою. Код строится из id персонажа: первые 12 знаков UUID.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';

export const PROMO_NEWCOMER_MAX_LEVEL = 10;
export const PROMO_INVITER_GOLD = 500;
export const PROMO_INVITER_EXP = 300;
export const PROMO_REDEEMER_GOLD = 300;
export const PROMO_REDEEMER_EXP = 300;

export function promoCodeFor(characterId: string): string {
  const hex = characterId.replace(/-/g, '').toUpperCase();
  return `EOS-${hex.slice(0, 12)}`;
}

export function normalizePromoCode(input: string): string {
  return input.trim().toUpperCase().replace(/^EOS-?/, '').replace(/[^0-9A-F]/g, '');
}

export interface PromoStatus {
  code: string;
  invitedCount: number;
  redeemed: boolean;
  newcomerMaxLevel: number;
  inviterGold: number;
  inviterExp: number;
  redeemerGold: number;
  redeemerExp: number;
}

export class PromoReferrals {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();

  async status(characterId: string): Promise<PromoStatus> {
    const invited = await this.db.queryOne<{ n: number }>(
      'SELECT COUNT(*)::int AS n FROM promo_redemptions WHERE inviter_id = $1',
      [characterId],
    ).catch(() => null);
    const redeemed = await this.db.queryOne<{ redeemer_id: string }>(
      'SELECT redeemer_id FROM promo_redemptions WHERE redeemer_id = $1',
      [characterId],
    ).catch(() => null);
    return {
      code: promoCodeFor(characterId),
      invitedCount: Number(invited?.n ?? 0),
      redeemed: Boolean(redeemed),
      newcomerMaxLevel: PROMO_NEWCOMER_MAX_LEVEL,
      inviterGold: PROMO_INVITER_GOLD,
      inviterExp: PROMO_INVITER_EXP,
      redeemerGold: PROMO_REDEEMER_GOLD,
      redeemerExp: PROMO_REDEEMER_EXP,
    };
  }

  async redeem(characterId: string, rawCode: string): Promise<
    | { ok: true; inviterGold: number; inviterExp: number; redeemerGold: number; redeemerExp: number }
    | { ok: false; code: 'no_character' | 'already_redeemed' | 'too_late' | 'self' | 'invalid_code' }
  > {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };

    const already = await this.db.queryOne<{ redeemer_id: string }>(
      'SELECT redeemer_id FROM promo_redemptions WHERE redeemer_id = $1',
      [characterId],
    );
    if (already) return { ok: false, code: 'already_redeemed' };
    if (character.level > PROMO_NEWCOMER_MAX_LEVEL) return { ok: false, code: 'too_late' };

    const hex = normalizePromoCode(rawCode);
    if (hex.length !== 12) return { ok: false, code: 'invalid_code' };
    const inviter = await this.db.queryOne<{ id: string; user_id: string }>(
      `SELECT id, user_id FROM characters
       WHERE UPPER(LEFT(REPLACE(id::text, '-', ''), 12)) = $1
       LIMIT 1`,
      [hex],
    );
    if (!inviter) return { ok: false, code: 'invalid_code' };
    if (inviter.id === characterId || inviter.user_id === character.userId) {
      return { ok: false, code: 'self' };
    }

    // Запись одна на приглашённого: двойной клик не выдаст награду дважды.
    const rows = await this.db.query<{ redeemer_id: string }>(
      `INSERT INTO promo_redemptions (redeemer_id, inviter_id, code, redeemed_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (redeemer_id) DO NOTHING
       RETURNING redeemer_id`,
      [characterId, inviter.id, `EOS-${hex}`],
    );
    if (rows.length === 0) return { ok: false, code: 'already_redeemed' };

    try {
      await this.characters.addGoldReward(characterId, PROMO_REDEEMER_GOLD);
      await this.characters.addExperience(characterId, PROMO_REDEEMER_EXP);
      await this.characters.addGoldReward(inviter.id, PROMO_INVITER_GOLD);
      await this.characters.addExperience(inviter.id, PROMO_INVITER_EXP);
    } catch (e) {
      await this.db.query('DELETE FROM promo_redemptions WHERE redeemer_id = $1', [characterId]).catch(() => {});
      throw e;
    }
    return {
      ok: true,
      inviterGold: PROMO_INVITER_GOLD,
      inviterExp: PROMO_INVITER_EXP,
      redeemerGold: PROMO_REDEEMER_GOLD,
      redeemerExp: PROMO_REDEEMER_EXP,
    };
  }
}

export const приглашения = new PromoReferrals();
