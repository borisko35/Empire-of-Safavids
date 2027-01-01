-- ============================================================
-- Миграция 095: бестиарий — журнал охотника (§425)
-- ============================================================
-- Одна строка на пару «персонаж + вид монстра». Первое убийство вида
-- открывает запись, следующие увеличивают счётчик побед.
CREATE TABLE IF NOT EXISTS bestiary_kills (
  character_id  UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  monster_id    VARCHAR(64) NOT NULL,
  kills         INTEGER NOT NULL DEFAULT 1 CHECK (kills > 0),
  first_kill_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_kill_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (character_id, monster_id)
);
