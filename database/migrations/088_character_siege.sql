-- ============================================================
-- Миграция 088: «Осада Тебриза» — первое сражение новичка (§416)
-- ============================================================
-- ЗАЧЕМ. Новый игрок сразу попадает в событие у ворот Тебриза:
-- отряд врагов, командир просит защитить жителей, после победы
-- открывается основная сюжетная линия.
--
-- Одна строка на персонажа: сколько врагов повержено и завершено ли.
CREATE TABLE IF NOT EXISTS character_siege (
  character_id   UUID PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  kills          INT NOT NULL DEFAULT 0 CHECK (kills >= 0),
  total          INT NOT NULL DEFAULT 5 CHECK (total > 0),
  started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at   TIMESTAMPTZ
);
