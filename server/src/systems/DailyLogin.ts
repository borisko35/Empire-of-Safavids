// ============================================================
// Ежедневный вход и серия дней (§424)
// ============================================================
// Игрок заходит каждый день и забирает награду. Серия растёт до семи дней,
// пропуск дня сбрасывает её. Награда зависит от дня серии. Запись одна на
// персонажа, дата последней награды не даёт получить её дважды за день.
import { DatabaseService } from '../services/DatabaseService';
import { CharacterService } from '../services/CharacterService';

export const LOGIN_STREAK_MAX = 7;
export const LOGIN_REWARDS: readonly { day: number; gold: number; exp: number }[] = [
  { day: 1, gold: 50, exp: 50 },
  { day: 2, gold: 75, exp: 75 },
  { day: 3, gold: 100, exp: 100 },
  { day: 4, gold: 150, exp: 150 },
  { day: 5, gold: 200, exp: 200 },
  { day: 6, gold: 300, exp: 300 },
  { day: 7, gold: 500, exp: 500 },
];

export function loginRewardFor(day: number): { day: number; gold: number; exp: number } {
  const d = Math.max(1, Math.min(LOGIN_STREAK_MAX, Math.floor(day)));
  return LOGIN_REWARDS[d - 1];
}

export interface DailyLoginStatus {
  streak: number;
  nextStreak: number;
  totalClaims: number;
  canClaim: boolean;
  maxStreak: number;
  rewardGold: number;
  rewardExp: number;
}

interface LoginRow {
  streak: number;
  total_claims: number;
  claimed_today: boolean;
  claimed_yesterday: boolean;
}

export class DailyLogin {
  private db = DatabaseService.getInstance();
  private characters = new CharacterService();

  async status(characterId: string): Promise<DailyLoginStatus> {
    const row = await this.db.queryOne<LoginRow>(
      `SELECT streak, total_claims,
              (last_claim_date = CURRENT_DATE) AS claimed_today,
              (last_claim_date = CURRENT_DATE - 1) AS claimed_yesterday
       FROM login_streaks WHERE character_id = $1`,
      [characterId],
    ).catch(() => null);
    const claimedToday = Boolean(row?.claimed_today);
    const alive = claimedToday || Boolean(row?.claimed_yesterday);
    const streak = row && alive ? Math.min(LOGIN_STREAK_MAX, Number(row.streak)) : 0;
    const nextStreak = claimedToday
      ? streak
      : row?.claimed_yesterday
        ? Math.min(LOGIN_STREAK_MAX, Number(row.streak) + 1)
        : 1;
    const reward = loginRewardFor(nextStreak);
    return {
      streak,
      nextStreak,
      totalClaims: Number(row?.total_claims ?? 0),
      canClaim: !claimedToday,
      maxStreak: LOGIN_STREAK_MAX,
      rewardGold: reward.gold,
      rewardExp: reward.exp,
    };
  }

  async claim(characterId: string): Promise<
    | { ok: true; streak: number; gold: number; exp: number }
    | { ok: false; code: 'already_claimed' | 'no_character' }
  > {
    const character = await this.characters.getCharacterById(characterId).catch(() => null);
    if (!character) return { ok: false, code: 'no_character' };

    // Сначала UPDATE вчерашней записи: условие last_claim_date < CURRENT_DATE
    // не даст получить награду дважды за один день.
    const updated = await this.db.query<{ streak: number }>(
      `UPDATE login_streaks
       SET streak = CASE WHEN last_claim_date = CURRENT_DATE - 1
                         THEN LEAST(streak + 1, $2::int) ELSE 1 END,
           last_claim_date = CURRENT_DATE,
           total_claims = total_claims + 1,
           updated_at = NOW()
       WHERE character_id = $1 AND last_claim_date < CURRENT_DATE
       RETURNING streak`,
      [characterId, LOGIN_STREAK_MAX],
    );
    let streak: number | null = updated.length ? Number(updated[0].streak) : null;

    if (streak === null) {
      const inserted = await this.db.query<{ streak: number }>(
        `INSERT INTO login_streaks (character_id, streak, last_claim_date, total_claims)
         VALUES ($1, 1, CURRENT_DATE, 1)
         ON CONFLICT (character_id) DO NOTHING
         RETURNING streak`,
        [characterId],
      );
      if (!inserted.length) return { ok: false, code: 'already_claimed' };
      streak = Number(inserted[0].streak);
    }

    const reward = loginRewardFor(streak);
    await this.characters.addGoldReward(characterId, reward.gold);
    await this.characters.addExperience(characterId, reward.exp);
    return { ok: true, streak: reward.day, gold: reward.gold, exp: reward.exp };
  }
}

export const ежедневныйВход = new DailyLogin();
