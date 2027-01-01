-- ============================================================
-- Миграция 087: «7 дней героя Империи» (§415)
-- ============================================================
-- ЗАЧЕМ. Приветственная программа для новичка: семь дней подряд
-- (с паузой 20 часов) персонаж получает награды — костюм, золото,
-- редкие материалы, улучшение оружия, питомца, титул и скакуна.
--
-- ПОЧЕМУ ОТДЕЛЬНАЯ ТАБЛИЦА. Нужно помнить, сколько дней уже получено
-- и когда была последняя выдача. Одна строка на персонажа.
CREATE TABLE IF NOT EXISTS character_welcome_rewards (
  character_id   UUID PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
  days_claimed   INT NOT NULL DEFAULT 0 CHECK (days_claimed >= 0 AND days_claimed <= 7),
  last_claim_at  TIMESTAMPTZ,
  completed_at   TIMESTAMPTZ
);
