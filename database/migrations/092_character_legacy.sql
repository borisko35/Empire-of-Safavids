-- ============================================================
-- Миграция 092: наследие героя — последствия сюжета (§422)
-- ============================================================
-- Одна строка на персонажа: наследие выдаётся один раз после того, как
-- персонаж оставил заметный след в сюжете или истории империи.
CREATE TABLE IF NOT EXISTS character_legacy (
  character_id UUID PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  title        VARCHAR(80) NOT NULL,
  granted_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
