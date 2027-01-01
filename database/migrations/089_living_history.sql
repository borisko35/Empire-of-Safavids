-- ============================================================
-- Миграция 089: «Живая история Сефевидов» (§417)
-- ============================================================
-- ЗАЧЕМ. Игрок участвует в исторических событиях и выбирает путь.
-- Выбор остаётся за персонажем, меняет репутацию фракций, даёт
-- титул и награду, а также открывает альтернативную ветвь истории.
CREATE TABLE IF NOT EXISTS character_history (
  character_id   UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  event_id       VARCHAR(40) NOT NULL,
  choice_id      VARCHAR(40) NOT NULL,
  chosen_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (character_id, event_id)
);
