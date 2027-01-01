-- ============================================================
-- Миграция 086: рекорды конных турниров (§414)
-- ============================================================
-- ЗАЧЕМ. Скачки — состязание на время по контрольным точкам
-- региона. Лучшее время хранится на персонажа и трассу, а жалованье
-- за победу выдаётся не чаще раза в 20 часов.
CREATE TABLE IF NOT EXISTS tournament_records (
  character_id   UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  race_id        VARCHAR(40) NOT NULL,
  best_ms        INT NOT NULL CHECK (best_ms > 0),
  last_reward_at TIMESTAMPTZ,
  PRIMARY KEY (character_id, race_id)
);
