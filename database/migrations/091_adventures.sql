-- ============================================================
-- Миграция 091: кинематографические приключения (§420)
-- ============================================================
-- Одна строка на персонажа и приключение: награда за первое прохождение
-- выдаётся один раз, повторный просмотр сцену открывает, но не платит.
CREATE TABLE IF NOT EXISTS character_adventures (
  character_id   UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  adventure_id   VARCHAR(40) NOT NULL,
  completed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (character_id, adventure_id)
);
