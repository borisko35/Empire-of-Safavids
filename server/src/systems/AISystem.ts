// ============================================================
// AI System — Поведение монстров — Empire of Safavids
// ============================================================

import { Vector3 } from '../types/game.types';
import { MonsterDefinition } from '../data/monsters';
import { logger } from '../utils/logger';
import { isDeepWater } from '../utils/spawn';
import { combatReachMod, type Weather } from './WorldTimeSystem';
import { bossSkillBonus, bossStance, emptyBossMemory, type BossMemory } from './BossAdaptation';
import { groundHeight } from '../../../shared/terrainHeight';
import { WORLD_HALF } from '../../../shared/water';

export type AIState =
  | 'idle'       // Стоит на месте
  | 'patrol'     // Патрулирует
  | 'chase'      // Преследует цель
  | 'attack'     // Атакует
  | 'retreat'    // Отступает (низкий HP)
  | 'call_help'  // Зовёт помощь
  | 'dead';

/** Игрок, видимый ИИ: позиция, здоровье и признак «сидит в лодке» */
export interface TargetPlayer {
  id: string;
  position: Vector3;
  hp: number;
  /** В лодке: подводные существа игнорируют таких (см. tick) */
  inBoat?: boolean;
  /**
   * Карма враждебна: «красный» и «изгой» пахнут кровью, и монстр замечает их
   * дальше, чем мирных. Признак считается из кармы в GameLoop по таблице
   * последствий KARMA_PENALTIES — здесь он уже готовым флагом.
   */
  npcHostile?: boolean;
}

export interface AIContext {
  monsterId: string;
  instanceId: string;       // уникальный ID экземпляра
  definition: MonsterDefinition;
  position: Vector3;
  spawnPoint: Vector3;
  currentHp: number;
  maxHp: number;
  state: AIState;
  targetId: string | null;
  targetPosition: Vector3 | null;
  patrolPoints: Vector3[];
  patrolIndex: number;
  lastAttackTime: Record<string, number>; // skillId -> timestamp
  aggroTable: Map<string, number>;        // characterId -> threat
  lastStateChange: number;
  /** Игровой сервер (шард), в котором живёт экземпляр */
  shardId: string;
  lastTickAt?: number;                    // для расчёта dt серверного движения
  /** Оглушение (парирование игрока): до этого времени монстр не действует */
  stunnedUntil?: number;
  /**
   * Попаданий, принятых этим экземпляром (ломающаяся броня, §374).
   * Живёт только пока монстр жив: смерть стирает контекст целиком, и
   * респавн приходит с целой бронёй без отдельного кода сброса.
   */
  armorHits: number;
  /** Память адаптивного босса (§413): как группа бьёт босса */
  bossMemory?: BossMemory;
}

export interface AIAction {
  type: 'move' | 'attack' | 'skill' | 'idle' | 'call_help' | 'flee';
  targetId?: string;
  skillId?: string;
  destination?: Vector3;
}

/**
 * Во сколько раз монстр замечает враждебного игрока дальше мирного.
 *
 * Два, а не полтора: при aggroRange 18-20 в мире это 36-40 единиц против
 * 18-20. Разница заметна, но не превращает лес в место, где на красного
 * бегут со всего региона. Проверяется числом в karmaNpcHostile.test.ts.
 */
export const NPC_HUNT_RANGE_MULTIPLIER = 2;

/**
 * Радиус, в котором стая слышит бой товарища (§404, групповые атаки).
 *
 * 15 — меньше типичного aggroRange (18–24) у хищников: союзник включается,
 * когда бой идёт рядом, а не тогда, когда игрок подошёл к их территории.
 * Считается от позиции УДАРЕННОГО монстра, не игрока: игрок может бить
 * издалека, и стая должна реагировать на удар по соседу, а не знать,
 * откуда пришёл снаряд.
 */
export const PACK_AGGRO_RADIUS = 15;

/**
 * Доля угрозы, которую получает союзник при включении в бой.
 *
 * Половина: у каждого своё отношение к игроку (свой набранный урон),
 * чужая ненависть — только повод начать. Ровно половина и никогда больше —
 * иначе каждый удар по одному монстру раздувал бы угрозу всей стаи
 * пропорционально числу соседей.
 */
export const PACK_THREAT_SHARE = 0.5;

/**
 * Скорость затухания угрозы вне поля зрения, за тик (§404).
 *
 * 0.7 за тик (2 с): игрок, убежавший и переставший бить, забывается
 * примерно за 20–30 секунд. В поле зрения ненависть НЕ тает — иначе
 * перестановка целей в пати превратилась бы в амнезию, а танк, чей урон
 * опережает затухание, оставался бы целью.
 */
export const THREAT_DECAY_PER_TICK = 0.7;

/** Ниже этой угрозы игрок считается забытым совсем (вместе с нулевой). */
export const THREAT_FORGET = 1;

export class AISystem {
  private contexts = new Map<string, AIContext>();

  // ============================================================
  // Создание экземпляра монстра
  // ============================================================
  spawnMonster(definition: MonsterDefinition, position: Vector3, shardId = "isfahan"): AIContext {
    const instanceId = `${definition.id}_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    // Генерируем точки патруля вокруг спавна
    const patrolPoints = definition.aquatic
      ? this.generateWaterPatrolPoints(position, 25, 4)
      : this.generatePatrolPoints(position, 15, 4);

    // Настоящий рельеф (§376): монстр встаёт на землю, а не на y=0 из данных
    // спавна. Патрульные точки наследуют тот же y - иначе первая же проба
    // «монстр на склоне» считала бы превышение по нулям.
    const земля = this.высотаЗемли(position.x, position.z, definition.aquatic === true);
    const нога = земля ?? position.y;
    const ctx: AIContext = {
      monsterId: definition.id,
      instanceId,
      definition,
      position: { ...position, y: нога },
      spawnPoint: { ...position, y: нога },
      currentHp: definition.hp,
      maxHp: definition.hp,
      state: 'patrol',
      targetId: null,
      targetPosition: null,
      patrolPoints,
      patrolIndex: 0,
      lastAttackTime: {},
      aggroTable: new Map(),
      lastStateChange: Date.now(),
      shardId,
      armorHits: 0,
      bossMemory: emptyBossMemory(),
    };

    this.contexts.set(instanceId, ctx);
    logger.debug(`[AI] Spawned ${definition.nameRu} (${instanceId}) at ${JSON.stringify(position)}`);
    return ctx;
  }

  // ============================================================
  // Главный тик ИИ (раз в 2 секунды — AI_TICK_EVERY в GameLoop)
  // ============================================================
  /**
   * Погода передаётся вызывающим (GameLoop), а не читается сама: у этого
   * класса нет своих мировых часов, и вторая копия WorldTimeSystem врала бы
   * при ручной погоде админа. undefined = ясная погода.
   */
  tick(instanceId: string, nearbyPlayers: TargetPlayer[], погода?: Weather): AIAction {
    const ctx = this.contexts.get(instanceId);
    if (!ctx || ctx.state === 'dead') return { type: 'idle' };

    const now = Date.now();
    // Оглушение (парирование игрока): монстр поймал удар в окно и временно
    // выбит из боя. Раньше всего остального — и до оценки аггро тоже:
    // оглушённый не может ни бить, ни звать помощь. Срок в поле: после него
    // монстр просыпается сам, без отдельного события «конец оглушения».
    if (ctx.stunnedUntil && ctx.stunnedUntil > now) return { type: 'idle' };
    const hpPercent = ctx.currentHp / ctx.maxHp;
    const aquatic = ctx.definition.aquatic === true;

    // Подводное существо охотится только на того, кто в воде. Стоящий на
    // берегу для него невидим, а уехавший на лодке — в безопасности:
    // иначе покупка лодки ничего не давала бы в самом опасном месте.
    if (aquatic) {
      for (const [id] of ctx.aggroTable) {
        const p = nearbyPlayers.find(x => x.id === id);
        if (!p || !isDeepWater(p.position.x, p.position.z) || p.inBoat) {
          ctx.aggroTable.delete(id);
        }
      }
    }

    // Деградация угрозы (§404): ненависть тает, пока игрок вне поля зрения.
    // В поле зрения — не тает, иначе приоритеты цели в пати превратились бы
    // в амнезию. Вне поля — убывает и ниже порога стирается совсем: раньше
    // аггро помнилось вечно (до явной смерти/выхода игрока), и монстр
    // «преследовал» убежавшего игрока до снятия по лешу с спавна.
    // Пока игрок бьёт — addThreat пополняет быстрее, чем тает; убежал и
    // перестал бить — отвязался.
    if (ctx.aggroTable.size > 0) {
      for (const [id, threat] of [...ctx.aggroTable]) {
        const p = nearbyPlayers.find(x => x.id === id);
        // Та же мера поля зрения, что при наполнении аггро ниже, включая
        // множитель враждебной кармы: правило «замечаю» одно.
        const дальность = ctx.definition.aggroRange
          * (p?.npcHostile ? NPC_HUNT_RANGE_MULTIPLIER : 1);
        if (p && this.distance(ctx.position, p.position) <= дальность) continue;
        const остаток = threat * THREAT_DECAY_PER_TICK;
        if (остаток < THREAT_FORGET) ctx.aggroTable.delete(id);
        else ctx.aggroTable.set(id, остаток);
      }
    }

    // Обновляем аггро по ближайшим игрокам
    for (const player of nearbyPlayers) {
      if (aquatic && (!isDeepWater(player.position.x, player.position.z) || player.inBoat)) continue;
      const dist = this.distance(ctx.position, player.position);
      // Живое последствие кармы: враждебного замечают издалека.
      const дальность = player.npcHostile
        ? ctx.definition.aggroRange * NPC_HUNT_RANGE_MULTIPLIER
        : ctx.definition.aggroRange;
      if (dist <= дальность && !ctx.aggroTable.has(player.id)) {
        ctx.aggroTable.set(player.id, 0);
      }
    }

    // Смена состояния
    const newState = this.evaluateState(ctx, hpPercent, nearbyPlayers, now, погода);
    if (newState !== ctx.state) {
      // Зов помощи (§404): раньше состояние уходило клиенту одной анимацией
      // и ничем не было — соседи не включались, помощь звалось в пустоту.
      // Теперь при вхождении в состояние союзники получают угрозу на цель
      // зовущего и идут в бой.
      if (newState === 'call_help') this.позватьСоюзников(ctx);
      ctx.state = newState;
      ctx.lastStateChange = now;
    }

    const action = this.executeState(ctx, nearbyPlayers, now, погода);

    // Серверное движение: монстр реально приближается к цели.
    // Без этого позиция ИИ остаётся на спавне, и проверки дальности
    // атаки никогда не проходят (монстр «догоняет» только на клиентах).
    if (action.destination) {
      const dt = Math.min(3, (now - (ctx.lastTickAt ?? now)) / 1000);
      const dx = action.destination.x - ctx.position.x;
      const dz = action.destination.z - ctx.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.4) {
        const step = Math.min(dist, ctx.definition.moveSpeed * dt);
        const nx = ctx.position.x + (dx / dist) * step;
        const nz = ctx.position.z + (dz / dist) * step;
        // Сухопутный монстр не лезет в глубокую воду: если шаг уводит
        // в озеро, а сами мы ещё на суше — стоим у кромки. Если уже
        // в воде (например, загнали) — даём выбраться.
        // Подводное — наоборот: не вылезает на берег, а если всё же
        // оказалось на суше (вытащило течением, спавн сухопутный) —
        // возвращается в воду, иначе оно «зависало» бы на берегу.
        if (aquatic) {
          if (isDeepWater(nx, nz)) {
            ctx.position.x = nx;
            ctx.position.z = nz;
          } else if (!isDeepWater(ctx.position.x, ctx.position.z)) {
            ctx.position.x = ctx.spawnPoint.x;
            ctx.position.z = ctx.spawnPoint.z;
          }
        } else if (!isDeepWater(nx, nz) || isDeepWater(ctx.position.x, ctx.position.z)) {
          ctx.position.x = nx;
          ctx.position.z = nz;
          // Рельеф под ногами (§376): высота идёт за шагом, и превышение
          // бойца на склоне становится серверным фактом, а не нулём.
          const земля = this.высотаЗемли(ctx.position.x, ctx.position.z, false);
          if (земля !== null) ctx.position.y = земля;
        }
      }
    }
    ctx.lastTickAt = now;

    return action;
  }

  // ============================================================
  // Оценка состояния
  // ============================================================
  private evaluateState(
    ctx: AIContext,
    hpPercent: number,
    players: TargetPlayer[],
    // Время нужно ради готовности навыков: состояние боя начинается на
    // расстоянии того из них, что сейчас не на перезарядке.
    now: number,
    погода?: Weather
  ): AIState {
    const aquatic = ctx.definition.aquatic === true;
    // Подводное существо не отступает на сушу: там ему некуда деваться
    if (hpPercent < 0.15 && ctx.definition.type === 'normal' && !aquatic) return 'retreat';

    // Зов помощи при 30% HP
    if (hpPercent < 0.30 && ctx.definition.type !== 'world_boss' && !aquatic) return 'call_help';

    // Есть цель в аггро-таблице
    if (ctx.aggroTable.size > 0) {
      const topTarget = this.getTopThreatTarget(ctx);
      const player = players.find(p => p.id === topTarget);
      if (player) {
        const dist = this.distance(ctx.position, player.position);
        ctx.targetId = topTarget;
        ctx.targetPosition = player.position;
        // Бой начинается на расстоянии самого дальнего ГОТОВОГО навыка, а не
        // его полной дальности: как только способность ушла на перезарядку,
        // монстр должен сближаться. Раньше здесь стоял только attackRange (2 у
        // всех монстров), и дальности навыков в данных не значили ничего:
        // «Петля» с 8 метров и «Буря Горизонта» с 12 срабатывали вплотную.
        const дистанцияБоя = Math.max(ctx.definition.attackRange, this.maxSkillRange(ctx, now, погода));
        return dist <= дистанцияБоя ? 'attack' : 'chase';
      }
    }

    // Возвращаемся на патруль, если ушли далеко
    const distFromSpawn = this.distance(ctx.position, ctx.spawnPoint);
    if (distFromSpawn > ctx.definition.aggroRange * 2) {
      ctx.targetId = null;
      ctx.targetPosition = null;
      ctx.aggroTable.clear();
      return 'patrol';
    }

    // Сюда доходим только БЕЗ цели: аггро-блок выше вернул бы бой.
    // Чистка нужна на деградации угрозы (§404): стёртая угроза оставляла
    // бы протухшее targetPosition, и патрулирующий монстр смотрел бы на
    // уже забытого игрока — а facingOf выводит из этого и спину (§355).
    ctx.targetId = null;
    ctx.targetPosition = null;

    return ctx.patrolPoints.length > 0 ? 'patrol' : 'idle';
  }

  // ============================================================
  // Выполнение состояния
  // ============================================================
  private executeState(
    ctx: AIContext,
    _players: TargetPlayer[],
    now: number,
    погода?: Weather
  ): AIAction {
    switch (ctx.state) {
      case 'idle':
        return { type: 'idle' };

      case 'patrol': {
        if (ctx.patrolPoints.length === 0) return { type: 'idle' };
        const target = ctx.patrolPoints[ctx.patrolIndex];
        if (this.distance(ctx.position, target) < 1.5) {
          ctx.patrolIndex = (ctx.patrolIndex + 1) % ctx.patrolPoints.length;
        }
        return { type: 'move', destination: target };
      }

      case 'chase':
        return ctx.targetPosition
          ? { type: 'move', destination: ctx.targetPosition }
          : { type: 'idle' };

      case 'attack': {
        // Цель нужна для расстояния: навык выбирается под дистанцию, а не
        // «какой сильнее».
        const игрок = _players.find(p => p.id === ctx.targetId);
        const дистанция = игрок
          ? this.distance(ctx.position, игрок.position)
          : ctx.definition.attackRange;
        const skill = this.selectSkill(ctx, now, дистанция, погода);
        if (skill) {
          ctx.lastAttackTime[skill.id] = now;
          return { type: 'skill', targetId: ctx.targetId ?? undefined, skillId: skill.id };
        }
        // Базовая атака — только вплотную. Если не достаёт ничем, монстр
        // сближается, а не бьёт через полкарты: иначе «Петля» на перезарядке
        // превращалась бы в удар кулаком с двенадцати метров.
        // Погода в бою (§375): правило одно с игроками — в непогоду худеет
        // дальность только стрелкового боя, клинку погода её не снимает.
        if (дистанция <= combatReachMod(погода, ctx.definition.attackRange) * ctx.definition.attackRange) {
          return { type: 'attack', targetId: ctx.targetId ?? undefined };
        }
        return ctx.targetPosition
          ? { type: 'move', destination: ctx.targetPosition }
          : { type: 'idle' };
      }

      case 'retreat': {
        // Бежим от цели
        const fleeDir = ctx.targetPosition
          ? this.fleeDirection(ctx.position, ctx.targetPosition)
          : ctx.spawnPoint;
        return { type: 'flee', destination: fleeDir };
      }

      case 'call_help':
        // Звать помощь, но не стоять столбом: отходим к спавну. Раньше у
        // этого состояния не было destination, монстр замирал на месте
        // до самого боя — в том числе посреди воды.
        return { type: 'call_help', destination: ctx.spawnPoint };

      default:
        return { type: 'idle' };
    }
  }

  /**
   * Куда монстр смотрит сейчас (§355, удар в спину).
   *
   * Направления в данных нет — оно выводится из поведения: бьющий или
   * преследующий монстр смотрит на свою цель (значит, поймать его со спины
   * можно, только пока он занят кем-то другим), патрулирующий — на текущую
   * точку маршрута. Стоящий столбом спины не открывает: null честно означает
   * «смотри кругом», как у стражей без направления в shared/stealth.ts.
   */
  facingOf(ctx: AIContext): { x: number; z: number } | null {
    const цель = ctx.targetPosition;
    if (цель) {
      const dx = цель.x - ctx.position.x;
      const dz = цель.z - ctx.position.z;
      if (Math.hypot(dx, dz) > 1e-6) return { x: dx, z: dz };
    }
    if (ctx.state === 'patrol' && ctx.patrolPoints.length > 0) {
      const точка = ctx.patrolPoints[ctx.patrolIndex];
      const dx = точка.x - ctx.position.x;
      const dz = точка.z - ctx.position.z;
      if (Math.hypot(dx, dz) > 1e-6) return { x: dx, z: dz };
    }
    return null;
  }

  // ============================================================
  // Выбор навыка
  // ============================================================
  private selectSkill(ctx: AIContext, now: number, расстояние: number, погода?: Weather) {
    // Монстр без навыков — законное состояние: запасной удар для такого
    // монстра собирается отдельно, и раньше выбор навыков просто не
    // выполнялся. Читаем список один раз и подстраховываемся пустым.
    const available = (ctx.definition.skills ?? []).filter(skill => {
      const lastUsed = ctx.lastAttackTime[skill.id] ?? 0;
      if (now - lastUsed < skill.cooldown * 1000) return false;
      // Навык, который не достаёт до цели, не применяется: монстр не бьёт
      // «Петлёй» через полкарты, он подходит ближе.
      //
      // Сравнение с МАКСИМУМОМ, а не со skill.range: в ближнем бою достаёт
      // всё, что есть у монстра, и его собственная дистанция. Иначе
      // десять способностей с range: 0 — призыв, ярость, восстановление,
      // «Землетрясение» — стали бы недостижимы навсегда: ноль в данных у них
      // означает «у самой земли под ногами», а не «слишком далеко».
      // Погода в навыках (§387): дальний навык в непогоду не достаёт - та
      // же combatReachMod, что у стрелков. «В ближнем бою достаёт всё»
      // тоже режется погодой: иначе дальний монстр с подрезанной базовой
      // атакой стрелял бы навыком сквозь бурю, которую его база не видит.
      // Клинковым (range до 5) погода дальности не снимает вовсе.
      return расстояние <= Math.max(
        skill.range * combatReachMod(погода, skill.range),
        ctx.definition.attackRange * combatReachMod(погода, ctx.definition.attackRange),
      );
    });
    if (available.length === 0) return null;

    // Адаптивный босс (§413): добавляет копии способностей, полезных
    // против манеры группы. Обычные монстры идут как были.
    const босс = ctx.definition.type === 'boss' || ctx.definition.type === 'world_boss';
    const стойка = босс ? bossStance(ctx.bossMemory ?? emptyBossMemory(), ctx.aggroTable.size) : 'balanced';
    let выборка = available;
    if (стойка !== 'balanced') {
      выборка = [];
      for (const skill of available) {
        const bonus = Math.max(1, Math.floor(bossSkillBonus(skill, стойка)));
        for (let i = 0; i < bonus; i++) выборка.push(skill);
      }
    }
    if (выборка.length === 1) return выборка[0];

    // Случайный выбор с весом по урону — ровно то, что обещал комментарий до
    // него: код брал самый сильный из готовых, и разнообразия не было вовсе.
    //
    // Вес не меньше единицы: у части способностей урон равен нулю (клич, рык,
    // призыв), и при весе ровно по урону они выпадали бы с вероятностью ноль, то
    // есть поле снова стало бы мёртвым. Рык весит 1 и выпадает редко.
    let суммаВесов = 0;
    for (const skill of выборка) суммаВесов += this.весНавыка(skill);
    let roll = Math.random() * суммаВесов;
    for (const skill of выборка) {
      roll -= this.весНавыка(skill);
      if (roll <= 0) return skill;
    }
    // Сумма весов и roll одного порядка, но из-за округления дробей кубик мог
    // не выпасть ни на одном: тогда берётся первый готовый.
    return выборка[0];
  }

  /**
   * Вес способности при случайном выборе: урон, но не меньше единицы.
   *
   * Единица нужна способностям без урона (клич, рык, призыв): при весе ноль они
   * не выпадали бы никогда, и данные снова были бы мёртвыми.
   */
  private весНавыка(skill: { damage: number }): number {
    return Math.max(1, Number(skill.damage) || 0);
  }

  /**
   * Дальность самого далёкого навыка, который сейчас не на перезарядке.
   *
   * Если готовых навыков нет, возвращается ноль — и монстр идёт вплотную,
   потому что иначе с навыком на перезарядке он бил бы издалека.
   */
  private maxSkillRange(ctx: AIContext, now: number, погода?: Weather): number {
    let дальность = 0;
    // Пустой список — не ошибка: у монстра просто нет способностей, и он
    // дерётся вплотную базовой атакой.
    for (const skill of ctx.definition.skills ?? []) {
      const lastUsed = ctx.lastAttackTime[skill.id] ?? 0;
      // Погода в навыках (§387): в непогоду монстр сближается на глубину
      // погодной дальности, а не мечтает о выстреле сквозь бурю.
      const эффективная = skill.range * combatReachMod(погода, skill.range);
      if (now - lastUsed >= skill.cooldown * 1000 && эффективная > дальность) {
        дальность = эффективная;
      }
    }
    return дальность;
  }

  // ============================================================
  // Вспомогательные методы
  // ============================================================
  addThreat(instanceId: string, characterId: string, amount: number): void {
    const ctx = this.contexts.get(instanceId);
    if (!ctx) return;
    const current = ctx.aggroTable.get(characterId) ?? 0;
    ctx.aggroTable.set(characterId, current + amount);
    // Реакция на урон — групповая (§404): удар по одному будит стаю рядом.
    // Одна точка для всей угрозы: takeDamage и любой внешний вызов идут
    // через неё, и правило не разъедется по местам.
    this.поделитьсяУгрозой(ctx, characterId, amount);
  }

  /**
   * Стая включается в бой (§404, групповые атаки).
   *
   * Правило союзничества: свой вид всегда; чужая фракция — только если она
   * не «нейтральная». Нейтралью (животные) разные виды не дружат: волк не
   * должен вступаться за оленя, который первый получил по морде. Ватага
   * разбойников (faction: bandit) и комната данжа одной фракции — вступаются.
   *
   * Одноходовая передача: угроза копируется СОСЕДУ напрямую, а не через
   * его addThreat — иначе удар по одному раскалывал бы аггро по цепочке
   * через всю карту, и стая превращалась бы в одну общую голову.
   */
  private поделитьсяУгрозой(жертва: AIContext, characterId: string, угроза: number): void {
    if (!characterId || !(угроза > 0)) return;
    for (const сосед of this.contexts.values()) {
      if (!this.союзник(сосед, жертва)) continue;
      // Уже знает — не раздуваем: повторные удары по одному монстру не
      // должны копить угрозу соседу пропорционально числу попаданий.
      if (сосед.aggroTable.has(characterId)) continue;
      сосед.aggroTable.set(characterId, угроза * PACK_THREAT_SHARE);
    }
  }

  /** Сосед слышит бой: см. правило в поделитьсяУгрозой. */
  private союзник(сосед: AIContext, жертва: AIContext): boolean {
    if (сосед === жертва || сосед.state === 'dead') return false;
    // Чужой шард/подземелье — не союзник: инстансы одного вида живут в
    // разных мирах, и радиус их всё равно не свяжет.
    if (сосед.shardId !== жертва.shardId) return false;
    if (this.distance(сосед.position, жертва.position) > PACK_AGGRO_RADIUS) return false;
    if (сосед.definition.id === жертва.definition.id) return true;
    const фракция = жертва.definition.faction;
    return фракция !== 'neutral' && сосед.definition.faction === фракция;
  }

  /**
   * Зов помощи: соседи получают угрозу на цель зовущего (§404).
   *
   * Раньше состояние уходило клиенту анимацией и никого не звало. База
   * Math.max(угроза, 1) нужна на случай, когда зовущий подобран аггро по
   * близости и его собственная угроза нулевая: союзник идёт на игрока,
   * а не получает ноль и не считается «тоже аггро» без аггро.
   */
  private позватьСоюзников(ctx: AIContext): void {
    const top = this.getTopThreatTarget(ctx);
    const враг = top || ctx.targetId;
    if (!враг) return;
    const угроза = top ? (ctx.aggroTable.get(top) ?? 0) : 0;
    this.поделитьсяУгрозой(ctx, враг, Math.max(угроза, THREAT_FORGET));
  }

  /**
   * Игрок умер или вышел: монстры забывают его и возвращаются на спавн.
   * Без этого аггро висит вечно, и ИИ добивает игрока после каждого
   * респавна (death-loop), в том числе уже офлайн.
   */
  clearThreatAndReturn(characterId: string): void {
    for (const ctx of this.contexts.values()) {
      if (!ctx.aggroTable.has(characterId)) continue;
      ctx.aggroTable.delete(characterId);
      if (ctx.targetId === characterId) {
        ctx.targetId = null;
        ctx.targetPosition = null;
      }
      if (ctx.aggroTable.size === 0) {
        ctx.position = { ...ctx.spawnPoint };
        ctx.state = 'patrol';
      }
    }
  }

  takeDamage(instanceId: string, damage: number, attackerId: string): boolean {
    const ctx = this.contexts.get(instanceId);
    if (!ctx || ctx.state === 'dead') return false;
    ctx.currentHp = Math.max(0, ctx.currentHp - damage);
    // Износ брони: каждое применённое попадание считается (§374). Дошло ли
    // оно до защиты - решает effectiveDefense при чтении, здесь только счёт.
    ctx.armorHits += 1;
    this.addThreat(instanceId, attackerId, damage);
    if (ctx.currentHp === 0) {
      ctx.state = 'dead';
      this.contexts.delete(instanceId);
      return true; // монстр погиб
    }
    return false;
  }

  /**
   * Оглушить монстра на заданный срок (парирование игрока, roadmap §412).
   * False для мёртвого или незнающего экземпляра и для нулевого срока:
   * оглушать труп не нужно, а молчаливый отказ честнее записи в пустоту.
   */
  stun(instanceId: string, durationMs: number): boolean {
    const ctx = this.contexts.get(instanceId);
    if (!ctx || ctx.state === 'dead' || !(durationMs > 0)) return false;
    ctx.stunnedUntil = Date.now() + durationMs;
    return true;
  }

  private getTopThreatTarget(ctx: AIContext): string {
    let top = '';
    let maxThreat = -1;
    for (const [id, threat] of ctx.aggroTable) {
      if (threat > maxThreat) { maxThreat = threat; top = id; }
    }
    return top;
  }

  private distance(a: Vector3, b: Vector3): number {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
  }

  /**
   * Настоящая высота земли под точкой мира (§376).
   *
   * null - рельефа в этой точке для сервера нет: координаты карманов
   * интерьеров (x от 4000) лежат ЗА краем мира, и clamp высотной функции
   * вернул бы высоту края вместо пола комнаты. Там y приходит из данных,
   * как и приходил. Подводным существам высота дна не судьба: они плавают,
   * а не стоят.
   */
  private высотаЗемли(x: number, z: number, подводное: boolean): number | null {
    if (подводное) return null;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    if (Math.abs(x) > WORLD_HALF || Math.abs(z) > WORLD_HALF) return null;
    return groundHeight(x, z);
  }

  private fleeDirection(from: Vector3, threat: Vector3): Vector3 {
    const dx = from.x - threat.x;
    const dz = from.z - threat.z;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    return { x: from.x + (dx / len) * 20, y: from.y, z: from.z + (dz / len) * 20 };
  }

  private generatePatrolPoints(center: Vector3, radius: number, count: number): Vector3[] {
    // Точки патруля — только на суше. Иначе разбойник выбирал маршрут
    // через озеро, уходил в воду и там замирал.
    const points: Vector3[] = [];
    for (let i = 0; points.length < count && i < count * 10; i++) {
      const angle = (points.length / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.9;
      const r = radius * (0.5 + Math.random() * 0.5);
      const p = {
        x: center.x + Math.cos(angle) * r,
        y: center.y,
        z: center.z + Math.sin(angle) * r,
      };
      if (isDeepWater(p.x, p.z)) continue;
      points.push(p);
    }
    return points;
  }

  /**
   * Точки патруля подводного существа — только в глубокой воде.
   * Обратная задача generatePatrolPoints: там точки ищутся на суше,
   * потому что сухопутный монстр не умеет плавать.
   */
  private generateWaterPatrolPoints(center: Vector3, radius: number, count: number): Vector3[] {
    const points: Vector3[] = [];
    for (let i = 0; points.length < count && i < count * 20; i++) {
      const angle = (points.length / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.9;
      const r = radius * (0.4 + Math.random() * 0.6);
      const p = {
        x: center.x + Math.cos(angle) * r,
        y: center.y,
        z: center.z + Math.sin(angle) * r,
      };
      if (!isDeepWater(p.x, p.z)) continue;
      points.push(p);
    }
    // Если вокруг спавна мелко (озеро небольшое), патрулируем хотя бы
    // вокруг самой точки — иначе существо стояло бы столбом
    return points.length ? points : [{ ...center }];
  }

  getContext(instanceId: string): AIContext | undefined {
    return this.contexts.get(instanceId);
  }

  /** Убрать инстанс монстра из мира (деспавн данжевых монстров) */
  removeInstance(instanceId: string): void {
    this.contexts.delete(instanceId);
  }

  getAllInstances(): AIContext[] {
    return Array.from(this.contexts.values());
  }
}
