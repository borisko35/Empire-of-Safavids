-- ============================================================
-- Миграция 093: приглашение друга по промо-коду (§423)
-- ============================================================
-- Один новый игрок может применить один код пригласившего. Запись одна
-- на приглашённого: повторное применение отклоняется ключом.
CREATE TABLE IF NOT EXISTS promo_redemptions (
  redeemer_id  UUID PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  inviter_id   UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  code         VARCHAR(40) NOT NULL,
  redeemed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_promo_redemptions_inviter ON promo_redemptions(inviter_id);
