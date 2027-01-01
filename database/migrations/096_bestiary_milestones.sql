-- ============================================================
-- Миграция 096: награды за коллекцию бестиария (§427)
-- ============================================================
-- Одна строка на забранную ступень. Ступень определяется числом
-- открытых видов, ключ не даёт забрать её дважды.
CREATE TABLE IF NOT EXISTS bestiary_milestones (
  character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  milestone    INTEGER NOT NULL CHECK (milestone > 0),
  claimed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (character_id, milestone)
);
