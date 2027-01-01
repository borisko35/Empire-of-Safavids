-- ============================================================
-- Миграция 094: ежедневный вход и серия дней (§424)
-- ============================================================
-- Одна строка на персонажа: серия подряд идущих дней, дата последней
-- награды и всего получено наград. Повторный вход в тот же день награду
-- не даёт, пропуск дня сбрасывает серию.
CREATE TABLE IF NOT EXISTS login_streaks (
  character_id    UUID PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  streak          INTEGER NOT NULL DEFAULT 1,
  last_claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_claims    INTEGER NOT NULL DEFAULT 1,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
