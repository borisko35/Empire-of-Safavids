-- ============================================================
-- Миграция 090: «Путь шаха» — лестница сословий и должностей (§419)
-- ============================================================
-- ЗАЧЕМ. Прежняя политическая карьера знала три должности: придворный,
-- губернатор и командующий. «Путь шаха» расширяет её до пути от простого
-- сословия до государственного деятеля: крестьянин или ремесленник,
-- торговец, воин, командир отряда, военачальник, наместник, деятель.
-- Старые записи переводим в ближайшие новые ступени, чтобы никто не
-- потерял должность при обновлении.
ALTER TABLE character_politics DROP CONSTRAINT IF EXISTS character_politics_post_check;

UPDATE character_politics
SET post = CASE post
  WHEN 'courtier' THEN 'statesman'
  WHEN 'commander' THEN 'voivode'
  ELSE post
END
WHERE post IN ('courtier', 'commander');

ALTER TABLE character_politics
  ADD CONSTRAINT character_politics_post_check
  CHECK (post IN ('peasant', 'artisan', 'merchant', 'warrior', 'squad_commander', 'voivode', 'governor', 'statesman'));
