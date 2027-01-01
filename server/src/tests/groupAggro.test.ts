// Групповые атаки стаи и деградация угрозы (§404).
//
// ЗА ЧТО БОРЕТСЯ. Пункт владельца «ИИ врагов: агрессия, преследование,
// групповые атаки, реакция на урон». Агрессия и преследование в AISystem
// уже были, групповых атак не было ВООБЩЕ: каждый экземпляр — остров,
// фракция из данных не читалась, а состояние «зов помощи» уходило клиенту
// одной анимацией и никого не звало. Угроза помнилась вечно (до смерти
// игрока) — монстр «преследовал» убежавшего до леша со спавна.
//
// Проверки гоняют НАСТОЯЩИЙ AISystem: стая, радиус, затухание и зов —
// это поведение, его нельзя проверить чтением исходника.
import {
  AISystem,
  PACK_AGGRO_RADIUS,
  PACK_THREAT_SHARE,
  THREAT_DECAY_PER_TICK,
  THREAT_FORGET,
} from '../systems/AISystem';
import { MONSTERS_DATABASE } from '../data/monsters';

const разбойник = MONSTERS_DATABASE['mob_bandit_scout'];  // faction: bandit
const воин = MONSTERS_DATABASE['mob_bandit_warrior'];     // bandit, другой вид
const волк = MONSTERS_DATABASE['mob_wolf'];               // faction: neutral

const nearby = (x: number) => [{ id: 'p1', position: { x, y: 0, z: 0 }, hp: 100 }];

describe('Стая: удар по одному будит соседей', () => {
  let ai: AISystem;
  beforeEach(() => { ai = new AISystem(); });

  it('сосед в радиусе получает долю угрозы на ударившего', () => {
    const жертва = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    const сосед = ai.spawnMonster(разбойник, { x: 5, y: 0, z: 0 });
    ai.takeDamage(жертва.instanceId, 30, 'p1');
    expect(ai.getContext(жертва.instanceId)?.aggroTable.get('p1')).toBe(30);
    expect(ai.getContext(сосед.instanceId)?.aggroTable.get('p1')).toBe(30 * PACK_THREAT_SHARE);
  });

  it('дальше радиуса стая боя не слышит', () => {
    const жертва = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    const дальний = ai.spawnMonster(разбойник, { x: PACK_AGGRO_RADIUS + 5, y: 0, z: 0 });
    ai.takeDamage(жертва.instanceId, 30, 'p1');
    expect(ai.getContext(дальний.instanceId)?.aggroTable.size).toBe(0);
  });

  it('повторные удары не раздувают угрозу соседа', () => {
    // Сосед уже знает игрока — доля не копится. Иначе каждый удар по
    // одному монстру раздувал бы угрозу всей стаи пропорционально
    // числу попаданий, и приоритеты цели в пати ехали бы.
    const жертва = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    const сосед = ai.spawnMonster(разбойник, { x: 5, y: 0, z: 0 });
    ai.takeDamage(жертва.instanceId, 30, 'p1');
    ai.takeDamage(жертва.instanceId, 30, 'p1');
    expect(ai.getContext(жертва.instanceId)?.aggroTable.get('p1')).toBe(60);
    expect(ai.getContext(сосед.instanceId)?.aggroTable.get('p1')).toBe(30 * PACK_THREAT_SHARE);
  });

  it('своя фракция вступается, чужая и нейтральная — нет', () => {
    // Другой вид (воин) той же фракции — ватага разбойников вступается.
    // Нейтральный (волк) — нет: волк не должен вступаться за разбойника,
    // которого первый получил по морде.
    const жертва = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    const соратник = ai.spawnMonster(воин, { x: 5, y: 0, z: 0 });
    const чужой = ai.spawnMonster(волк, { x: 6, y: 0, z: 0 });
    ai.takeDamage(жертва.instanceId, 30, 'p1');
    expect(ai.getContext(соратник.instanceId)?.aggroTable.has('p1')).toBe(true);
    expect(ai.getContext(чужой.instanceId)?.aggroTable.size).toBe(0);
  });

  it('одинаковый нейтральный вид — стая всё равно', () => {
    // Правило «свой вид всегда» важнее фракции: стая волков — стая,
    // даже если фракция у них нейтральная.
    const вожак = ai.spawnMonster(волк, { x: 0, y: 0, z: 0 });
    const волк2 = ai.spawnMonster(волк, { x: 5, y: 0, z: 0 });
    ai.takeDamage(вожак.instanceId, 30, 'p1');
    expect(ai.getContext(волк2.instanceId)?.aggroTable.get('p1')).toBe(30 * PACK_THREAT_SHARE);
  });

  it('разданный вызовом смерти и выхода игрока стирается тоже', () => {
    const жертва = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    const сосед = ai.spawnMonster(разбойник, { x: 5, y: 0, z: 0 });
    ai.takeDamage(жертва.instanceId, 30, 'p1');
    expect(ai.getContext(сосед.instanceId)?.aggroTable.has('p1')).toBe(true);
    ai.clearThreatAndReturn('p1');
    expect(ai.getContext(жертва.instanceId)?.aggroTable.size).toBe(0);
    expect(ai.getContext(сосед.instanceId)?.aggroTable.size).toBe(0);
  });
});

describe('Зов помощи зовёт, а не изображает', () => {
  let ai: AISystem;
  beforeEach(() => { ai = new AISystem(); });

  it('при переходе в call_help соседи получают угрозу на цель', () => {
    // Раньше call_help уходил клиенту анимацией и никого не звал: союзники
    // стояли рядом и смотрели, как товарищ умирает.
    const зовущий = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    // Угроза до появления соседа — иначе её раздал бы сам удар, и тест
    // проверял бы не зов, а повторную передачу.
    ai.addThreat(зовущий.instanceId, 'p1', 100);
    const сосед = ai.spawnMonster(разбойник, { x: 5, y: 0, z: 0 });
    зовущий.currentHp = Math.floor(зовущий.maxHp * 0.25);

    const действие = ai.tick(зовущий.instanceId, nearby(5));
    expect(действие.type).toBe('call_help');
    expect(ai.getContext(сосед.instanceId)?.aggroTable.get('p1')).toBe(100 * PACK_THREAT_SHARE);
  });

  it('повторные тики в том же состоянии не зовут соседей заново', () => {
    const зовущий = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    ai.addThreat(зовущий.instanceId, 'p1', 100);
    const сосед = ai.spawnMonster(разбойник, { x: 5, y: 0, z: 0 });
    зовущий.currentHp = Math.floor(зовущий.maxHp * 0.25);
    ai.tick(зовущий.instanceId, nearby(5));
    const первый = ai.getContext(сосед.instanceId)?.aggroTable.get('p1');
    for (let i = 0; i < 5; i++) ai.tick(зовущий.instanceId, nearby(5));
    expect(ai.getContext(сосед.instanceId)?.aggroTable.get('p1')).toBe(первый);
  });

  it('без цели зов в пустоту не падает', () => {
    const зовущий = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    зовущий.currentHp = Math.floor(зовущий.maxHp * 0.25);
    expect(() => ai.tick(зовущий.instanceId, [])).not.toThrow();
  });
});

describe('Угроза тает вне поля зрения и не тает в нём', () => {
  let ai: AISystem;
  beforeEach(() => { ai = new AISystem(); });

  it('вне поля зрения угроза убывает по коэффициенту', () => {
    const ctx = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    ai.addThreat(ctx.instanceId, 'p1', 100);
    // Игрок далеко за аггро-радиусом (12 у разведчика)
    ai.tick(ctx.instanceId, nearby(400));
    expect(ai.getContext(ctx.instanceId)?.aggroTable.get('p1'))
      .toBeCloseTo(100 * THREAT_DECAY_PER_TICK, 6);
  });

  it('вне поля зрения угроза стирается совсем — и цель тоже', () => {
    const ctx = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    ai.addThreat(ctx.instanceId, 'p1', 100);
    for (let i = 0; i < 30; i++) ai.tick(ctx.instanceId, nearby(400));
    const после = ai.getContext(ctx.instanceId)!;
    expect(после.aggroTable.size).toBe(0);
    // Протухшая цель не должна переживать забвение: патрулирующий
    // смотрел бы на уже забытого игрока, а facingOf (§355) выводит
    // из targetPosition и спину.
    expect(после.targetId).toBeNull();
    expect(после.targetPosition).toBeNull();
    expect(['patrol', 'idle']).toContain(после.state);
  });

  it('в поле зрения ненависть не тает — приоритеты цели держатся', () => {
    const ctx = ai.spawnMonster(разбойник, { x: 0, y: 0, z: 0 });
    ai.addThreat(ctx.instanceId, 'p1', 100);
    for (let i = 0; i < 10; i++) ai.tick(ctx.instanceId, nearby(5));
    expect(ai.getContext(ctx.instanceId)?.aggroTable.get('p1')).toBe(100);
  });

  it('порог забвения ниже единицы: нулевая угроза вне поля — это ничто', () => {
    // Проверка на сами константы: если порог ниже нуля или коэффициент
    // не дробь, правила выше читались бы как правда, а работали иначе.
    expect(THREAT_FORGET).toBeGreaterThan(0);
    expect(THREAT_DECAY_PER_TICK).toBeGreaterThan(0);
    expect(THREAT_DECAY_PER_TICK).toBeLessThan(1);
    expect(PACK_THREAT_SHARE).toBeGreaterThan(0);
    expect(PACK_THREAT_SHARE).toBeLessThanOrEqual(1);
    expect(PACK_AGGRO_RADIUS).toBeGreaterThan(0);
  });
});
