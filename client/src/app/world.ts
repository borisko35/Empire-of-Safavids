// ============================================================
// Игровой мир: сокеты, движение, бой — Empire of Sefevids
// ============================================================
// Протокол: shared/constants.ts (SOCKET_EVENTS / SERVER_EVENTS).

import { socket, attachConnectionStateTracking } from './net';
import { api } from './api';
import { t, tOr, detectLocale, loadLocale, имяПредмета } from './i18n';
import { Character, session, Vec3 } from './state';
import { World, PlayerEntity } from './entities';
import { loadPanelContent, checkWaterDanger, resetWaterDanger, loadActiveMount, loadShop, loadSkills, loadParty } from './panels';
import { setHubStaff } from './hub';
import { requestCutsceneForQuest, advance, isCutscenePlaying } from './cutscene';
import { openNpcDialogue } from './dialogue';
import { NPC_WORLD_POSITIONS, questNpcPosition } from './game3d/npc';
import { revealAround, loadFog, flushFog } from './minimapFog';
import { GATE, groundHeight, waterSurfaceY } from './game3d/terrain';
import { STAMINA, GAME_VERSION, SOCKET_EVENTS, SERVER_EVENTS, REGION_SPAWNS } from '../../../shared/constants';
import { QuestDef, QuestObjectiveDef } from './state';
import { World3D } from './game3d/world3d';
import { audio } from './audio';
import { создатьАвтобой, запустить, остановить } from './autobattle';
import {
  getSettings, updateSettings, applyDisplayMode, onSettingsChange,
  type DisplayMode, type GraphicsLevel,
} from './settings';
import { gearFromEquipment } from './hud';
import { оптимизаторЗагрузки } from './game3d/loadingOptimizer';
import {
  chatMessage, chatVisible, closeChat, hideTarget, loadInventory, loadQuests, loadRegions, updateMinimap, renderUnreadBadge,
  refreshDailyTasksBadge,
  drawWorldMap,
  loadSkillbar, getHotbarSlots, openChat, refreshBars, setWorldTime, showTarget, startCooldown,
  tickCooldowns, toast, loadBuffs, clearBuffs,
  showGuestBanner, promptClaimAccount,
} from './hud';
import { initTutorial, onTutorialAction, tickTutorial } from './tutorial';
import { initSiegeOnboarding, stopSiegeOnboarding } from './siege';
import { initDeathScreen, hideDeathScreen, isDead } from './deathScreen';
import { loadAccountLinks } from './accountLinks';
import { startVoteReminder } from './voteReminder';
import { onPvpMatchFound, onPvpArenaEnd, onPvpMyHpChanged } from './pvp';
import { isCombatErrorCode, COMBAT_ERROR_KEYS } from '../../../shared/combatErrors';
import { setActiveDebuffs, addDebuff, clearDebuffs, isStunnedNow } from './debuffs';
import { setStance, isStance, getStance, STANCES, STANCE_ORDER } from './stance';
import { icon, type IconName } from '../ui/icons';
import { появиться } from './uiMotion';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const MOVE_SEND_MS = 100;   // частота пакетов движения (лимит анти-чита 30/сек)

/**
 * В этой точке вода глубже, чем брод: сухопутному монстру сюда нельзя.
 * Порог тот же, что и переход в плавание у игрока (world3d SWIM_MIN_DEPTH).
 */
function swimNeeded(x: number, z: number): boolean {
  const surf = waterSurfaceY(x, z);
  return surf !== null && surf - groundHeight(x, z) > 1.2;
}

let world3d: World3D | null = null;
let world: World | null = null;
let me: PlayerEntity | null = null;
let raf = 0;
let lastFrame = 0;
let lastMoveSent = 0;
/** Обратный отсчёт до следующей проверки «опасность в воде» (раз в секунду) */
let dangerTick = 0;
let lastMinimapDraw = 0;
let lastFogSave = 0;
let lastWorldmapDraw = 0;
let lastExploreCheck = 0;
// Уже отправленные explore-цели (чтобы не спамить endpoint каждый тик)
const exploreSent = new Set<string>();
let night = 0;


// ── Стрелка-навигатор: цель активного квеста ─────────────────
let navDefs: QuestDef[] | null = null;
let navTimer: ReturnType<typeof setInterval> | null = null;

// Якоря регионов для стрелки навигатора.
//
// ЧТО БЫЛО. Таблица дублировала REGION_SPAWNS из shared/constants, и все
// семь якорей стояли рядом со столицей: z от -170 до 200 при том, что
// зоны Хорасана лежат на z 700..1050. Стрелка вела к цели за полкилометра
// от зоны, к которой цель относилась.
//
// Теперь берётся из общего места, чтобы список нельзя было развести
// снова, и каждая точка лежит ВНУТРИ своей полосы.
const REGION_ANCHORS: Record<string, { x: number; z: number }> = REGION_SPAWNS;
const EXPLORE_ANCHORS: Record<string, { x: number; z: number }> = {
  tabriz_gate: GATE, isfahan_bazaar: { x: 34, z: 34 }, ottoman_camp_isfahan: { x: 34, z: 26 },
};

function resolveQuestTarget(obj: QuestObjectiveDef, def: QuestDef): { x: number; z: number; label: string } | null {
  if (!me) return null;
  const withDist = (x: number, z: number) =>
    ({ x, z, label: `${obj.description} · ${Math.round(Math.hypot(x - me!.pos.x, z - me!.pos.z))} ${t('nav.m')}` });
  const anchor = REGION_ANCHORS[def.npcGiverRegion];

  if (obj.type === 'kill') {
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    if (world) {
      for (const m of world.monsters.values()) {
        if (m.monsterId !== obj.target || m.deadAt) continue;
        const d = Math.hypot(m.pos.x - me.pos.x, m.pos.z - me.pos.z);
        if (d < bestD) { bestD = d; best = { x: m.pos.x, z: m.pos.z }; }
      }
    }
    if (best) return withDist(best.x, best.z);
    // Монстров этого вида нет в мире — ведём к ближайшей точке спавна
    // из квеста, а не к центру региона (иначе линия упирается в ворота/плазу)
    if (obj.spawnPoints?.length) {
      let bestSpawn: { x: number; z: number } | null = null;
      let bestSpawnD = Infinity;
      for (const sp of obj.spawnPoints) {
        const d = Math.hypot(sp.x - me.pos.x, sp.z - me.pos.z);
        if (d < bestSpawnD) { bestSpawnD = d; bestSpawn = sp; }
      }
      if (bestSpawn) return withDist(bestSpawn.x, bestSpawn.z);
    }
    if (anchor) return withDist(anchor.x, anchor.z);
    return null;
  }
  if (obj.type === 'talk') {
    const npc = questNpcPosition(obj.target);
    if (npc) return withDist(npc.x, npc.z);
    // Цели-спутника нет в мире: сначала сдающий квест NPC, потом точки квеста,
    // и только потом ближайший квестный NPC региона (не любой рядом стоящий)
    const turnIn = def.npcGiver ? questNpcPosition(def.npcGiver) : null;
    if (turnIn) return withDist(turnIn.x, turnIn.z);
    if ((obj as any).spawnPoints?.length) {
      let bestSpawn: { x: number; z: number } | null = null;
      let bestSpawnD = Infinity;
      for (const sp of (obj as any).spawnPoints as { x: number; z: number }[]) {
        const d = Math.hypot(sp.x - me!.pos.x, sp.z - me!.pos.z);
        if (d < bestSpawnD) { bestSpawnD = d; bestSpawn = sp; }
      }
      if (bestSpawn) return withDist(bestSpawn.x, bestSpawn.z);
    }
    const anchor = REGION_ANCHORS[def.npcGiverRegion];
    if (anchor) return withDist(anchor.x, anchor.z);
    let best: { x: number; z: number } | null = null;
    let bestD = Infinity;
    for (const npc of Object.values(NPC_WORLD_POSITIONS)) {
      if (!npc.quest) continue;
      const d = Math.hypot(npc.x - me.pos.x, npc.z - me.pos.z);
      if (d < bestD) { bestD = d; best = npc; }
    }
    if (best) return withDist(best.x, best.z);
  }
  if (obj.type === 'explore') {
    const a = EXPLORE_ANCHORS[obj.target];
    if (a) return withDist(a.x, a.z);
  }
  // фолбэк по spawnPoints из квеста (если NPC неизвестен)
  if ((obj as any).spawnPoints?.length) {
    let bestSpawn: { x: number; z: number } | null = null;
    let bestSpawnD = Infinity;
    for (const sp of (obj as any).spawnPoints as { x: number; z: number }[]) {
      const d = Math.hypot(sp.x - me!.pos.x, sp.z - me!.pos.z);
      if (d < bestSpawnD) { bestSpawnD = d; bestSpawn = sp; }
    }
    if (bestSpawn) return withDist(bestSpawn.x, bestSpawn.z);
  }
  return anchor ? withDist(anchor.x, anchor.z) : null;
}

// ── Журнал квестов (J): активные с прогрессом и маркерами ────
let questDefsCache: QuestDef[] | null = null;
async function getQuestDefs(): Promise<QuestDef[]> {
  if (!questDefsCache) questDefsCache = (await api.quests()).quests;
  return questDefsCache;
}

async function refreshQuestPanelJ(): Promise<void> {
  const listEl = document.getElementById('quests-j-list');
  if (!listEl) return;
  const cid = session.character?.id;
  if (!cid) {
    listEl.innerHTML = '<div class="quest-j-empty">' + t('world.qj_no_char') + '</div>';
    return;
  }
  try {
    const [defs, { quests }] = await Promise.all([getQuestDefs(), api.questState(cid)]);
    const active = (quests || []).filter((q) => q.status === 'active');
    if (!active.length) {
      listEl.innerHTML = '<div class="quest-j-empty">' + t('world.qj_empty') + '<br><small>' + t('world.qj_empty_hint') + '</small></div>';
      return;
    }
    listEl.innerHTML = active.map((q) => {
      const def = defs.find((d) => d.id === q.questId);
      const progress = q.progress || {};
      const objHtml = (def?.objectives ?? []).map((o) => {
        const have = progress[o.id] ?? 0;
        const done = have >= o.required;
        const counter = o.type === 'kill' || o.type === 'collect' ? ` ${Math.min(have, o.required)}/${o.required}` : '';
        return `<div class="quest-j-desc ${done ? 'done' : ''}">${done ? '✓' : '•'} ${o.description}${counter}</div>`;
      }).join('');
      const title = def ? ((session as unknown as { lang?: string }).lang === 'en' ? def.title : def.titleRu) : q.questId;
      return `<div class="quest-j-item" data-quest="${q.questId}">` +
        `<div class="quest-j-title">◆ ${title}</div>` +
        objHtml +
        `</div>`;
    }).join('');
  } catch {
    listEl.innerHTML = '<div class="quest-j-empty">' + t('world.qj_error') + '</div>';
  }
}

async function refreshNavTarget(): Promise<void> {
  if (!session.character || !world3d) return;
  try {
    if (!navDefs) navDefs = (await api.quests()).quests;
    const { quests: state } = await api.questState(session.character.id);
    const active = state.filter((q) => q.status === 'active');
    let target: { x: number; z: number; label: string } | null = null;
    for (const st of active) {
      const def = navDefs.find((q) => q.id === st.questId);
      if (!def) continue;
      const obj = def.objectives.find((o) => !o.optional && (st.progress[o.id] ?? 0) < o.required);
      if (!obj) continue;
      target = resolveQuestTarget(obj, def);
      if (target) break;
    }
    world3d.setNavTarget(target);
    const el = document.getElementById('nav-hud');
    if (el) {
      el.classList.toggle('hidden', !target);
      el.textContent = target ? ('🎯 ' + target.label) : '';
    }
  } catch {
    /* навигация не критична */
  }
}

// ── Вход в мир ───────────────────────────────────────────────

/**
 * Один кадр браузера — дать экрану загрузки отрисоваться до тяжёлой сборки.
 *
 * ЧТО БЫЛО. Только `requestAnimationFrame`. А он НЕ СРАБАТЫВАЕТ, пока вкладка
 * не видна: свёрнутое окно, другая вкладка, фоновое приложение на телефоне.
 * Тогда промис не разрешается никогда, `enterWorld` встаёт на этом `await`,
 * и игрок видит застывший экран загрузки — без ошибки, без сети, навсегда.
 * Наблюдено при входе в невидимую вкладку: больше минуты экран загрузки, ноль
 * запросов, ноль строк в консоли, состояние «Отключено».
 *
 * На живого игрока это тоже нападает: уйти со вкладки во время загрузки —
 * обычное дело, особенно на телефоне.
 *
 * Теперь гонка: кадр ИЛИ таймаут. Если кадр пришёл — поведение прежнее. Если
 * вкладка невидима, кадра не будет и не нужно: рисовать всё равно некому, а ждать
 * бессмысленно. Потолок 120 мс — экран успевает отрисоваться на обычной машине,
 * а на скрытой вкладке ожидание сокращается с бесконечности до 120 мс.
 */
function nextPaint(): Promise<void> {
  return new Promise<void>((r) => {
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      r();
    };
    requestAnimationFrame(finish);
    setTimeout(finish, 120);
  });
}

/**
 * Минимальная длительность экрана загрузки, мс.
 * Реальный мир собирается за ~1,3 с, и экран «моргал» — вход в игру
 * выглядел как сбой. Теперь полоса плавно добирает до 100% и держит
 * экран, пока не пройдёт это время. Если загрузка реально дольше
 * (слабый ПК, медленная сеть) — ждём её, а не обрываем.
 *
 * БЫЛО 25_000: искусственное удержание сделало вход минимум 25-секундным
 * даже на готовом мире — игрок всё это время видел «Вход в мир…» и считал,
 * что игра тормозит. Оставляем короткую сглаживающую паузу, чтобы не
 * мелькал экран на быстрой машине, но не держим игрока после готовности.
 */
const MIN_LOADING_MS = 1_500;
/** Подсказки, которые сменяются на экране загрузки */
const LOADING_TIPS = [
  'loading.tip_1', 'loading.tip_2', 'loading.tip_3',
  'loading.tip_4', 'loading.tip_5', 'loading.tip_6',
  'loading.tip_7', 'loading.tip_8', 'loading.tip_9',
  'loading.tip_10', 'loading.tip_11', 'loading.tip_12',
];
/** Как часто меняется подсказка, мс */
const TIP_EVERY_MS = 2200;

let loadingStart = 0;
let loadingShown = 0;
let loadingTarget = 0;
let loadingLabel = '';
let loadingRaf = 0;
let tipAt = 0;
let tipIx = 0;

/** Прогресс и подпись на экране загрузки (0..1) */
function setLoading(fraction: number, text: string): void {
  const fill = $('loading-fill');
  if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
  const label = $('loading-text');
  if (label) label.textContent = text;
  const progress = $('loading-progress');
  if (progress) progress.textContent = `${Math.round(Math.max(0, Math.min(1, fraction)) * 100)}%`;
}

/**
 * Плавная анимация полосы: реальный прогресс не может «перепрыгнуть»
 * Allowed — так заполнение выглядит живым, а не рывком. Подсказка внизу
 * меняется каждые TIP_EVERY_MS, чтобы ожидание не было пустым.
 */
function startLoadingLoop(): void {
  const tick = (): void => {
    const elapsed = performance.now() - loadingStart;
    const k = Math.max(0, Math.min(1, elapsed / MIN_LOADING_MS));
    // easeOutCubic: быстрый разгон, мягкое торможение у 100%
    const allowed = 1 - Math.pow(1 - k, 3);
    const goal = Math.min(loadingTarget, allowed);
    if (goal > loadingShown) loadingShown = goal;
    setLoading(loadingShown, loadingLabel);
    if (elapsed - tipAt >= TIP_EVERY_MS) {
      tipAt = elapsed;
      tipIx = (tipIx + 1) % LOADING_TIPS.length;
      const tip = $('loading-tip');
      if (tip) {
        tip.textContent = t(LOADING_TIPS[tipIx]);
        tip.classList.remove('tip-fade');
        void tip.offsetWidth; // рестарт CSS-анимации появления
        tip.classList.add('tip-fade');
      }
    }
    loadingRaf = requestAnimationFrame(tick);
  };
  loadingRaf = requestAnimationFrame(tick);
}

/** Задать реальный прогресс, не перескакивая к тому, что уже нарисовано */
function markLoading(fraction: number, text: string): void {
  loadingTarget = fraction;
  loadingLabel = text;
}

/** Задать реальный прогресс и включить экран загрузки */
function showLoading(fraction: number, text: string): void {
  loadingStart = performance.now();
  loadingShown = 0;
  loadingTarget = fraction;
  loadingLabel = text;
  tipAt = 0;
  tipIx = 0;
  const tip = $('loading-tip');
  if (tip) tip.textContent = t(LOADING_TIPS[0]);
  setLoading(0, text);
  $('overlay-loading')?.classList.remove('hidden');
  cancelAnimationFrame(loadingRaf);
  startLoadingLoop();
}

/** Дойти до 100% и дождаться MIN_LOADING_MS, затем спрятать экран */
async function finishLoading(): Promise<void> {
  loadingTarget = 1;
  loadingLabel = t('loading.ready');
  const left = MIN_LOADING_MS - (performance.now() - loadingStart);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
  setLoading(1, t('loading.ready'));
  hideLoading();
}

function hideLoading(): void {
  cancelAnimationFrame(loadingRaf);
  loadingRaf = 0;
  $('overlay-loading')?.classList.add('hidden');
}

/** Имя, класс и уровень героя — карточка главного меню (Esc) */
/**
 * Пока летит запрос на вход или выход, повторные клики по двери
 * игнорируются. Без этого при медленной сети можно успеть отправить
 * несколько запросов и получить два телепорта подряд.
 */
let doorBusy = false;

function fillMenuInfo(): void {
  // Версию берём из общей константы: раньше «v0.2.0» было вписано прямо
  // в разметку и разошлось с GAME_VERSION на сервере
  const ver = $('menu-version');
  if (ver) ver.textContent = `v${GAME_VERSION}`;

  const c = session.character;
  if (!c) return;
  const info = $('menu-char-info');
  if (info) {
    info.textContent =
      `${c.name} · ${t('panels.char_class')}: ${c.class} · ${t('panels.char_level')}: ${c.level}`;
  }
}

/**
 * Вход в здание и выход из него.
 *
 * ТУТ БЫЛА НЕДОСТАЮЩАЯ ЗВЕНО. 3D-слой давно умел определять клик по двери
 * (pickDoor) и телепортировать по подтверждению сервера (enterBuildingAt /
 * exitBuildingAt), десять комнат были нарисованы и стояли в сцене — но
 * обработчик двери в world3d.init НЕ ПЕРЕДАВАЛИ. Сценарий: игрок подходит к
 * двери, жмёт, ничего не происходит, дверь выглядит как часть стены.
 * Пять публичных методов World3D при этом ни разу не вызывались.
 *
 * Почему телепорт только по ответу сервера, а не сразу на клик. Сервер
 * проверяет, что игрок действительно у двери, и двигает позицию в базе и
 * Redis. Если телепортировать локально, не дождавшись ответа, первый же
 * пакет движения из старой точки прилетит раньше, чем сервер сбросит
 * трекинг, и античит выкинет за спидхак. Поэтому клик только спрашивает
 * сервер, а перемещение происходит в ответе на его «да».
 */
function enterOrExitBuilding(action: string, buildingId: string, nameRu: string, entranceId?: string): void {
  if (!world3d) return;
  // Ссылку берём в локальную переменную: внутри обратного вызова сервера
  // TypeScript уже не видит сужения «world3d не пуст», полученного выше, —
  // а ссылка на мир за это время не исчезает: сменить её может только
  // полная пересборка сцены, которая пересоздаёт и эту функцию
  const w3d = world3d;
  // Пока запрос летит, повторные клики игнорируем: иначе при медленной
  // сети можно застрять в ожидании и получить два телепорта подряд
  if (doorBusy) return;
  doorBusy = true;

  const event = action === 'exit' ? SOCKET_EVENTS.INTERIOR_EXIT : SOCKET_EVENTS.INTERIOR_ENTER;
  let settled = false;
  const done = (): void => {
    if (settled) return;
    settled = true;
    doorBusy = false;
  };

  // Страховка: если сервер не ответил ни отказом, ни успехом (обрыв связи,
  // перезагрузка сервера), дверь должна перестать «залипать» иначе
  window.setTimeout(() => {
    if (settled) return;
    done();
    // Причина отказа от входа: сервер различает три случая, и каждый
// требует своего действия от игрока.
    toast(t('world.inside_failed'), 'error');
  }, 6000);

  socket.emit(
    event,
    { buildingId, entranceId },
    (res: { ok: boolean; target?: { x: number; y: number; z: number }; reason?: string; deny?: string }) => {
      done();
      if (!res?.ok) {
        // Причины сервер отдаёт по-английски. Показываем перевод по
        // смыслу, а не сырую строку: игрок не должен видеть служебный текст
        // Отказы правил входа приходят полем deny с машиночитаемым значением.
        // Здесь оно переводится в текст: игрок не должен видеть служебные строки.
        const map: Record<string, string> = {
          entrance_denied: res.deny === 'too_loud'
            ? t('world.entrance_loud')
            : res.deny === 'seen'
            ? t('world.entrance_seen')
            : res.deny === 'no_gold'
            ? t('world.entrance_gold')
            : t('world.entrance_closed'),
          'Too far from the door': t('world.inside_far'),
          'Not inside': t('world.inside_not_inside'),
          'Unknown building': t('world.inside_unknown'),
          'Not authenticated': t('world.inside_not_auth'),
        };
        toast(map[res?.reason ?? ''] ?? t('world.inside_failed'), 'error');
        return;
      }
      if (!res.target) {
        toast(t('world.inside_failed'), 'error');
        return;
      }
      const ok = action === 'exit'
        ? w3d.exitBuildingAt(res.target)
        : w3d.enterBuildingAt(buildingId, res.target);
      if (!ok) {
        // Сервер разрешил, а локально перемещение не вышло: значит
        // локальное состояние разошлось с серверным. Молчать нельзя —
        // игрок увидит, что стоит у двери, и решит, что игра сломалась
        toast(t('world.inside_failed'), 'error');
        return;
      }
      toast(
        action === 'exit'
          ? t('world.inside_exit')
          : t('world.inside_enter').replace('{name}', nameRu || buildingId),
        'success',
      );
    },
  );
}


/**
 * Открыть панель по имени.
 *
 * Единственное место в игре, которое умеет открывать панель правильно:
 * показать её, подсветить кнопку в ряду и загрузить всё, что этой панели нужно
 * для отрисовки. Кнопка в ряду, хаб и NPC-клик пользуются именно ей — иначе
 * одна из точек входа забыла бы про доп. загрузку, и панель открылась бы пустой.
 */
export function openPanelById(panel: string): void {
  const el = document.getElementById(panel);
  if (!el) return;
  // ЧТО БЫЛО. Панели копились одна на другой. Открытие только снимало
  // класс hidden со своей панели и ничего не закрывало, а закрыть её было
  // нечем: кнопки «×» в разметке не было ни у одной из 37 панелей, а Esc
  // открывал меню, но панели не трогал. Итог, который и видел игрок: открыл
  // хаб, потом инвентарь, потом задачи — три панели друг на друге, верхняя
  // закрывает остальные, и снять их нечем, кроме повторного клика по кнопке
  // в ряду (о чём нигде не написано).
  closeAllPanels();
  // hidden снимается СИНХРОННО — состояние решает по нему togglePanel/Esc,
  // а анимация лишь красит уже показанное (§403, см. uiMotion.ts).
  el.classList.remove('hidden');
  появиться(el, 18);
  document.querySelector<HTMLButtonElement>(`.panel-toggles button[data-panel="${panel}"]`)
    ?.classList.add('active');
  audio.playFile('click', '/game/sounds/click.ogg', 0.45);
  // Инвентарь, квесты и карта тянут за собой то, что им нужно для отрисовки
  if (panel === 'panel-inventory') void loadInventory();
  if (panel === 'panel-quests') void loadQuests();
  if (panel === 'panel-quests-j') void refreshQuestPanelJ();
  if (panel === 'panel-regions') void loadRegions();
  loadPanelContent(panel);
}

/** Все панели HUD — то, что открывается кнопкой, хабом, NPC-кликом или клавишей */
function allPanels(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.hud.side-panel')];
}

/** Закрыть одну панель и погасить её кнопку в ряду */
export function closePanel(panel: string): void {
  document.getElementById(panel)?.classList.add('hidden');
  document.querySelector(`.panel-toggles button[data-panel="${panel}"]`)?.classList.remove('active');
}

/**
 * Закрыть все открытые панели.
 *
 * Возвращает, сколько их было — на этом держится Esc: сначала он закрывает
 * панель, и только если открытых панелей не было вовсе, открывает меню.
 * Иначе Esc всегда открывал бы меню поверх панели, и закрыть её было бы
 * по-прежнему нечем.
 */
export function closeAllPanels(): number {
  const open = allPanels().filter((p) => !p.classList.contains('hidden'));
  for (const p of open) closePanel(p.id);
  return open.length;
}

/**
 * Переключить панель: открыть (закрыв остальные) или закрыть, если открыта.
 *
 * Единая точка для кнопок в ряду и горячих клавиш. Раньше обе делали
 * `classList.toggle('hidden')` напрямую — мимо openPanelById, а значит мимо
 * доп. загрузки содержимого: панель по клавише открывалась, но с тем, что
 * успело нарисоваться в прошлый раз.
 */
export function togglePanel(panel: string): void {
  // Освобождаем курсор — иначе иконки панелей нельзя выбрать мышью:
  // пока указатель захвачен браузером (pointer lock), курсор скрыт и
  // попадания в DOM не срабатывают. Повторный клик по холсту вернёт захват.
  if (document.pointerLockElement) document.exitPointerLock();
  const el = document.getElementById(panel);
  if (!el) return;
  if (!el.classList.contains('hidden')) {
    closePanel(panel);
    return;
  }
  openPanelById(panel);
  if (panel === 'panel-inventory') onTutorialAction('open_inventory');
}

/**
 * Крестик в правом верхнем углу каждой панели.
 *
 * Ставится скриптом, а не в разметке: панелей 37, и вписать кнопку в каждую
 * значит ещё 37 мест, где её можно забыть при добавлении новой панели.
 * Повторный вызов ничего не дублирует — проверка по наличию кнопки.
 */
function installPanelCloseButtons(): void {
  for (const panel of allPanels()) {
    if (panel.querySelector(':scope > .panel-close')) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'panel-close';
    btn.title = t('common.close');
    btn.setAttribute('aria-label', t('common.close'));
    btn.textContent = '×';
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      closePanel(panel.id);
    });
    panel.prepend(btn);
  }
}

export async function enterWorld(character: Character): Promise<void> {
  session.character = character;
  session.hp = character.hp; session.maxHp = character.maxHp;
  session.mana = character.mana; session.maxMana = character.maxMana;
  session.stamina = character.stamina; session.maxStamina = character.maxStamina;
  session.level = character.level;
  session.experience = character.experience;

  showScreen('screen-world');
  // Экран потери связи показывается один раз и сам себя не прячет. Без этой
  // строки после первого обрыва оверлей остался бы висеть поверх нового
  // мира, и защита от повторного показа в showLostScreen() (которая нужна,
  // чтобы события обрыва пачками не заводили по два таймера) заблокировала
  // бы экран при следующем реальном обрыве уже в новой сессии.
  document.getElementById('overlay-lost')?.classList.add('hidden');
  // Экран загрузки со своей темой — пока собирается мир
  showLoading(0.08, t('loading.entering'));
  audio.ensureLoading();
  await nextPaint();
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((el) => {
    // innerHTML стирает детей элемента, а в кнопках с бейджами они есть:
    // без этой строки красная цифра непрочитанных уведомлений гибла при
    // входе в мир и больше не появлялась никогда.
    const badge = el.querySelector('.unread-badge');
    el.innerHTML = icon(el.dataset.icon as IconName, 18);
    if (badge) el.append(badge);
  });
  refreshBars();
  void loadSkillbar();
  void refreshNavTarget();
  if (navTimer) clearInterval(navTimer);
  navTimer = setInterval(() => void refreshNavTarget(), 3000);
  void loadRegions();
  void loadQuests();
  void startVoteReminder(character.id);

  // Сначала загружаем экипировку с сервера (если есть токен), чтобы не
  // задерживать вход в мир после тяжелой сборки 3D.
  // ЧТО БЫЛО. Экипировка загружалась после world3d.init(), что означало,
  // что общее время загрузки было world3d_init_time + api_equipment_time.
  // Теперь мы тянем экипировку заранее: общее время станет
  // max(world3d_init_time, api_equipment_time).
  let eqStateFromApi = null;
  if (session.token) {
    try {
      eqStateFromApi = await api.equipment(character.id);
    } catch (e) {
      console.warn("[enterWorld] Failed to load equipment early", e);
    }
  }

  // Оптимизация загрузки: инициируем кэш IndexedDB в фоне, не задерживая
  // вход в мир. Раньше здесь стоял await: открытие базы (а при заблокированной
  // IndexedDB — навсегда) держало экран «Вход в мир…» до старта сборки мира.
  // Ресурсы добавляются через оптимизаторЗагрузки.добавить() при конкретных
  // действиях (заход в подземелье, открытие инвентаря и т.д.).
  void оптимизаторЗагрузки.init();

  world = new World();
  world3d = new World3D();
  // Сборка мира тяжёлая (~сотни тысяч вершин). Она идёт этапами с
  // покадровой отдачей (§390): бар и надписи живут на всём протяжении,
  // вместо черного фриза на одной цифре.
  markLoading(0.2, t('loading.building'));
  await nextPaint();
  try {
    await world3d.init(document.getElementById('game3d-root') as HTMLElement, {
    onAttack: () => basicAttack(),
    onTarget: (name, hp, maxHp) => showTarget(name, hp, maxHp),
    onTargetCleared: () => hideTarget(),
    // Пометки окружения (§370): движок знает вид объекта, строку даёт словарь.
    // Движок не знает t() — его тесты живут без DOM, и импорт i18n туда
    // уронил бы набор (та история с gameI18n).
    onInteractiveHint: (kind) => {
      const ключ: Record<string, string> = {
        crate: 'env.push',
        oil_jug: 'env.ignite',
        awning: 'env.collapse',
      };
      return ключ[kind] ? t(ключ[kind]) : '';
    },
    onInteractive: (kind, state) => {
      // Тосты только на ПЕРЕХОДЫ состояния: «толкнул» и «повредил» на
      // каждый клик — спам, движение ящика и трещины сами говорят.
      if (state === 'broken') toast(t('env.broken'), 'info');
      else if (state === 'burning') toast(t('env.ignited'), 'info');
      else if (kind === 'awning' && state === 'collapsed') toast(t('env.collapsed'), 'info');
    },
    onNpc: (panel, name, npcId) => {
      // Клик по NPC: открыть связанную панель (кнопкой-переключателем,
      // чтобы не ломать состояние .hidden/.active)
      const btn = document.querySelector<HTMLButtonElement>(`.panel-toggles button[data-panel="${panel}"]`);
      const el = document.getElementById(panel);
      if (btn && el?.classList.contains('hidden')) btn.click();
      else loadPanelContent(panel);
      if (name) toast(`${name} — ${t('panels.npc_greeting')}`, 'info');
      // Диалог: ветвящаяся беседа, тон/дружба, засчитывает talk-цели квестов.
      //
      // `openNpcDialogue` ловит отказ САМ и показывает игроку тост
      // `dialogue.talk_failed`, поэтому этот `.catch` срабатывает не на сети,
      // а только на том, что не попало во внутренний try (поиск панели,
      // onTutorialAction). Панель к этому моменту уже открыта и приветствие
      // уже показано, то есть игрок не останется в пустоте. Но раньше здесь
      // стояло `.catch(() => {})` без причины, а по §153 у молчания она нужна.
      if (npcId) void openNpcDialogue(npcId)
        .catch((e) => console.warn('[dialogue] pre-dialogue step failed', e));
    },
    onDoor: (action, buildingId, nameRu, entranceId) => void enterOrExitBuilding(action, buildingId, nameRu, entranceId),
  }, (f) => markLoading(f, t('loading.building')));
  } catch (e) {
    // Мир покинули посреди постройки (выход/смерть во время загрузки):
    // недостроенный мир не продолжается, остальное обрабатывается как раньше.
    if ((e as Error).message !== 'world_init_aborted') throw e;
    return;
  }

  // Память о местности — по персонажу: у другого героя карта своя, и чужая
  // память была бы подменой. Загрузка идёт здесь, а не при создании персонажа
  // в данных: персонаж на карте появляется раньше, чем готов игровой мир.
  loadFog(character.id);
  me = {
    id: character.id,
    name: character.name,
    charClass: character.class,
    pos: { ...character.position },
    target: { ...character.position },
    moving: false,
    seed: 0,
    flipped: false,
    isSelf: true,
  };
  world.players.set(me.id, me);
  world3d.attach(world, me);
  // Восстанавливаем экипировку после инициализации мира
  // (данные уже были получены ранее, применяем готовое состояние)
  if (session.token && eqStateFromApi) {
    const equipped = new Set(eqStateFromApi.items.map((i) => i.slot));
    world3d.setLocalGear({
      ...gearFromEquipment(eqStateFromApi, eqStateFromApi.outfit),
      mail: equipped.has('mail'),
      helmet: equipped.has('helmet'),
      robe: equipped.has('robe'),
      turban: equipped.has('turban'),
      coat: equipped.has('coat'),
    });
  }

  // Восстановить состояние «внутри здания» по позиции спавна.
  //
  // ЧТО БЫЛО. Метод enterBuildingLocalAt был написан с этой самой целью и
  // комментарием, но его не вызывал НИКТО. Комнаты интерьеров лежат за
  // границей мира (комната у тракта около x=2500, а WORLD_HALF = 1200),
  // поэтому при входе внутрь здания выполнялся кламп границ: игрок
  // оказывался в (1170, 1170), а сервер видел скачок больше тысячи метров
  // и отвечал punish(speed_hack) — кик. Пять таких переподключений подряд,
  // и AntiCheatSystem вешал permanent-бан.
  //
  // Телепорта и пакета тут нет: сервер сам сбросил трекинг при авторизации,
  // нужно только вернуть клиенту правильный режим.
  const inside = world3d.enterBuildingLocalAt(me.pos.x, me.pos.z);
  if (inside) toast(t('world.inside_enter').replace('{name}', inside), 'info');
  markLoading(0.85, t('loading.connecting'));
  await nextPaint();
  fillMenuInfo();
  wireSettings();
  void loadAdminRights();
  void loadBuffs();
  // Активный скакун: без этого игрок входит в игру пешком, даже если
  // оставил коня в конюшне. Скорость нужна с первой секунды, а не после
  // первого захода в конюшню
  void loadActiveMount();
  // Настоящая стойка персонажа. Без этого клиент начинал бы каждый вход
  // с «Обычного боя» у себя в памяти, а сервер бит «Танцем серпа»: панель
  // показывала бы неверный выбор, и переключение по клавише сдвигало бы
  // игрока не с того места. Стойка живёт в базе, значит сервер обязан
  // назвать её при входе.
  void loadStanceFromServer();
  // Возврат от платёжного провайдера. Провайдер отправляет игрока обратно на
  // сайт с ?payment=<id>, и без проверки тут он вернулся бы в игру, не зная,
  // дошли деньги или нет. Платёж отмечается завершённым на сервере, а не
  // здесь, поэтому клиент только спрашивает и обновляет панель.
  void resumePaymentFromUrl();
  // Экипировка — тоже сразу: иначе аватар до первого открытия инвентаря
  // ходит с классовым оружием вместо надетого
  void loadInventory();
  if (session.isGuest) showGuestBanner();
  // Туториал новичка. Раньше не вызывался НИ РАЗУ, хотя был написан целиком:
  // игрок попадал в город с двадцатью кнопками без единой подсказки.
  void initTutorial(me.id);
  // «Осада Тебриза» (§416): сцена тревоги, бой и награда новичка
  void initSiegeOnboarding(me.id);
  // Счётчик задач дня на кнопке в ряду: цифра живёт в памяти клиента,
  // поэтому её надо переспросить при каждом входе в мир
  void refreshDailyTasksBadge();
  // Шаг «атакуй мечом» засчитывается на замахе (3D-слой сообщает через крючок)
  world3d?.setOnAttack(() => onTutorialAction('attack'));
  // Шаг «осмотритесь» засчитывается на реальном повороте камеры мышью
  world3d?.setOnCamera(() => onTutorialAction('camera'));
  // Защита: до этого клиент вообще не отправлял блок и уклонение, хотя сервер
  // их обрабатывал. Теперь ПКМ и двойное нажатие клавиши доходят до сервера.
  world3d?.setOnBlock(() => startBlock());
  world3d?.setOnDodge(() => startDodge());
  // Автобой запускается при входе в мир, если игрок его включал. Выключенный
  // по умолчанию: решение остаётся за игроком, и состояние живёт в
  // настройках, поэтому между сессиями переключатель не сбрасывается.
  if (автобой.включён) стартАвтобоя();
  resetWaterDanger();
  await finishLoading();
  audio.ensureGame();

  // Отладочный хук для e2e-проверок. В продакшене НЕ создаётся.
  //
  // ЧТО БЫЛО. Хук висел на `window` безусловно, с пометкой «не влияет на игру»,
  // и я приняла её за чистоту (§171). Проверка показала обратное:
  //
  //   __eos.tp(-777, 555)  → клиент переместился
  //   + один шаг клавишей   → сервер принял координату и записал её в базу
  //   {"x": -777, "z": 555.21}, зона caucasus_pass
  //
  // То есть это рабочий телепорт на 800 метров в любую точку карты, и
  // античит его не видит: нарушение speed_hack он ловит (замерено на спаме
  // клавиш: «Speed hack: 21.7 u/s»), а скачок координаты — нет, потому что
  // пакет движения уходит уже с новой точки.
  //
  // Крючок убран из продакшена по трём причинам: телепорт ломает игру, доступен
  // любому в консоли, и автотестов в репозитории, которые на него завязаны, нет
  // — проверил поиском по `__eos`: только исходники и карта.
  //
  // В разработке и на e2e-стенде хук остаётся: `import.meta.env.PROD`
  // подставляется сборщиком в константу, и мёртвая ветка вырезается целиком.
  if (!import.meta.env.PROD) {
    (window as unknown as { __eos: unknown }).__eos = {
      get monsters() { return [...(world?.monsters.values() ?? [])].map((m) => ({ id: m.instanceId, name: m.nameRu, x: Math.round(m.pos.x), z: Math.round(m.pos.z), hp: m.hp })); },
      get me() { return me ? { x: Math.round(me.pos.x), z: Math.round(me.pos.z) } : null; },
      get cam() { return world3d?.getCameraPose() ?? null; },
      setCam(yaw: number, pitch: number, dist?: number): void { world3d?.setCameraPose(yaw, pitch, dist); },
      attack(): void { world3d?.attackFromCamera(); },
      setHour(hour: number): void { world3d?.setClock(hour); },
      get audioMode() { return audio.currentMode; },
      // Движок для замеров кадра: снимок экрана из браузера не всегда можно
      // снять (окно бывает свёрнуто), а кадр нужно и видеть, и мерить числом.
      // Своего буфера у WebGL нет (preserveDrawingBuffer выключен), поэтому
      // рисовать и читать надо в одной задаче: composer.render() сразу за
      // вызовом. В прод-сборку это не попадает — как и весь __eos.
      get engine() { return world3d; },
      tp(x: number, z: number): void {
        if (me && world) {
          me.pos.x = x; me.pos.z = z;
          me.target = { ...me.pos };
        }
      },
    };
  }

  wireSocket();
  wireInput();

  if (socket.connected) {
    socket.emit('auth', { token: session.token, characterId: character.id });
  } else {
    socket.connect(); // по 'connect' обработчик сам пришлёт auth
  }
  chatMessage(null, t('world.connecting'), true);
  document.getElementById('chat-log')?.lastElementChild?.setAttribute('data-conn-status', '');

  lastFrame = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(loop);
}

export function leaveWorld(): void {
  cancelAnimationFrame(raf);
  stopSiegeOnboarding();
  audio.ensureAuth();
  if (navTimer) { clearInterval(navTimer); navTimer = null; }
  world3d?.setNavTarget(null);
  socket.disconnect();
  // Экран смерти не должен пережить выход из мира: он перекрывал бы
  // экран выбора персонажа (у него z-index выше экранов)
  hideDeathScreen();
  // Бонусы остаются в игре, но их таймер в HUD должен перестать тикать
  clearBuffs();
  // Эффекты монстров снимаем при выходе из мира по той же причине:
  // иначе иконка оглушения пережила бы выход в выбор персонажа, и
  // игрок вернулся бы в игру с пометкой «оглушён», хотя бить можно.
  // В базе эффекты снимает сервер по своему счёту; здесь - наш список.
  clearDebuffs();
  world3d?.dispose();
  world3d = null;
  world = null; me = null;
}

// ── Экраны ───────────────────────────────────────────────────

export function showScreen(id: string): void {
  for (const el of document.querySelectorAll<HTMLElement>('.screen')) {
    el.classList.toggle('hidden', el.id !== id);
  }
  // Появление нового экрана — тем же слоем, что и панели (§403): вход →
  // персонажи → мир. Скрытие остаётся мгновенным, см. uiMotion.ts.
  const показанный = document.getElementById(id) as HTMLElement | null;
  if (показанный && !показанный.classList.contains('hidden')) появиться(показанный);
}

// ── Сокет-протокол ───────────────────────────────────────────

/**
 * Начать абордаж цели.
 *
 * Клиент отправляет ТОЛЬКО идентификатор цели и режим. Уровень, позиция,
 * регион и годность цели сервер считает сам: если бы они присылались пакетом,
 * правило «не доверять клиенту» было бы пустым текстом, и подделка уровня в
 * один удар абордажила бы рейд без боя.
 */
export function начатьАбордаж(targetId: string, mode: 'pve' | 'pvp'): void {
  socket.emit('boarding:start', { targetId, mode });
}

function wireSocket(): void {
  // ── Абордаж (§191) ───────────────────────────────────────────────────
  //
  // Исход захода приходит ОДНИМ событием: заход считается целиком, а не
  // раундами. Отдельного «конца боя» не будет, и ждать его не нужно.
  //
  // Код причины читается так же, как в combat:error. Молчание при отказе —
  // худший вариант: игрок на воде нажал «абордаж» и не понял, почему ничего
  // не произошло.
  socket.on('boarding:result', (r: {
    ok?: boolean;
    youWon?: boolean;
    gold?: number;
    items?: string[];
    code?: string;
    targetNameRu?: string;
    boardedBy?: string;
  }) => {
    if (!r?.ok) {
      toast(t('panels.boarding_refused'), 'error');
      return;
    }
    // Поле означает «победил тот, кому отправлено»: у атакующего это его
    // победа, у жертвы — её. Одно поле, одно значение, обе стороны читают
    // одинаково; прежние attackerWon приходилось переворачивать на сервере,
    // и расхождение жило только в комментариях.
    const имя = r.targetNameRu ?? '';
    if (r.youWon) {
      const добыча = (r.items?.length ?? 0) > 0
        ? ` ${t('panels.boarding_loot')}: ${r.items!.join(', ')}`
        : '';
      toast(`${t('panels.boarding_won')}: ${имя} ${t('panels.boarding_gold')} ${r.gold ?? 0}${добыча}`, 'info');
    } else {
      toast(`${t('panels.boarding_lost')}: ${r.boardedBy ?? имя}`, 'error');
    }
  });



  socket.off();
  // `socket.off()` без аргументов снимает все подписки, включая трекер
  // состояния соединения из net.ts. Возвращаем его на место, иначе индикатор
  // соединения перестаёт обновляться после первого же входа в мир.
  attachConnectionStateTracking();

  // Экран смерти подписывается ЗДЕСЬ, а не в boot(): строка выше снимает
  // все подписки сокета, так что модуль обязан пересоздать их при каждом
  // входе в мир. Сам оверлей при этом создаётся один раз.
  initDeathScreen();

  socket.on('connect', () => {
    if (session.character) {
      socket.emit('auth', { token: session.token, characterId: session.character.id });
    }
  });

  socket.on('auth:success', ({ character }: { character: Character }) => {
    // Снять строку «Подключение к серверу…» и подтвердить вход в мир
    const log = document.getElementById('chat-log');
    log?.querySelector('[data-conn-status]')?.remove();
    chatMessage(null, t('world.connected'), true);
    if (me && world) {
      me.target = { ...character.position };
      me.pos = { ...character.position };
    }
  });

  socket.on('auth:error', ({ message }: { message: string }) => {
    toast(`${t('common.error')}: ${message}`, 'error');
    showLostScreen(message);
  });

  socket.on('player:joined', ({ characterId, name, charClass, position }: { characterId: string; name: string; charClass?: string; position: Vec3 }) => {
    if (!world || characterId === me?.id) return;
    world.players.set(characterId, {
      id: characterId, name, charClass: charClass ?? 'qizilbash',
      pos: { ...position }, target: { ...position }, moving: false,
      seed: characterId.length, flipped: false,
    });
    chatMessage(null, `${name} — ${t('world.online')}`, true);
  });

  socket.on('player:moved', ({ characterId, position }: { characterId: string; position: Vec3 }) => {
    const p = world?.players.get(characterId);
    if (p) p.target = { ...position };
  });

  socket.on('player:left', ({ characterId }: { characterId: string }) => {
    const p = world?.players.get(characterId);
    if (p && world) {
      chatMessage(null, `${p.name} — ${t('badges.statuses.offline')}`, true);
      world.players.delete(characterId);
    }
  });

  // ── Монстры ──
  socket.on('monster:spawned', (payload: { instanceId: string; monsterId: string; nameRu: string; position: Vec3; hp: number; maxHp?: number; type: string; aquatic?: boolean; aquaticSize?: number }) => {
    if (!world) return;
    world.monsters.set(payload.instanceId, {
      instanceId: payload.instanceId,
      monsterId: payload.monsterId,
      nameRu: payload.nameRu,
      type: payload.type,
      // Подводное: рисуется спиной над водой, иначе его не видно
      aquatic: payload.aquatic === true,
      aquaticSize: payload.aquaticSize ?? 0.25,
      pos: { ...payload.position },
      target: { ...payload.position },
      // Константы скорости здесь больше нет: она была вбита как 3.5 для всех
      // монстров, хотя серверные скорости доходят до 8. Из-за этого быстрый
      // монстр отставал от своей настоящей позиции, а остановившийся ещё
      // долго доезжал к ней. Положение сглаживается по времени.
      hp: payload.hp,
      maxHp: payload.maxHp ?? payload.hp,
      deadAt: 0,
      seed: payload.instanceId.length % 2,
    });
  });

  socket.on('monster:ai_action', ({ instanceId, action }: { instanceId: string; action: { type: string; destination?: Vec3; targetId?: string; skillId?: string } }) => {
    const m = world?.monsters.get(instanceId);
    if (!m) return;
    if (action.destination) {
      // Сухопутный монстр не идёт туда, где пришлось бы плыть: раньше
      // разбойник уходил в озеро и там замирал. Уже в воде — даём выйти.
      const dest = action.destination;
      if (!swimNeeded(dest.x, dest.z) || swimNeeded(m.pos.x, m.pos.z)) {
        m.target = { ...dest };
        // Скорость не выставляется: она нужна была только чтобы догонять
        // позицию с ограничением, а это и давало отставание. Куда идти — в
        // m.target, сглаживание по времени живёт в entities.ts.
      } else {
        m.target = { x: m.pos.x, y: m.pos.y, z: m.pos.z };
      }
    }
    if ((action.type === 'attack' || action.type === 'skill') && action.targetId && world) {
      const victim = world.players.get(action.targetId);
      if (victim) {
        world.addEffect('hit', m.pos.x, m.pos.z, victim.pos.x, victim.pos.z, '#e07a4a');
      }
    }
  });

  socket.on('monster:killed', ({ instanceId, killerId, expReward, gold, loot, leveledUp, newLevel }: {
    instanceId: string; killerId: string; expReward: number;
    gold?: number; loot?: { itemId: string; nameRu: string; qty: number }[];
    leveledUp?: boolean; newLevel?: number;
  }) => {
    const w = world;
    const m = w?.monsters.get(instanceId);
    if (!w || !m) return;
    m.deadAt = performance.now();
    w.addFloater(m.pos.x, m.pos.z - 1.2, '☠', '#F4D26C');
    setTimeout(() => world?.monsters.delete(instanceId), 950);
    audio.kill();
    if (killerId === me?.id) {
      // Шаг туториала «убей монстра» засчитывается здесь
      onTutorialAction('kill_monster', m.monsterId);
    }
    if (killerId === me?.id) {
      session.kills[m.monsterId] = (session.kills[m.monsterId] ?? 0) + 1;
      session.experience += expReward;
      w.addFloater(m.pos.x, m.pos.z - 0.8, `+${expReward} ${t('world.exp')}`, '#F4D26C');
      if (gold) {
        if (session.character) session.character.gold += gold;
        w.addFloater(m.pos.x, m.pos.z - 0.3, `+${gold} ◉`, '#F4D26C');
      }
      if (loot?.length) {
        const line = `${t('world.loot')}: ${loot.map(l => `${имяПредмета(l.itemId, l.nameRu)} ×${l.qty}`).join(', ')}`;
        chatMessage(null, line, true);
        toast(line, 'success');
      }
      if (leveledUp && newLevel) {
        session.level = newLevel;
        audio.levelUp();
        // Победный клич: поднят уровень — игрок должен увидеть реакцию тела,
        // а не только тост и звук.
        world3d?.playVictory();
        toast(`${t('world.levelup')} ${newLevel}!`, 'success');
        void loadRegions();
        void loadQuests();
      }
      void loadQuests();
      void loadInventory();
      refreshBars();
    }
  });

  // Квест завершён сервером: награды уже начислены в БД
  socket.on('quest:completed', ({ quests }: {
    quests: {
      questId: string; titleRu: string; experience: number; gold: number;
      items: { itemId: string; nameRu: string; quantity: number }[]; leveledUp?: boolean; newLevel?: number;
    }[];
  }) => {
    for (const q of quests) {
      const items = q.items?.length
        ? ` · ${q.items.map((i) => `${имяПредмета(i.itemId, i.nameRu)} ×${i.quantity}`).join(', ')}`
        : '';
      toast(`${t('world.quest_completed')}: ${q.titleRu} (+${q.experience} ${t('world.exp')}, +${q.gold} ◉${items})`, 'success');
      if (q.leveledUp && q.newLevel) {
        session.level = q.newLevel;
        audio.levelUp();
        world3d?.playVictory();
        toast(`${t('world.levelup')} ${q.newLevel}!`, 'success');
      }
    }
    // Квест закрыт — клич, как при повышении уровня. Один на пакет: даже если
    // сервер прислал несколько закрытых квестов, тело кричит один раз.
    world3d?.playVictory();
    // Сюжетная сцена на ключевом квесте. Запрашиваем у сервера по одному
    // на каждый завершённый квест: так покрыты все пути завершения, а
    // сервер отдаёт сцену только один раз.
    for (const q of quests) {
      void requestCutsceneForQuest(q.questId);
    }
    void loadQuests();
    void loadInventory();
    void refreshNavTarget();
    refreshBars();
  });

  // PvP-арена: сервер нашёл соперника и поднял бой
  socket.on('pvp:match_found', (data: {
    matchId: number; endsAt: number;
    you: { id: string; name: string; hp: number; maxHp: number };
    opponent: { id: string; name: string; charClass: string; level: number } | null;
  }) => {
    void onPvpMatchFound(data);
  });

  // Бой закончился: нокаут или вышло время
  socket.on('pvp:ended', (data: {
    matchId: number; winnerId: string | null; youWon: boolean; reason?: string;
  }) => {
    void onPvpArenaEnd(data);
  });

  // Задача дня закрыта: сервер уже начислил золото, опыт и предмет.
  // Без этого сообщения игрок узнал бы о награде только по цифре в кошельке.
  socket.on(SERVER_EVENTS.DAILY_TASK_COMPLETED, ({ gold, experience, item }: {
    taskId: string; gold?: number; experience?: number; item?: string;
  }) => {
    const parts: string[] = [];
    if (gold) parts.push(`+${gold} ${t('world.gold')}`);
    if (experience) parts.push(`+${experience} ${t('world.exp')}`);
    if (item) {
      // Сервер присылает идентификатор вида mat_dragon_scale. Раньше он
      // уходил в тост как есть — игрок читал «+mat_dragon_scale» вместо
      // названия. Отдельный разбор ключа заменён на общий: иначе у тостов
      // и сумки было по своему правилу, и они расходились на переименованиях.
      parts.push(имяПредмета(item, item));
    }
    audio.levelUp();
    const reward = parts.length ? `: ${parts.join(' · ')}` : '';
    toast(`${t('site.tasks_done_toast')}${reward}`, 'success');
    // Цифра на кнопке в ряду отстаёт ровно на одну задачу — обновляем
    void refreshDailyTasksBadge();
  });

  // ── Подземелье, репутация, мировые события ──
  //
  // Три события сервер отдавал, а клиент слушал только два. Мёртвая
  // доставка: игрок проходил подземелье, получал опыт и золото на руки и
  // не знал об этом — награда появлялась сама, без объяснения. Так же
  // молча менялся статус кармы (с нейтрального на красный, например) и
  // приходил вылет мирового босса. Все три события объявлены в
  // SERVER_EVENTS, все три шлются из GameSocketHandler — не хватало
  // было только приёмника.

  // Подземелье пройдено. Сервер уже начислил опыт, золото и предметы;
  // nameRu приходит вместе с наградой, придумывать название не нужно.
  socket.on(SERVER_EVENTS.DUNGEON_COMPLETED, (d: {
    dungeonId?: string; dungeonNameRu?: string; experience?: number; gold?: number; items?: string[];
  }) => {
    // dungeonId приходит в том же событии — без него перевод названия
    // подземелья искать не по чему, и остаётся русский текст из nameRu.
    const name = d?.dungeonId ? tOr(`dungeons.${d.dungeonId}`, d.dungeonNameRu ?? '') : (d?.dungeonNameRu ?? '');
    const parts: string[] = [];
    if (d?.experience) parts.push(`+${d.experience} ${t('world.exp')}`);
    if (d?.gold) parts.push(`+${d.gold} ${t('world.gold')}`);
    // Идентификаторы предметов показываем названиями, как в задаче дня.
    for (const id of d?.items ?? []) {
      parts.push(имяПредмета(id, id));
    }
    const reward = parts.length ? `: ${parts.join(' · ')}` : '';
    // Без названия подземелья заголовок с плейсхолдером бессмысленен,
    // поэтому на такой случай отдельная фраза без имени.
    const title = name
      ? t('dungeon.completed').replace('{name}', name)
      : t('dungeon.completed_generic');
    audio.levelUp();
    // Подземелье пройдено — клич победы поверх звука и тоста.
    world3d?.playVictory();
    toast(`${title}${reward}`, 'success');
  });

  // Карма сменила статус. Сервер шлёт это только при смене статуса, а не
  // при каждом изменении числа, — то есть событие означает «теперь тебя
  // считают иначе», и молчать об этом нельзя.
  socket.on(SERVER_EVENTS.KARMA_CHANGED, (k: { newStatus?: string; newKarma?: number }) => {
    if (!k?.newStatus) return;
    const key = `karma.status.${k.newStatus}`;
    const label = t(key);
    // Неизвестный статус показываем как есть: молчаливый пропуск хуже
    // некрасивого слова, игрок должен увидеть, что сервер прислал.
    toast(t('karma.status_changed').replace('{status}', label === key ? k.newStatus : label),
      k.newKarma != null && k.newKarma < 0 ? 'error' : 'info');
  });

  // ── Партия, аукцион, баунти, действия администратора ──
  //
  // Все эти события сервер отдавал, а клиент не слушал. Партия при этом
  // менялась по-настоящему: человек вступал, кто-то выходил, партия
  // расформировалась - и панель продолжала показывать прежний состав
  // до следующего открытия.

  // Состав партии. members приходит с сервера: id и роль каждого.
  const составПартии = (members: { characterId: string; role: string }[]) => {
    const свои = members.filter((m) => m.characterId === session.character?.id).length;
    toast(t('party.members_changed').replace('{n}', String(members.length)).replace('{me}', String(свои)), 'info');
    void loadParty();
  };

  socket.on(SOCKET_EVENTS.PARTY_UPDATED, (d: { members?: { characterId: string; role: string }[] }) => {
    составПартии(Array.isArray(d?.members) ? d.members : []);
  });
  socket.on(SOCKET_EVENTS.PARTY_MEMBER_JOINED, (d: { characterId?: string; members?: { characterId: string; role: string }[] }) => {
    составПартии(Array.isArray(d?.members) ? d.members : []);
    if (d?.characterId && d.characterId === session.character?.id) toast(t('party.you_joined'), 'success');
  });
  socket.on(SOCKET_EVENTS.PARTY_MEMBER_LEFT, (d: { characterId?: string; members?: { characterId: string; role: string }[] }) => {
    // Вышедший должен забыть партию: сервер удалил её, а в localStorage
    // остался её id, и панель продолжала бы опрашивать несуществующую.
    if (d?.characterId && d.characterId === session.character?.id) {
      localStorage.removeItem('eos_party');
      toast(t('party.you_left'), 'info');
      return;
    }
    составПартии(Array.isArray(d?.members) ? d.members : []);
  });
  socket.on(SOCKET_EVENTS.PARTY_DISBANDED, () => {
    localStorage.removeItem('eos_party');
    toast(t('party.disbanded'), 'info');
  });

  // Новый лот на аукционе. Сервер шлёт price - показываем его, а
  // предмет не называем: идентификатор игроку ничего не скажет.
  socket.on(SOCKET_EVENTS.AUCTION_NEW_LISTING, (d: { itemId?: string; price?: number }) => {
    const части: string[] = [];
    if (d?.price != null) части.push(`${d.price} ${t('world.gold')}`);
    if (d?.itemId) {
      части.unshift(имяПредмета(d.itemId, d.itemId));
    }
    // Русский текст внутри литералов в вызове toast() проверка
    // gameI18n считает хардкодом: игрок с латинским интерфейсом увидел бы
    // «Новый лот на аукционе» вместо перевода. Поэтому разделитель и
    // двоеточие вынесены в словари, а здесь только ключи.
    toast(`${t('auction_notice.new_listing')}${части.length ? t('common.list_sep') + части.join(t('common.list_sep')) : ''}`, 'info');
  });

  // Баунти на игрока. amount приходит с сервера, placerId - кто повесил.
  socket.on(SOCKET_EVENTS.BOUNTY_PLACED, (d: { amount?: number; placerId?: string }) => {
    const сумма = d?.amount != null ? t('common.list_sep') + `${d.amount} ${t('world.gold')}` : '';
    toast(`${t('bounty.placed')}${сумма}`, 'error');
  });

  // Получение награды. Это обратная сторона той же механики: раньше можно
  // было поставить награду (если вызвать мёртвый код) и нельзя было получить
  // — claimer_id и claimed_at в таблице не заполнял никто, и золото за голову
  // не доставалось никому.
  socket.on(SOCKET_EVENTS.BOUNTY_CLAIMED, (d: { targetId?: string; amount?: number }) => {
    const сумма = d?.amount != null ? `${d.amount} ${t('world.gold')}` : '';
    toast(`${t('bounty.claimed')}${сумма ? t('common.list_sep') + сумма : ''}`, 'success');
  });

  // Молчание персонажа. Причина приходит с сервера, показываем её.
  socket.on(SOCKET_EVENTS.ADMIN_MUTE, (d: { muteUntil?: string; reason?: string }) => {
    toast(`${t('admin.muted')}${d?.reason ? t('common.list_sep') + d.reason : ''}`, 'error');
  });

  // Телепорт администратором. Это единственное из трёх, где клиент
  // обязан не просто показать текст, а переставить игрока: иначе он
  // стоит в старом месте и не понимает, что произошло.
  socket.on(SOCKET_EVENTS.ADMIN_TELEPORT, (d: { position?: { x: number; z: number }; region?: string }) => {
    toast(t('admin.teleported'), 'info');
    // Переставляем сущность игрока, а не только показываем текст: иначе
    // он остался бы в старом месте и не понял бы, что произошло.
    // Ориентир — обработчик move:rejected выше: там позиция приходит
    // сверху и целиком переносится в сущность.
    if (d?.position && me) {
      me.pos = { x: Number(d.position.x), y: 0, z: Number(d.position.z) };
      me.target = { ...me.pos };
    }
  });

  // Выдача предмета: предмет уже в базе, но инвентарь в клиенте старый.
  socket.on(SOCKET_EVENTS.ADMIN_GIVE_ITEM, () => {
    toast(t('admin.item_given'), 'success');
    void loadInventory();
  });

  // Смена скакуна. Скорость пересчитывается в тике из session.mount,
  // поэтому достаточно перечитать активного скакуна: иначе игрок
  // пересел и продолжает ехать на прежней скорости до перезахода.
  socket.on(SOCKET_EVENTS.PLAYER_MOUNT, () => {
    void loadActiveMount();
  });

  // Мировые события: выход босса и его гибель. Состав полей — из
  // WorldEventSystem.announce: started несёт nameRu, defeated — нет,
  // поэтому у defeated своя фраза без имени.
  socket.on(SERVER_EVENTS.WORLD_EVENT, (e: { status?: string; kind?: string; nameRu?: string }) => {
    // Динамические события (§411): нападение, восстание, нашествие
    if (e?.kind === 'dynamic') {
      if (!e.nameRu) return;
      if (e.status === 'started') {
        toast(t('world_event.event_started').replace('{name}', e.nameRu), 'error');
      } else if (e.status === 'completed') {
        toast(t('world_event.event_completed').replace('{name}', e.nameRu), 'success');
      } else if (e.status === 'expired') {
        toast(t('world_event.event_failed').replace('{name}', e.nameRu), 'info');
      }
      return;
    }
    if (e?.status === 'started') {
      if (!e.nameRu) return;
      toast(t('world_event.boss_started').replace('{name}', e.nameRu), 'error');
    } else if (e?.status === 'defeated') {
      toast(t('world_event.boss_defeated'), 'success');
    }
  });

  // ── Бой ──
  // Ответ на включение активного навыка. Приходит тем же combat:result,
  // что и удар, поэтому обрабатывается здесь же, до проверки цели: у
  // включения навыка нет ни атакующего, ни цели.
  socket.on('combat:result', (raw: unknown) => {
    const act = raw as { skillActivated?: boolean; skillId?: string };
    if (act?.skillActivated) {
      toast(t('skills.skill_activate') + ': ' + (act.skillId ?? ''), 'success');
      void loadSkills();
    }
  });

  socket.on('combat:result', (r: { attackerId: string; targetId: string; damage: number; isCritical: boolean; isBlocked: boolean; isDodged: boolean; isParried?: boolean; reflected?: number; targetHp?: number; targetMaxHp?: number; isPrecise?: boolean; armorBroken?: boolean; poiseDamage?: number; poisePercent?: number; staggered?: boolean; staggerUntil?: number; isFinisher?: boolean; comboCount?: number }) => {
    if (!world) return;
    const attacker = world.players.get(r.attackerId);
    const target = world.monsters.get(r.targetId) ?? world.players.get(r.targetId);
    if (!attacker || !target) return;
    if (r.attackerId === me?.id) {
      if (r.isParried) {
        // Цель парировала: наш удар вернулся. Показываем это честно, а то
        // выглядит так, будто удар просто исчез.
        world.addFloater(attacker.pos.x, attacker.pos.z - 1, t('world.parried_by_target'), '#8fe3c8', true);
        if (r.reflected) {
          world.addFloater(attacker.pos.x + 1, attacker.pos.z - 1, `-${r.reflected}`, '#8fe3c8', true);
        }
      } else if (r.isDodged) {
        world.addFloater(target.pos.x, target.pos.z - 1, t('world.dodge'), '#cfe3f0');
      } else {
        // Точный удар (§355) — своя пометка и свой цвет: награда за положение
        // должна читаться отличной и от крита (золотого), и от обычного удара.
        world.addEffect('slash', attacker.pos.x, attacker.pos.z, target.pos.x, target.pos.z, r.isPrecise ? '#9ec8e8' : r.isCritical ? '#F4D26C' : '#e8e2d2');
        world.addFloater(
          target.pos.x, target.pos.z - 1,
          `-${r.damage}${r.isPrecise ? ' ✧' : r.isCritical ? '!' : r.isBlocked ? ' ⛨' : ''}`,
          r.isPrecise ? '#9ec8e8' : r.isCritical ? '#F4D26C' : '#ffffff', r.isCritical,
        );
        // Finisher blow floater
        if (r.isFinisher) {
          world.addFloater(
            target.pos.x, target.pos.z - 1,
            `FINISHER x${r.comboCount ?? 1}`,
            '#F4D26C',
            true,
          );
          world.addEffect('slash', attacker.pos.x, attacker.pos.z, target.pos.x, target.pos.z, '#F4D26C');
        }

        // Poise damage floater
        if (r.poiseDamage && r.poiseDamage > 0) {
          world.addFloater(
            target.pos.x, target.pos.z - 1.4,
            `-${Math.floor(r.poiseDamage)} PO`,
            r.staggered ? '#ff4444' : '#e8e2d2',
            r.staggered,
          );
        }
        const m = world.monsters.get(r.targetId);
        if (m && r.targetHp != null) m.hp = r.targetHp;

        // Ломающаяся броня (§374): ступень износа называется один раз, в
        // момент перехода — сервер шлёт armorBroken только на границе.
        if (r.armorBroken) {
          world.addFloater(target.pos.x, target.pos.z - 2, t('world.armor_broken'), '#c9a86a', true);
        }

        // Poise floater for target (when we are the target or just observing)
        if (r.poiseDamage && r.poiseDamage > 0 && r.targetId !== me?.id) {
          world.addFloater(
            target.pos.x, target.pos.z - 1.4,
            `-${Math.floor(r.poiseDamage)} PO`,
            r.staggered ? '#ff4444' : '#e8e2d2',
            r.staggered,
          );
        }

        if (r.targetId === world.targetId && r.targetHp != null) {
          // Имя монстра переводится по ключу monsters.<id>: сорок монстров не были
        // переведены ни на одном языке, и рамка прицела показывала
        // «Великий Симург» игроку на en или az. monsterId присылает сокет
        // вместе с nameRu.
        showTarget(m ? tOr(`monsters.${m.monsterId}`, m.nameRu) : '', r.targetHp, r.targetMaxHp ?? m?.maxHp ?? 1);
        }
      }
    }
  });

  // Урон караула (§409): сервер шлёт сумму отдельным пакетом, а клиент его
  // не слушал. Показываем рядом с целью.
  socket.on('combat:soldiers', (r: { targetId: string; total: number }) => {
    if (!world) return;
    const target = world.monsters.get(r.targetId) ?? world.players.get(r.targetId);
    if (!target || r.total <= 0) return;
    world.addFloater(target.pos.x + 0.8, target.pos.z - 1, `-${r.total} ⚔`, '#d7c08a');
  });

  // Добыча с каравана после засады (§409): пакет был, подписки не было.
  socket.on('ambush:won', ({ items }: { items: { itemId: string; qty: number; nameRu: string }[] }) => {
    if (!items?.length) return;
    const line = `${t('world.ambush_loot')}: ${items.map((i) => `${имяПредмета(i.itemId, i.nameRu)} ×${i.qty}`).join(', ')}`;
    chatMessage(null, line, true);
    toast(line, 'success');
    void loadInventory();
  });

  // Урон со временем и то, что сейчас висит на игроке.
  //
  // Отдельный пакет от combat:hit: там удар, здесь то, что длится
  // секунды. Приходит раз в две секунды с полным списком, а не
  // накопительными событиями - иначе пропущенный пакет оставлял бы
  // на экране иконку яда, которого уже нет.
  socket.on('combat:debuff_tick', (r: {
    damage: number; hp: number; maxHp: number;
    debuffs: { id: string; kind: string; secondsLeft: number; magnitude: number }[];
  }) => {
    setActiveDebuffs(r.debuffs ?? []);
    if (r.hp > 0 || r.maxHp > 0) {
      session.hp = r.hp;
      session.maxHp = r.maxHp;
      refreshBars();
      onPvpMyHpChanged(r.hp);
    }
    if (r.damage > 0 && world && me) {
      // Число от тика помечаем: игрок должен отличить яд от удара, иначе
      // он решит, что монстр бьёт чаще, чем настроено в данных.
      world.addFloater(me.pos.x, me.pos.z - 1, `-${r.damage}`, '#c98fd0', true);
    }
  });

  socket.on('combat:hit', (r: { damage: number; isDodged: boolean; isBlocked: boolean; isParried?: boolean; reflected?: number; hp: number; maxHp: number; debuff?: { id: string; kind: string; durationMs: number } | null;
    /** Удар стража, а не монстра */
    guardStrike?: boolean;
    /** Точный удар (§356): монстр ударил в спину — стоит повернуться лицом */
    isPrecise?: boolean;
    /** Имя стража для подписи, чтобы игрок знал, кто ударил */
    guardName?: string;
    /** Изменение кармы за удар. Минус - город загоняет тёмного глубже */
    karmaDelta?: number }) => {
    session.hp = r.hp;
    session.maxHp = r.maxHp;
    if (world && me) {
      if (r.isParried) {
        // Парирование: урона нет, а по атакующему прилетело отражение.
        // Показываем и то, и другое, иначе выглядит так, будто удар просто
        // потерялся.
        world.addFloater(me.pos.x, me.pos.z - 1, t('world.parry_success'), '#8fe3c8', true);
        if (r.reflected) {
          world.addFloater(me.pos.x + 1, me.pos.z - 1, `+${r.reflected}`, '#8fe3c8', true);
        }
        audio.parry();
      } else if (r.isDodged) {
        world.addFloater(me.pos.x, me.pos.z - 1, t('world.dodge'), '#cfe3f0');
      } else {
        // Точный удар по мне (§356): та же пометка ✧, что у моих ударов в
        // спину, — игрок понимает, почему удар был больнее, и видит выход:
        // повернуться лицом.
        world.addFloater(me.pos.x, me.pos.z - 1, `-${r.damage}${r.isPrecise ? ' ✧' : ''}`, r.isPrecise ? '#9ec8e8' : '#ff8d7e', true);
        audio.hit();
        // Отклик на удар (§400): тряска камеры, флинч тела, красная вспышка
        // по краям. Ровно тот же момент, что и число урона, — иначе эффект
        // приезжает позже и в серии ударов читается как запоздалый.
        if (r.damage > 0) world3d?.hitFeedback(r.damage);
        // Удар стража: кроме урона уезжает карма, и без этой строки игрок
        // видел бы минус 60 и не понимал бы, за что. Имя стража и потеря
        // кармы показываются в тот же миг, что и урон, а не отдельным
        // сообщением: тот же приём, что с иконкой эффекта. Отдельный пакет
        // пришёл бы на секунду позже и потерялся бы в серии ударов.
        if (r.guardStrike) {
          const карма = Math.abs(Number(r.karmaDelta ?? 0));
          if (карма > 0) {
            world.addFloater(
              me.pos.x,
              me.pos.z - 2,
              t('stealth.strike_karma').replace('{karma}', String(карма)),
              '#b58ad6'
            );
          }
          if (r.guardName) {
            toast(t('stealth.strike').replace('{name}', r.guardName), 'error');
          }
        }
        // Эффект приезжает вместе с ударом, а не отдельным пакетом:
        // иконка должна появиться в тот же миг, что и число урона.
        // Отдельное сообщение пришло бы на секунду позже и затерялось бы
        // в серии ударов.
        if (r.debuff) {
          // Добавление одного эффекта, а не замена всего списка: полный
          // список приходит отдельным пакетом раз в две секунды, а
          // иконка должна появиться в тот же миг, что и число урона.
          addDebuff({
            id: r.debuff.id,
            kind: r.debuff.kind,
            secondsLeft: Math.max(1, Math.round(r.debuff.durationMs / 1000)),
            magnitude: 0,
          });
        }
      }
    }
    if (!r.isParried) refreshBars();
    // Полоса здоровья на экране арены
    onPvpMyHpChanged(r.hp);
  });

  // Смена боевой стойки. Сервер подтверждает фактически применённую стойку,
  // а не запрошенную: если конная стрельба отклонена без скакуна, придёт
  // прежняя, и мышкой покажется верное значение.
  socket.on('combat:stance', (d: { stance: string }) => {
    if (d.stance && isStance(d.stance)) setStance(d.stance);
  });

  /**
   * Запрос смены стойки.
   *
   * Сначала проверяем скакуна сами: конная стрельба без коня отклоняется
   * сервером, но ждать ответа ради заведомо известного отказа - значит
   * переключать стойку «вслепую» и показывать неверное состояние.
   */
  // Функции смены стойки живут на уровне модуля: их зовёт и сокет, и
  // горячая клавиша, а wireSocket и wireInput - разные функции.

  // ТУТ БЫЛА ДЫРА В ОТЗЫВЕ. Сервер после успешного блока или уклонения
  // подтверждает это событием combat:defense, но клиент его не слушал
  // вовсе. Итог: игрок нажимал блок или уклонение, сервер их принимал и
  // применял множитель, а на экране не появлялось НИЧЕГО. Непонятно, сработало
  // или нет — при том что механика работала, просто молча. Соседние ветки
  // боя такого не страдали: combat:result и combat:hit слушаются.
  socket.on('combat:defense', (d: { actionType: string; characterId: string }) => {
    // Подтверждение приходит тому, кто защищался. Чужое игнорируем: зачем
    // показывать «Блок» над чужим персонажем — у него своя картинка.
    if (!me || d.characterId !== me.id) return;
    if (!world) return;
    if (d.actionType === 'dodge') {
      world.addFloater(me.pos.x, me.pos.z - 1, t('world.dodge'), '#cfe3f0');
    } else {
      world.addFloater(me.pos.x, me.pos.z - 1, t('world.block'), '#9fd4ff');
    }
  });

  // Периодический синк ресурсов с сервера (регенерация, золото, уровень)
  socket.on('player:resources', (r: {
    hp: number; maxHp: number; mana: number; maxMana: number;
    stamina: number; maxStamina: number; level: number; experience: number; gold: number;
  }) => {
    session.hp = r.hp; session.maxHp = r.maxHp;
    session.mana = r.mana; session.maxMana = r.maxMana;
    session.stamina = r.stamina; session.maxStamina = r.maxStamina;
    session.level = r.level; session.experience = r.experience;
    if (session.character) session.character.gold = r.gold;
    refreshBars();
  });

  socket.on('combat:heal', (r: { targetId: string; heal: number; hp: number; maxHp: number }) => {
    if (!world || !me) return;
    const target = world.players.get(r.targetId);
    if (target) world.addEffect('heal', target.pos.x, target.pos.z, target.pos.x, target.pos.z, '#6ecf7a');
    if (r.targetId === me.id) {
      session.hp = r.hp;
      session.maxHp = r.maxHp;
      world.addFloater(me.pos.x, me.pos.z - 1, `+${r.heal}`, '#6ecf7a');
      refreshBars();
    }
  });

  socket.on('combat:error', (данные: { code?: string; message?: string }) => {
    // Сервер шлёт КОД причины, а не текст, и делает это в 21 месте из 23.
    // Раньше клиент читал поле message, которого там нет: получался undefined,
    // и на экране появлялась пустая плашка на 4.2 секунды. Молчали одиннадцать
    // отказов из двенадцати — «вне досягаемости», «слишком быстро», «не хватает
    // выносливости», «оглушён»: игрок видел, что удар не прошёл, и не знал
    // почему. Читаем код, а message берём как запасной путь для одного старого
    // отказа, где сервер отправляет именно текст.
    const код = данные?.code ?? '';
    const текст = данные?.message ?? '';
    if (!код && !текст) {
      // Ни код, ни текста: показывать нечего. Молчание лучше пустой плашки.
      return;
    }
    // Шум боя: добивание мёртвой цели — обычная ситуация, не ошибка игрока.
    if (код === 'target_not_found' || текст === 'Target not found') return;
    if (isCombatErrorCode(код)) {
      toast(t(COMBAT_ERROR_KEYS[код]), 'error');
      return;
    }
    toast(код || текст, 'error');
  });

  // Приглашение в заход. Принимая, игрок входит в заход лидера: отдельного
  // подтверждения сервер не спрашивает, потому что кнопка и есть согласие.
  socket.on('notification', async (n: { characterId: string; type?: string; inviteId?: string }) => {
    if (n.type !== 'dungeon_invite' || !n.inviteId) return;
    if (!me || n.characterId !== me.id) return;
    toast(`${t('panels.dungeon_invited')}: ${t('panels.join_run')}`, 'info');
    await api
      .dungeonInviteAnswer(me.id, n.inviteId, true)
      .then((r) => {
        if (r.joined) toast(t('panels.joined_run'), 'success');
      })
      .catch(() => {
        toast(t('panels.invite_expired'), 'error');
      });
  });

  socket.on('combat:visual', (v: { attackerId: string; targetId: string }) => {
    if (!world || v.attackerId === me?.id) return; // свой урон уже отрисован по combat:result
    const a = world.players.get(v.attackerId);
    const b = world.monsters.get(v.targetId) ?? world.players.get(v.targetId);
    if (a && b) world.addEffect('slash', a.pos.x, a.pos.z, b.pos.x, b.pos.z, '#b9c8d6');
  });

  // ── Смерть и возрождение ──
  // Оверлей с выбором возрождения открывает deathScreen (он же слушает
  // player:died и player:respawned). Здесь только звук и поплавок в мире:
  // два оверлея смерти на экране — это каша из двух наложенных экранов.
  socket.on(SOCKET_EVENTS.PLAYER_DIED, () => {
    audio.playerDeath();
    if (me) world?.addFloater(me.pos.x, me.pos.z - 1, t('world.died'), '#ff8d7e');
  });

  socket.on(SOCKET_EVENTS.PLAYER_RESPAWNED, (d: {
    hp: number; maxHp: number; position: Vec3; gold?: number; type?: string;
  }) => {
    session.hp = d.hp;
    session.maxHp = d.maxHp;
    if (d.gold !== undefined && session.character) session.character.gold = d.gold;
    if (me) {
      me.pos = { ...d.position };
      me.target = { ...d.position };
    }
    // «Возрождение на стартовой точке» — только для города; после
    // респавна на месте смерти надпись была бы враньём
    toast(d.type === 'spot' ? t('panels.death_respawned_spot') : t('world.respawned'), 'success');
    refreshBars();
    // Автобой после смерти обязан начать заново: он был запущен до входа в
    // мир, а мир пересоздаётся при входе. Без этого игрок включил бы авто,
    // умер, вернулся - и автобой молчал бы, пока он не догадается
    // переключить его в настройках.
    if (автобой.включён) стартАвтобоя();
  });

  // ── Чат ── сервер поддерживает world/region/guild/party (см. GameSocketHandler.handleChatMessage)
  const chatEvents = ['chat:world', 'chat:region', 'chat:guild', 'chat:party'] as const;
  const channelPrefix: Record<string, string> = { 'chat:guild': 'chat.guild_tag', 'chat:party': 'chat.party_tag' };
  for (const ev of chatEvents) {
    socket.on(ev, ({ characterId, name, role, message }: { characterId: string; name?: string | null; role?: 'owner' | 'admin' | 'moderator' | null; message: string }) => {
      const p = world?.players.get(characterId);
      const displayName = name ?? p?.name ?? '???';
      const prefix = channelPrefix[ev] ? t(channelPrefix[ev]) : '';
      chatMessage(displayName, prefix + message, false, role ?? null, characterId);
    });
  }
  // Ошибки чата: сервер отдаёт код, а не готовый текст
  socket.on('chat:error', (e: { message?: string; code?: string; waitMs?: number; until?: string }) => {
    // Отказ по задержке. Показываем, сколько ждать, иначе игрок решит, что
    // его сообщения не доходят, и перестанет писать вовсе
    if (e.code === 'CHAT_COOLDOWN') {
      const sec = Math.max(1, Math.ceil((e.waitMs ?? 1000) / 1000));
      chatMessage(null, t('chat.cooldown').replace('{sec}', String(sec)), true);
      return;
    }
    // Мьют. Показываем, до когда: игрок должен понимать, что это не навсегда
    if (e.code === 'CHAT_MUTED') {
      const until = e.until ? new Date(e.until) : null;
      const mins = until && Number.isFinite(until.getTime())
        ? Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000))
        : 0;
      chatMessage(null, mins > 0
        ? t('chat.muted').replace('{min}', String(mins))
        : t('chat.muted_no_time'), true);
      return;
    }
    // Сообщение изменили фильтром. Без этой строки игрок увидел бы в чате
    // своё сообщение с цензурой и не понял бы, что произошло
    if (e.code === 'CHAT_FILTERED') {
      chatMessage(null, t('chat.filtered'), true);
      return;
    }
    // Остальные ошибки приходят готовым текстом с сервера
    if (e.message) chatMessage(null, e.message, true);
  });

  /**
   * Живое уведомление.
   *
   * ЧТО БЫЛО. Обработчик читал msg.message / msg.text / msg.title, а сервер
   * присылает titleRu / bodyRu. Три поля не совпадали ни с одним, поэтому
   * тост выводился ПУСТЫМ: игрок видел всплывашку без текста и не понимал,
   * что произошло. Поля переименованы на стороне NotificationService, когда
   * шаблоны получили title_ru / body_ru под колонки таблицы, а обработчик
   * остался с прошлыми именами.
   */
  socket.on('notification', (msg: {
    type?: string; titleRu?: string; bodyRu?: string; title?: string; body?: string;
  }) => {
    const title = msg.titleRu ?? msg.title ?? '';
    const body = msg.bodyRu ?? msg.body ?? '';
    toast([title, body].filter(Boolean).join(' — '), 'info');
    session.notifications.unread++;
    renderUnreadBadge();
  });

  socket.on('zone:changed', (payload: { zone: { id: string; name: string; nameRu: string; dangerLevel: number; minLevel?: number } | null }) => {
    if (payload.zone) {
      // Подпись зоны берём из словаря (тот же ключ, что на миникарте).
      // t() при отсутствии ключа возвращает сам путь — тогда показываем
      // английское имя с сервера, но никогда не русское.
      const key = `zones.${payload.zone.id}`;
      const zoneName = t(key);
      // ОПАСНОСТЬ ЗОНЫ. Поле dangerLevel прилетало с самого начала: сервер
      // шлёт объект зоны целиком, а приёмник брал из него только имя и
      // молча выбрасывал остальное. Игрок входил в зону пятой опасности и
      // не получал об этом ни слова.
      //
      // Строка собирается из двух частей, а не из шаблона: t() здесь
      // принимает только путь ключа, подстановок не делает, и плейсхолдер
      // вида {n} остался бы на экране буквально.
      const опасность = t('zones.danger');
      const метка = опасность === 'zones.danger' ? 'Danger' : опасность;
      const имя = zoneName === key ? payload.zone.name : zoneName;
      // РЕШЕНИЕ ВЛАДЕЛЬЦА: вход в опасную зону решает игрок.
      //
      // Требование уровня показывается как СВЕДЕНИЕ, а не как запрет. Если
      // игрок уверен в себе и рассчитывает справиться с сильными монстрами -
      // это его право и его решение; преграждать ему путь нельзя. Затвора
      // по уровню зоны не будет, и это решение, а не недоработка.
      //
      // Записано здесь, а не только в решении, потому что minLevel заполнено
      // у всех 24 зон и рядом лежит ещё поле у регионов, которое
      // проверяется на /travel. Всё это выглядит как заготовка под затворы,
      // и через несколько итераций кто-то посчитает «поле есть, а не
      // работает» поломкой и закроет вход - тихо и без вопроса.
      // Проверка zoneAccessIsPlayerChoice.test.ts не даст этому случиться.
      // ТРЕБОВАНИЕ УРОВНЯ. Поле minLevel у зон было мёртвым: заполнено у
      // всех 24 зон, проверялось только на согласованность с регионом, в
      // игре не читалось нигде, и игрок не знал, с какого уровня зона
      // открыта. Ниже пояснено, почему это показ, а не запрет шага.
      const уровень = t('zones.need_level');
      const меткаУровня = уровень === 'zones.need_level' ? 'level' : уровень;
      // Число берём из данных зоны. В объекте, который прислал сервер, поля
      // minLevel нет: getZoneAt отдаёт наружу только то, что лежит в ZONES,
      // а сам объект зоны в сообщении - это он и есть, значит поле там есть.
      // Если undefined - показываем «-», а не NaN: молчаливое NaN хуже
      // отсутствия цифры.
      const need = typeof payload.zone.minLevel === 'number' ? payload.zone.minLevel : null;
      const частьУровня = need === null ? '' : ` · ${меткаУровня} ${need}+`;
      toast(`${имя} — ${метка} ${payload.zone.dangerLevel}/5${частьУровня}`, 'info');
    }
  });

  // Шаг 1 стелса: стража заметил игрока.
  //
  // Сервер считает обнаружение сам и присылает событие только при смене
  // состояния: слать на каждом пакете движения означало бы десятки
  // сообщений в секунду. Здесь это состояние показывается игроку.
  //
  // ШАГ 2 (скрытность) ещё НЕ сделан. Сейчас приседание не помогает, и
  // сообщение появляется одинаково - стоя и присев. Проверка
  // guardDetection.test.ts требует именно такого поведения: если кто-то
  // введёт здесь "а если crouch - не показывать", не заведя правила в
  // shared/, проверка это не заметит, а игрок получит обещание, которого
  // правило не держит.
  socket.on('guard:spotted', (payload: { postId: string; nameRu: string; wanted?: boolean }) => {
    // Розыск (§360): своя строка, когда стража знает в лицо, — иначе игрок
    // не поймёт, почему присед перестал прятать.
    const key = payload.wanted ? 'stealth.spotted_wanted' : 'stealth.spotted';
    const pattern = t(key);
    // t() при отсутствии ключа возвращает сам путь - тогда показываем имя
    // с сервера, но никогда не путь ключа (как в обработчике зоны выше).
    const text = pattern === key
      ? payload.nameRu + ' spotted you'
      : pattern.replace('{name}', payload.nameRu);
    toast(text, 'error');
  });

  socket.on('world:time', (payload: Record<string, unknown>) => {
    setWorldTime(payload);
    const tod = String(payload.timeOfDay ?? '');
    // 'dusk', НЕ 'evening' — см. shared/stealth.ts: тип TimeOfDay такого
    // значения не содержит, поэтому закат считался полным днём.
    night = tod === 'night' || tod === 'midnight' ? 1 : tod === 'dusk' || tod === 'dawn' ? 0.5 : 0;
    const hour = Number(payload.gameHour ?? payload.hour);
    if (Number.isFinite(hour)) world3d?.setClock(hour);
    const weather = String(payload.weather ?? '');
    if (weather) world3d?.setWeather(weather);
    // Множитель скорости суши едет в том же пакете, что и погода: в бурю и
    // песчаную бурю персонаж идёт заметно тяжелее. Число считает сервер из
    // WEATHER_EFFECTS — у клиента своей копии справочника нет.
    const скоростьПогоды = Number(payload.speedMod);
    world3d?.setSpeedMod(Number.isFinite(скоростьПогоды) ? скоростьПогоды : 1);
  });

  socket.on('move:rejected', ({ reason }: { reason?: string }) => {
    if (me && session.character) {
      me.pos = { ...session.character.position };
      me.target = { ...session.character.position };
    }
    toast(reason ?? 'move rejected', 'error');
  });

  // Ответ на попытку кражи кошелька. Причины различаются намеренно: «далеко»
  // значит «подойди ближе», «слишком шумно» значит «присядь», «заметили» значит
  // «зайди за спину». Одно сообщение на все три не научило бы ничему.
  socket.on('steal:result', (payload: {
    ok: boolean;
    reason?: 'unknown' | 'far' | 'seen' | 'too_loud';
    gold?: number;
    total?: number;
    nameRu?: string;
  }) => {
    let key: string;
    const подстановки: Record<string, string> = {};
    if (payload.ok) {
      key = 'stealth.steal_ok';
      подстановки.name = payload.nameRu ?? '';
      подстановки.gold = String(payload.gold ?? 0);
    } else if (payload.reason === 'seen') {
      key = 'stealth.steal_seen';
      подстановки.name = payload.nameRu ?? '';
    } else if (payload.reason === 'too_loud') {
      key = 'stealth.steal_loud';
      подстановки.name = payload.nameRu ?? '';
    } else {
      key = 'stealth.steal_far';
    }
    const шаблон = t(key);
    // t() при отсутствии ключа возвращает сам путь - тогда показываем
    // нейтральный текст, но никогда не путь ключа.
    if (шаблон === key) {
      toast(payload.ok ? `+${payload.gold ?? 0}` : payload.nameRu ?? '-', payload.ok ? 'success' : 'error');
      return;
    }
    let текст = шаблон;
    for (const имя of Object.keys(подстановки)) {
      текст = текст.split(`{${имя}}`).join(подстановки[имя]);
    }
    toast(текст, payload.ok ? 'success' : 'error');
  });

  // ── Тайные документы ──
  // Причины различаются и подсказывают разное действие: «далеко» — подойти,
  // «шумно» — присесть, «заметили» — отойти, «уже брал» — идти искать, что
  // теперь с этим делать. Один текст на все четыре ничему не учил бы.
  socket.on('document:result', (payload: {
    ok: boolean;
    reason?: 'unknown' | 'far' | 'seen' | 'too_loud' | 'done';
    nameRu?: string;
    itemId?: string;
  }) => {
    const map: Record<string, string> = {
      ok: 'stealth.document_ok',
      far: 'stealth.document_far',
      too_loud: 'stealth.document_loud',
      seen: 'stealth.document_seen',
      done: 'stealth.document_done',
      unknown: 'stealth.document_far',
    };
    const key = payload.ok ? map.ok : map[payload.reason ?? 'far'] ?? map.far;
    const шаблон = t(key);
    // t() при отсутствии ключа возвращает сам путь: показываем нейтральный
    // текст, но никогда не путь ключа.
    if (шаблон === key) {
      toast(payload.ok ? '?' : '-', payload.ok ? 'success' : 'error');
      return;
    }
    const текст = шаблон.split('{name}').join(payload.nameRu ?? '');
    toast(текст, payload.ok ? 'success' : 'error');
    // Предмет появился в инвентаре, а события обновления инвентаря у сервера
    // нет: клиент берёт его через api. Поэтому обновляем сами, иначе донесение
    // лежало бы в сумке и было бы видно только после перезахода.
    if (payload.ok) {
      void loadInventory();
    }
  });

  socket.on('force:disconnect', ({ reason }: { reason: string }) => {
    showLostScreen(reason);
  });

  socket.on('disconnect', (reason: string) => {
    // Автобой останавливается при разрыве. Без этого он продолжал бы
    // слать удары по обрывающемуся сокету, а при возврате в игру стартовал
    // бы ещё один цикл поверх работающего - и по миру пошло бы два
    // автобоя, то есть вдвое больше пакетов, чем нужно.
    стопАвтобоя();
    if (reason === 'io server disconnect' || reason === 'transport close') {
      showLostScreen('disconnect');
    }
  });
}

function showLostScreen(reason: string): void {
  const el = document.getElementById('overlay-lost');
  if (!el) return;
  // Оверлей уже показан — второй раз запускать таймер нельзя. Причина в том,
  // что события обрыва приходят пачками: `force:disconnect` и следом
  // `disconnect`, и на оба звонил один и тот же экран. Каждый заводил свой
  // таймер на 2.2 с, а значит leaveWorld() и gotoCharacters() выполнялись
  // дважды: повторный переход на выбор персонажа поверх уже начавшегося.
  if (!el.classList.contains('hidden')) return;
  (document.getElementById('lost-reason') as HTMLElement).textContent = reason;
  el.classList.remove('hidden');
  setTimeout(() => {
    leaveWorld();
    // Возврат к выбору персонажа
    void import('./main').then((m) => m.gotoCharacters());
  }, 2200);
}

// ── Ввод: поддержка переназначения клавиш ──────────────────────
const DEFAULT_BINDS: Record<string, string> = {
  map: 'KeyM',
  character: 'KeyF',
  guild: 'KeyG',
  quests: 'KeyJ',
  inventory: 'KeyI',
  // Рейды. Просил владелец: клавиша P.
  //
  // Панель данжей до сих пор открывалась только через меню и разговор со
  // стражником, хотя это одно из самых частых действий в игре. Пять соседних
  // действий имели клавишу, и только это - нет: попасть в него значило
  // вспомнить про стражника или идти в меню.
  dungeons: 'KeyP',
};
function getBind(action: string): string {
  try {
    const saved = JSON.parse(localStorage.getItem('eos_keybinds') ?? '{}');
    return saved[action] ?? DEFAULT_BINDS[action] ?? action;
  } catch { return DEFAULT_BINDS[action] ?? action; }
}
export function setBind(action: string, code: string): void {
  const saved = JSON.parse(localStorage.getItem('eos_keybinds') ?? '{}');
  saved[action] = code;
  localStorage.setItem('eos_keybinds', JSON.stringify(saved));
}

// Ввод подключается один раз на страницу: выход в меню и новый вход в мир
// вызывают wireInput снова, а прежние обработчики остаются. После второго
// входа кнопка панели переключала её дважды (открыть и тут же закрыть),
// навык срабатывал по два раза, а настройки слушали по два обработчика.
let inputWired = false;

function wireInput(): void {
  if (inputWired) return;
  inputWired = true;
  window.onkeydown = (e) => {
    if (chatVisible()) return;
    // Поле ввода в панели (поиск, имя, настройки): клавиши принадлежат полю,
    // а не игре. Раньше «1» в поле запускала навык, а «M» открывала карту.
    // Escape выпускает из поля и дальше идёт обычным путём — закрыть панель.
    const цельВвода = e.target as HTMLElement | null;
    const вПолеВвода = !!цельВвода && (цельВвода.tagName === 'INPUT'
      || цельВвода.tagName === 'TEXTAREA' || цельВвода.tagName === 'SELECT'
      || цельВвода.isContentEditable);
    if (вПолеВвода) {
      if (e.code === 'Escape') цельВвода.blur();
      else return;
    }
    // Кат-сцена перехватывает ввод: пока она идёт, игра не управляется,
    // иначе «дальше» нажималась бы вместе с движением персонажа
    if (isCutscenePlaying()) {
      e.preventDefault();
      if (e.code === 'Space' || e.code === 'Enter') advance();
      else if (e.code === 'Escape') document.getElementById('cutscene-skip')?.dispatchEvent(new Event('click'));
      return;
    }
    if (e.code === 'Enter') {
      e.preventDefault();
      if (document.pointerLockElement) document.exitPointerLock();
      openChat();
    } else if (e.code === 'Escape') {
      // Настройки закрывает собственный обработчик — меню не трогаем
      if (!$('overlay-settings')?.classList.contains('hidden')) return;
      // Карта мира — тоже оверлей. Раньше Esc её не трогал, и меню
      // открывалось ПОВЕРХ карты: игрок жал Esc, чтобы убрать карту,
      // а получал меню, под которым карта оставалась.
      const mapOverlay = $('overlay-map');
      if (mapOverlay && !mapOverlay.classList.contains('hidden')) {
        mapOverlay.classList.add('hidden');
        return;
      }
      // Сначала закрываем панель. Раньше Esc только переключал меню, и панель
      // оставалась на экране поверх него: открыть новую панель, накрыть её
      // другой и убрать всё это было нечем.
      if (closeAllPanels() > 0) return;
      document.getElementById('overlay-menu')?.classList.toggle('hidden');
    } else if (e.code === getBind('map')) {
      const overlay = document.getElementById('overlay-map');
      overlay?.classList.toggle('hidden');
      if (overlay && !overlay.classList.contains('hidden')) redrawWorldMap();
    } else if (e.code === getBind('character')) {
      togglePanel('panel-character');
    } else if (e.code === getBind('guild')) {
      togglePanel('panel-guild');
    } else if (e.code === getBind('quests')) {
      togglePanel('panel-quests-j');
    } else if (e.code === getBind('dungeons')) {
      togglePanel('panel-dungeons');
        } else if (e.code === getBind('inventory')) {
      togglePanel('panel-inventory');
    } else if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault();
      if (document.pointerLockElement) {
        document.exitPointerLock();
      } else {
        const canvas = document.querySelector('canvas.gl-canvas') as (HTMLCanvasElement | null);
        canvas?.requestPointerLock();
      }
    } else if (e.code === 'KeyR') {
      // Смена боевой стойки по кругу. Конная стрельба пешком пропускается:
      // иначе каждое второе нажатие упиралось бы в отказ сервера.
      cycleStance();
    } else if (/^Digit[1-8]$/.test(e.code)) {
      // Навык берётся из той же раскладки, что нарисована внизу экрана:
      // раньше клавиша читала сырой список класса мимо сокетов, и нажатие 1
      // давало не тот удар, который игрок видел в первом слоте.
      const idx = Number(e.code.slice(5)) - 1;
      const skill = getHotbarSlots()[idx];
      if (skill) useSkill(skill.id);
    }
  };

  window.addEventListener('game:skill', (e) => useSkill((e as CustomEvent<string>).detail));

  // Включение активного навыка профессии (Зикр, Тадж). Панель шлёт
  // событие окна, потому что про сокет не знает; здесь оно уходит на сервер.
  window.addEventListener('game:skill-activate', (e) => {
    const skillId = (e as CustomEvent<string>).detail;
    if (!skillId || isDead()) return;
    socket.emit('skill:activate', { skillId });
  });
  window.addEventListener('quest:accepted', () => { void refreshNavTarget(); void refreshQuestPanelJ(); });

  $('btn-continue')?.addEventListener('click', () => document.getElementById('overlay-menu')?.classList.add('hidden'));

  // Быстрые действия главного меню открывают свои панели
  const quick = (id: string, panel: string) => {
    $(id)?.addEventListener('click', () => {
      $('overlay-menu')?.classList.add('hidden');
      openPanelById(panel);
    });
  };
  quick('btn-quick-mounts', 'panel-mount-stable');
  quick('btn-quick-tower', 'panel-tower');
  quick('btn-quick-pets', 'panel-pets');
  $('btn-exit')?.addEventListener('click', () => {
    document.getElementById('overlay-menu')?.classList.add('hidden');
    // Отказ виден в консоли, игроку — нет. Раньше стояло `.catch(() => {})`
    // без причины: §153 требует рядом с молчанием объяснение, чем молчание
    // оправдано. Здесь отказ — не фон, а потеря: сервер не отозвал токен,
    // и сессия может пережить выход. Игроку показывать нечего (он уже
    // выходит), но оставить это незамеченным — значит не узнать.
    void api.logout().catch((e) => console.warn('[auth] server logout failed, local session cleared', e));
    leaveWorld();
    void import('./main').then((m) => m.logoutLocal());
  });

  // Чат: переключение вкладок
  for (const tab of document.querySelectorAll<HTMLButtonElement>('.chat-tab')) {
    tab.addEventListener('click', () => {
      for (const t of document.querySelectorAll<HTMLButtonElement>('.chat-tab')) t.classList.remove('active');
      tab.classList.add('active');
    });
  }

  // Чат: отправка — канал берётся из активной вкладки (fallback: старое #chat-channel или region)
  ($('chat-form') as HTMLFormElement).onsubmit = (e) => {
    e.preventDefault();
    const input = $('chat-text') as HTMLInputElement;
    const text = input.value.trim();
    if (text && socket.connected) {
      const activeTab = document.querySelector<HTMLButtonElement>('.chat-tab.active');
      let channel = activeTab?.dataset.channel ?? (document.getElementById('chat-channel') as HTMLSelectElement | null)?.value ?? 'region';
      // UI имеет system/trade/war — мапим на поддерживаемые сервером каналы
      const allowed = new Set(['world', 'region', 'guild', 'party']);
      if (!allowed.has(channel)) channel = 'region';
      socket.emit('chat:message', {
        message: text,
        channel,
      });
      input.value = '';
    }
    closeChat();
  };

  // Переключатели панелей
  //
  // ЧТО БЫЛО (1). Обработчик делал `classList.toggle('hidden')` сам, мимо
  // openPanelById. Поэтому открытая панель не закрывала другие, а её
  // содержимое не перезагружалось — панель показывала то, что нарисовалась
  // в прошлый раз. Теперь всё идёт через togglePanel.
  //
  // ЧТО БЫЛО (2). После перехода на togglePanel обработчик стал вызывать
  // загрузку содержимого ВТОРЫМ разом: togglePanel уходит в openPanelById,
  // а тот уже грузит и список, и подгрузку панели. Второй вызов запускал
  // ту же асинхронную загрузку параллельно, и содержимое выводилось
  // дважды: в панели квестов было 16 карточек вместо 8, в задачах дня —
  // две одинаковые таблицы. Нашёл на скриншоте для лендинга: панель
  // задач сфотографировалась с удвоенным содержимым.
  //
  // Открытие панели теперь целиком в openPanelById. Обработчик только
  // переключает: всё, что нужно догрузить, уже сделано по дороге.
  installPanelCloseButtons();
  wireWorldMapClose();
  wireLostRetry();
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.panel-toggles button')) {
    btn.addEventListener('click', () => {
      const panel = btn.dataset.panel;
      if (!panel) return;
      togglePanel(panel);
    });
  }

  // Класс body отражает то, захвачен ли указатель: UI рисуется по-разному
  // в 'режиме курсора' (когда мышь свободна и можно щёлкать по иконкам)
  // и в 'режиме камеры' (указатель скрыт, мышь управляет камерой).
  const syncCursorFreeClass = () => document.body.classList.toggle('cursor-free', !document.pointerLockElement);
  document.addEventListener('pointerlockchange', syncCursorFreeClass);
  syncCursorFreeClass();
  wireSettings();
}

// ── Настройки ────────────────────────────────────────────────
// Панель #overlay-settings была мёртвым кодом: кнопка «Настройки»
// ничего не открывала, слайдеры громкости ни к чему не были подключены,
// а «качество графики» ничего не меняло в движке. Здесь всё это оживает.
let settingsWired = false;

/** Настройки → движок: громкость, графика, подсказки, мини-карта */
function applySettingsToEngine(): void {
  const s = getSettings();
  audio.setMusicVolume(s.music);
  audio.setSfxVolume(s.sfx);
  world3d?.setGraphics(s.graphics, s.fog);
  $('controls-hint')?.classList.toggle('hidden', !s.hints);
  $('minimap')?.classList.toggle('hidden', !s.minimap);
}

/**
 * Права администратора: сервер знает, кто админ, но клиент об этом не
 * спрашивал, а кнопка админки в разметке была навсегда скрыта классом
 * hidden. Из-за этого переключатель погоды и остальные админ-инструменты
 * были недостижимы — приходилось дёргать API вручную из консоли.
 */
async function loadAdminRights(): Promise<void> {
  try {
    const res = await api.authMe();
    const d = res.data;
    session.isAdmin = !!d.isAdmin;
    // Роль по умолчанию — пустая строка, а не 'gm'. 'gm' входит в
    // STAFF_ROLES ниже, и подстановка делала панели сотрудников видимыми
    // КАЖДОМУ: у гостя роль пустая, но проверка спрашивала только роль.
    session.isAdminRole = d.adminRole ?? '';
  } catch {
    session.isAdmin = false;
    session.isAdminRole = 'gm';
  }
  $('btn-panel-admin')?.classList.toggle('hidden', !session.isAdmin);
  // Загрузка файлов открыта сотрудникам сайта, а не только тем, у кого
  // выставлен флаг админа: у разработчика роль 'developer' без флага.
  // Роли повторяют серверный SITE_STAFF_ROLES, иначе кнопка была бы видна
  // кому-то, кому сервер всё равно ответит 403.
  const STAFF_ROLES = ['owner', 'administrator', 'admin', 'moderator', 'developer', 'dev', 'gm'];
  const isStaff = session.isAdmin || STAFF_ROLES.includes(session.isAdminRole ?? '');
  $('btn-panel-media')?.classList.toggle('hidden', !isStaff);
  // Панели сотрудников уехали в хаб, и права надо сообщить ему: он решает,
  // показывать их в списке или нет
  setHubStaff(isStaff);
}

function wireSettings(): void {
  if (settingsWired) return;
  settingsWired = true;

  const displayBox = $('set-display');
  const gfxBox = $('set-graphics');
  const music = $('set-music') as HTMLInputElement;
  const sfx = $('set-sfx') as HTMLInputElement;
  const mute = $('set-mute') as HTMLInputElement;
  const lang = $('set-lang') as HTMLSelectElement;
  const hints = $('set-hints') as HTMLInputElement;
  const minimap = $('set-minimap') as HTMLInputElement;
  const fog = $('set-fog') as HTMLInputElement;
  const autobattle = $('set-autobattle') as HTMLInputElement;
  const camSens = $('set-cam-sens') as HTMLInputElement;
  const camInvert = $('set-cam-invert') as HTMLInputElement;
  const camDist = $('set-cam-dist') as HTMLInputElement;
  const camRot = $('set-cam-rot') as HTMLInputElement;
  const camSmooth = $('set-cam-smooth') as HTMLInputElement;
  const camObstacle = $('set-cam-obstacle') as HTMLInputElement;
  const gfxRes = $('set-gfx-res') as HTMLInputElement;
  const gfxShadows = $('set-gfx-shadows') as HTMLSelectElement;
  const gfxDraw = $('set-gfx-draw') as HTMLSelectElement;
  const gfxTextures = $('set-gfx-textures') as HTMLSelectElement;
  const gfxParticles = $('set-gfx-particles') as HTMLSelectElement;
  const gfxMsaa = $('set-gfx-msaa') as HTMLSelectElement;
  const gfxFps = $('set-gfx-fps') as HTMLSelectElement;
  const settingsSearch = $('settings-search') as HTMLInputElement;
  const settingsTabs = $('overlay-settings')?.querySelector('.settings-tabs') as HTMLElement | null;

  // Значения настроек → элементы панели
  const paint = (): void => {
    const s = getSettings();
    displayBox?.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-mode') === s.display);
    });
    gfxBox?.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-level') === s.graphics);
    });
    if (music) {
      music.value = String(s.music);
      music.disabled = audio.muted;
    }
    if (sfx) {
      sfx.value = String(s.sfx);
      sfx.disabled = audio.muted;
    }
    if (mute) mute.checked = audio.muted;
    // Применить графику
    if (gfxRes) gfxRes.value = String(s.gfxResolution);
    if (gfxShadows) gfxShadows.value = s.gfxShadows;
    if (gfxDraw) gfxDraw.value = s.gfxDrawDistance;
    if (gfxTextures) gfxTextures.value = s.gfxTextures;
    if (gfxParticles) gfxParticles.value = s.gfxParticles;
    if (gfxMsaa) gfxMsaa.value = s.gfxMsaa;
    if (gfxFps) gfxFps.value = s.gfxFpsLimit;
    syncMuteDim();
    if (lang) lang.value = detectLocale();
    if (hints) hints.checked = s.hints;
    if (minimap) minimap.checked = s.minimap;
    if (fog) fog.checked = s.fog;
    if (autobattle) autobattle.checked = s.autobattle;
    if (camSens) camSens.value = String(s.cameraSensitivity);
    if (camInvert) camInvert.checked = s.cameraInvertY;
    if (camDist) camDist.value = String(s.cameraDistance);
    if (camRot) camRot.value = String(s.cameraRotationSpeed);
    if (camSmooth) camSmooth.checked = s.cameraSmoothing;
    if (camObstacle) camObstacle.checked = s.cameraAutoObstacle;
  };

  const open = (): void => {
    paint();
    settingsTabs?.querySelector('.tab.active')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    $('overlay-menu')?.classList.add('hidden');
    $('overlay-settings')?.classList.remove('hidden');
    // Привязанные аккаунты подгружаем при открытии настроек: они могли
    // измениться (например, игрок только что привязал Google), и в момент
    // входа в игру их ещё не было
    void loadAccountLinks();
  };
  const close = (): void => $('overlay-settings')?.classList.add('hidden');

  $('btn-settings')?.addEventListener('click', open);
  $('settings-apply')?.addEventListener('click', close);
  $('settings-cancel')?.addEventListener('click', close);
  $('settings-default')?.addEventListener('click', () => {
    // Reset to defaults (graphics adaptive default not reset here)
    updateSettings({
      music: DEFAULTS.music, sfx: DEFAULTS.sfx, hints: DEFAULTS.hints,
      minimap: DEFAULTS.minimap, fog: DEFAULTS.fog, autobattle: DEFAULTS.autobattle,
      cameraSensitivity: DEFAULTS.cameraSensitivity, cameraInvertY: DEFAULTS.cameraInvertY,
      cameraDistance: DEFAULTS.cameraDistance, cameraRotationSpeed: DEFAULTS.cameraRotationSpeed,
      cameraSmoothing: DEFAULTS.cameraSmoothing, cameraAutoObstacle: DEFAULTS.cameraAutoObstacle,
    });
    paint();
  });
  $('btn-claim')?.addEventListener('click', () => { void promptClaimAccount(); });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !$('overlay-settings')?.classList.contains('hidden')) close();
  });

  // ── Экранный режим: полный экран / без рамок / с рамкой ──
  displayBox?.addEventListener('click', (e) => {
    const mode = (e.target as HTMLElement).closest('button')?.getAttribute('data-mode') as DisplayMode | null;
    if (!mode) return;
    updateSettings({ display: mode });
    void applyDisplayMode(mode);
    paint();
  });

  // ── Качество графики: 6 уровней от «слабой» до «ультра» ──
  gfxBox?.addEventListener('click', (e) => {
    const level = (e.target as HTMLElement).closest('button')?.getAttribute('data-level') as GraphicsLevel | null;
    if (!level) return;
    updateSettings({ graphics: level });
    paint();
  });

  // ── Обновление пояснения к пресету ──
  function updateGfxNote(): void {
    const level = getSettings().graphics;
    const noteMap: Record<string, string> = {
      low:   'Минимальные настройки для слабых ПК',
      medium: 'Средние настройки для большинства конфигураций',
      high:   'Высокие настройки для современного железа',
      very-high: 'Очень высокие настройки для мощного железа',
      ultra:  'Максимальное качество; требует хорошего железа',
    };
    const note = document.getElementById('gfx-note');
    if (note) note.textContent = noteMap[level] ?? '';
  }

  // Вызываем при загрузке настроек
  updateGfxNote();

  // При каждом изменении графики обновляем заметку
  gfxBox?.addEventListener('click', (e) => {
    const level = (e.target as HTMLElement).closest('button')?.getAttribute('data-level') as GraphicsLevel | null;
    if (!level) return;
    updateSettings({ graphics: level });
    paint();
    updateGfxNote();
  });

  // ── Звук ──
  music?.addEventListener('input', () => updateSettings({ music: Number(music.value) }));
  sfx?.addEventListener('input', () => updateSettings({ sfx: Number(sfx.value) }));
  mute?.addEventListener('change', () => {
    audio.setMuted(mute.checked);
    paint();
  });
  gfxRes?.addEventListener('input', () => updateSettings({ gfxResolution: Number(gfxRes.value) }));
  gfxShadows?.addEventListener('change', () => updateSettings({ gfxShadows: gfxShadows.value }));
  gfxDraw?.addEventListener('change', () => updateSettings({ gfxDrawDistance: gfxDraw.value }));
  gfxTextures?.addEventListener('change', () => updateSettings({ gfxTextures: gfxTextures.value }));
  gfxParticles?.addEventListener('change', () => updateSettings({ gfxParticles: gfxParticles.value }));
  gfxMsaa?.addEventListener('change', () => updateSettings({ gfxMsaa: gfxMsaa.value }));
  gfxFps?.addEventListener('change', () => updateSettings({ gfxFpsLimit: gfxFps.value }));

  // Визуально приглушаем ползунки громкости при выключенном звуке
  const syncMuteDim = (): void => {
    const muted = audio.muted;
    music?.classList.toggle('muted', muted);
    sfx?.classList.toggle('muted', muted);
  };

  // ── Язык: словарь перезагружается и переподставляет все data-i18n ──
  lang?.addEventListener('change', () => {
    // Что было: `void loadLocale(lang.value).then(paint)`. При отказе загрузки
    // словаря `.then` не выполняется вообще, и не происходит НИЧЕГО: список уже
    // стоит на новом языке, интерфейс остался на старом, игрок жмёт и не видит
    // ответа. Хуже того, новый язык уже записан в localStorage — поломка уезжает
    // в следующую сессию.
    //
    // Теперь отказ откатывает и список, и сохранённый язык: выбор игрока
    // возвращается к тому, что действительно работает.
    const прежний = detectLocale();
    const код = lang.value;
    localStorage.setItem('eos.locale', код);
    void loadLocale(код)
      .then(paint)
      .catch((e) => {
        // Латиницей, а не по-русски: в этом файле любая кириллица в строке
        // считается непереведённой и проверяется gameI18n.test.ts. Сообщение
        // диагностическое, игроку не показывается, но правило общее.
        console.warn(`[i18n] locale ${код} failed to load, restoring ${прежний}`, e);
        lang.value = прежний;
        localStorage.setItem('eos.locale', прежний);
        paint();
      });
  });

  // ── Прочее ──
  hints?.addEventListener('change', () => updateSettings({ hints: hints.checked }));
  minimap?.addEventListener('change', () => updateSettings({ minimap: minimap.checked }));
  fog?.addEventListener('change', () => updateSettings({ fog: fog.checked }));
  // Автобой. Переключатель меняет настройку, а настройка запускает и
  // останавливает цикл - одной кнопкой, без двух разных механизмов.
  autobattle?.addEventListener('change', () => {
    updateSettings({ autobattle: autobattle.checked });
    if (autobattle.checked) {
      toast(t('world.autobattle_on'), 'info');
      стартАвтобоя();
    } else {
      остановить(автобой);
      toast(t('world.autobattle_off'), 'info');
    }
  });

  camSens?.addEventListener('input', () => updateSettings({ cameraSensitivity: Number(camSens.value) }));
  camInvert?.addEventListener('change', () => updateSettings({ cameraInvertY: camInvert.checked }));
  camDist?.addEventListener('input', () => updateSettings({ cameraDistance: Number(camDist.value) }));
  camRot?.addEventListener('input', () => updateSettings({ cameraRotationSpeed: Number(camRot.value) }));
  camSmooth?.addEventListener('change', () => updateSettings({ cameraSmoothing: camSmooth.checked }));
  camObstacle?.addEventListener('change', () => updateSettings({ cameraAutoObstacle: camObstacle.checked }));

  settingsSearch?.addEventListener('input', () => {
    const q = settingsSearch.value.toLowerCase().trim();
    const card = $('overlay-settings');
    card?.querySelectorAll('.settings-group').forEach((g) => {
      const text = (g as HTMLElement).innerText.toLowerCase();
      (g as HTMLElement).classList.toggle('hidden', q.length > 0 && !text.includes(q));
    });
  });

  settingsTabs?.addEventListener('click', (e) => {
    const tab = (e.target as HTMLElement).closest('.tab')?.getAttribute('data-tab');
    if (!tab) return;
    settingsTabs.querySelectorAll('.tab').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    const card = $('overlay-settings');
    card?.querySelectorAll('[data-tab]').forEach((el) => {
      if (el.classList.contains('settings-tabs')) return;
      (el as HTMLElement).classList.toggle('hidden', el.getAttribute('data-tab') !== tab);
    });
  });

  // Любое изменение настроек: подтянуть активные кнопки и применить в движке
  onSettingsChange(() => {
    paint();
    applySettingsToEngine();
  });

  // Применить сохранённое к текущему миру — БЕЗ записи.
  //
  // ЧТО БЫЛО. Здесь стояло `updateSettings(getSettings())`: применить
  // сохранённое «одним прогоном через подписку». Но updateSettings
  // сохраняет весь объект в localStorage, и каждый вход в мир запекал
  // заводской уровень графики игроку навсегда: игрок, ни разу не трогавший
  // настройки, получал в хранилище graphics: 'high', и адаптивный заводской
  // уровень (defaultGraphics) до него уже не доехал бы никогда. Сохранили
  // хотя бы один раз что угодно (музыку, показ подсказок) — весь дефолт
  // залеплен. Применяем напрямую: paint() + applySettingsToEngine() делают
  // ту же работу без записи; пишет только реальный выбор игрока.
  paint();
  applySettingsToEngine();
}

// ── Бой ──────────────────────────────────────────────────────

function emitCombat(actionType: 'attack' | 'skill', skillId?: string): void {
  if (!me || !world || !session.character) return;
  // Мёртвый не атакует. Раньше удары улетали на сервер сразу после
  // смерти и применялись к цели сразу после респавна.
  if (isDead()) return;
  // Оглушённый не атакует. Проверка на сервере всё равно есть и она
  // главная; эта нужна, чтобы игрок не ждал ответа на клик, который
  // сервер отвергнет, и не думал, что игра зависла. Текст берётся из
  // словаря, потому что сервер присылает код, а не фразу.
  if (isStunnedNow()) {
    toast(t('debuffs.stunned_hint'), 'error');
    return;
  }
  if (!world.targetId) {
    toast(t('world.attack_hint'), 'info');
    return;
  }
  socket.emit('combat:action', {
    characterId: me.id,
    actionType,
    skillId,
    targetId: world.targetId,
    position: me.pos,
    direction: world3d?.moveDir ?? { x: 0, y: 0, z: 1 },
    timestamp: Date.now(),
  });
}

/**
 * Защитное действие: блок или уклонение.
 *
 * Раньше их нельзя было вызвать вообще. Серверная механика существовала
 * (2 секунды блока и 1.5 секунды неуязвимости), но клиент отправлял ровно
 * один вид боевого действия — атаку, — поэтому ПКМ двигал только позу
 * персонажа на экране, а на сервере защиты не было. То есть обещанная
 * в плане стойка «Шахский щит» не существовала как механика.
 *
 * Цель для защиты не нужна, поэтому и проверки targetId здесь нет.
 */
function emitDefensive(actionType: 'dodge' | 'block'): void {
  if (!me || isDead()) return;
  socket.emit('combat:action', {
    characterId: me.id,
    actionType,
    position: me.pos,
    direction: world3d?.moveDir ?? { x: 0, y: 0, z: 1 },
    timestamp: Date.now(),
  });
}

/** Блок: ПКМ. Вызывается из мира при нажатии. */
function startBlock(): void {
  if (isDead()) return;
  emitDefensive('block');
}

/**
 * Уклонение: двойное нажатие клавиши направления.
 *
 * Клавиша не выделяется под рывок намеренно: WASD и Shift заняты, отдельную
 * букву игрок всё равно забыл бы. Двойное нажатие - привычный приём в таких
 * играх, и работает в ту же сторону, куда смотрит персонаж.
 */
function startDodge(): void {
  if (isDead()) return;
  emitDefensive('dodge');
}

/**
 * Спросить у сервера настоящую стойку и показать её.
 *
 * Отдельный запрос, а не поле в персонаже: стойка меняется в бою и должна
 * быть верной к первому удару, а не «когда подгрузится панель».
 *
 * Значение молча игнорируется, если оно неизвестно: пустой ответ сервера не
 * должен оставлять панель в состоянии «обычный бой» с враньём на экране.
 */
async function loadStanceFromServer(): Promise<void> {
  if (!session.character) return;
  try {
    const st = await api.characterStance(session.character.id);
    if (st && isStance(st.stance)) setStance(st.stance);
  } catch {
    // Сервер недоступен — игра всё равно начнётся, и стойку уточним при
    // первом переключении: ответ сервера всё равно придёт.
  }
}

// ── Возврат от платёжного провайдера ──────────────────────────
//
// Живёт здесь, а не в панели кошелька, потому что игрок возвращается на
// страницу игры, а не в панель: без этой проверки он просто увидел бы вход
// в игру и не узнал бы, что произошло с деньгами.

/**
 * Проверить платёж, к которому игрока вернул провайдер.
 *
 * Идентификатор берётся из адреса, поэтому проверяется на форму: чужой
 * параметр не должен уводить на запрос к произвольной строке. Запрос
 * отправляется только для своего платежа — сервер всё равно сверяет
 * владельца, но мусор в адресной строке не должен доводить до ошибки.
 */
async function resumePaymentFromUrl(): Promise<void> {
  const id = new URLSearchParams(window.location.search).get('payment');
  if (!id) return;
  // Ровно наш формат идентификатора. Подставленная строка отсеется здесь.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return;
  if (!session.character) return;

  // Параметр убираем сразу: при следующем F5 он не нужен, а всплывал бы
  // снова и снова проверял бы один и тот же платёж.
  window.history.replaceState(null, '', window.location.pathname);

  try {
    const st = await api.paymentStatus(id);
    if (st.status === 'completed') {
      const wallet = await api.wallet(session.character.id);
      session.character.azens = wallet.azens;
      session.character.gold = wallet.gold;
      refreshBars();
      const bonus = st.bonus > 0 ? ` (+${st.bonus})` : '';
      toast(`+${st.azensExpected} AZENS${bonus}`, 'success');
      void loadShop();
      return;
    }
    if (st.status === 'failed') {
      toast(t('wallet.pay_rejected'), 'error');
      void loadShop();
    }
    // pending: провайдер ещё не прислал уведомление, либо платёж не завершён.
    // Молчание здесь честнее сообщения об успехе.
  } catch {
    // Платёж не найден или сеть моргнула. Игрок сам увидит историю платежей
    // в кошельке, поэтому тревожить его сообщением об ошибке неверно.
  }
}

// ── Смена боевой стойки ────────────────────────────────────────
//
// Функции на уровне модуля: их зовёт и подписка на сокет (подтверждение), и
// горячая клавиша в wireInput, а это разные функции.

/**
 * Запрос смены стойки.
 *
 * Скакуна проверяем сами: конная стрельба без коня отклоняется сервером, но
 * ждать ответа ради заведомо известного отказа — значит переключать стойку
 * «вслепую» и показывать неверное состояние.
 */
function requestStance(stance: string): void {
  if (isDead()) return;
  if (!isStance(stance)) return;
  // Признак активного скакуна: скорость больше нуля ровно у верхом
  // (loadActiveMount пишет её в session.mount)
  if (STANCES[stance].requiresMount && (session.mount?.speed ?? 0) <= 0) {
    // Тот же ключ, что и у серверного кода отказа: игрок видит одну и ту же
    // формулировку и на своей стороне, и по ответу сервера. Своего ключа
    // «stance_needs_mount» тут не заведено намеренно.
    toast(t(`world.${COMBAT_ERROR_KEYS.stance_needs_mount.replace('world.', '')}`), 'error');
    return;
  }
  socket.emit('combat:stance', { stance });
}

/**
 * Переключение стойки клавишей R.
 *
 * Отдельная клавиша на стойку не выделяется: стиль переключают часто и на
 * ходу, а свободных букв, которые игрок не забудет, в игре уже нет. Порядок
 * идёт по кругу, а конная стрельба пешком пропускается — иначе каждое второе
 * нажатие упиралось бы в отказ сервера.
 */
function cycleStance(): void {
  if (isDead()) return;
  const order = STANCE_ORDER.filter(s => !STANCES[s].requiresMount || (session.mount?.speed ?? 0) > 0);
  const i = order.indexOf(getStance());
  requestStance(order[(i + 1) % order.length] ?? 'balanced');
}

function basicAttack(): void {
  audio.playFile('impact', '/game/sounds/impact.ogg', 0.55);
  if (isDead()) return;        // мёртвый не дерётся и не включает боевую тему
  audio.pokeCombat();          // боевая тема на время драки
  emitCombat('attack');
}

// ── Автобой ──────────────────────────────────────────────────
//
// Цикл живёт в autobattle.ts, здесь только запуск и мост к настоящему бою.
// Автобой НЕ обходит emitCombat: он вызывает тот же путь, что и клик, поэтому
// серверные проверки урона, дальности и отката работают без исключений.
const автобой = создатьАвтобой(getSettings().autobattle);
let таймерАвтобоя: (() => void) | null = null;

/** Запустить автобой, если он включён и ещё не идёт. */
function стартАвтобоя(): void {
  if (таймерАвтобоя !== null) return;
  таймерАвтобоя = запустить(
    автобой,
    () => ({
      monsters: world?.monsters ?? new Map(),
      me,
      region: session.character?.region ?? '',
    }),
    () => isDead(),
    () => {
      // Удар: тот же путь, что и клик, плюс боевая тема. Цель выбирается
      // внутри цикла, поэтому сюда она не передаётся - и не может
      // разойтись с той, по которой реально бьёт сервер.
      audio.pokeCombat();
      emitCombat('attack');
    },
    // Такт о PvP-молчании: игрок должен узнать, почему автобой стоит.
    () => toast(t('world.autobattle_pvp_off'), 'info'),
  );
}

/** Остановить цикл и забыть таймер. */
function стопАвтобоя(): void {
  остановить(автобой);
  if (таймерАвтобоя !== null) {
    таймерАвтобоя();
    таймерАвтобоя = null;
  }
}

function useSkill(skillId: string): void {
  const combat = session.skills.find((s) => s.id === skillId);
  const profession = session.professionSkills.find((s) => s.id === skillId);
  // Активный навык профессии включается своим путём: сервер сам спишет
  // ресурсы и проверит откат (skill:activate). Пассивный на клавишу не
  // попадает, но если попал — молчим, а не бьём пустотой.
  if (!combat && (!profession || !profession.active)) return;
  const skill = combat ?? profession!;
  if (skill.manaCost > session.mana || skill.staminaCost > session.stamina) {
    toast(`${t('common.error')}: ${t('world.mana')}/${t('world.stamina')}`, 'error');
    return;
  }
  if (!combat) {
    startCooldown(skillId, skill.cooldown);
    onTutorialAction('use_skill', skill.id);
    socket.emit('skill:activate', { skillId });
    return;
  }
  // Локальный расход и кулдаун (сервер перепроверит)
  session.mana -= skill.manaCost;
  session.stamina -= skill.staminaCost;
  startCooldown(skillId, skill.cooldown);
  refreshBars();
  // Шаг туториала «используй навык» засчитывается здесь
  onTutorialAction('use_skill', skill.id);
  audio.pokeCombat();
  emitCombat('skill', skillId);
  // Финишер связки: навык в окне после клика (каким навыком — на выбор
  // игрока, клавиши 1–8). Связка закрывается: окно не висит за эффектом.
  // Урон — сам навык, как раньше: стадия меняет замах и подпись, а не цифры.
  if (world3d?.getComboStage()) {
    world3d.playFinisherSwing();
    if (world && me) world.addFloater(me.pos.x, me.pos.z - 1, t('world.finisher'), '#F4D26C', true);
    world3d.resetCombo();
  }
}

// ── Игровой цикл ─────────────────────────────────────────────

/**
 * Крестик на полноэкранной карте.
 *
 * ТУТ БЫЛА МЁРТВАЯ КНОПКА. Разметка с кнопкой ✕ была с самого начала,
 * обработчика к ней не подключил никто: карта закрывалась только клавишей
 * M. Игрок жал крестик — ничего не происходило, и карту приходилось
 * закрывать клавишей, о которой на кнопке не написано.
 */
function wireWorldMapClose(): void {
  const close = document.getElementById('worldmap-close');
  if (!close || close.dataset.wired === '1') return;
  close.dataset.wired = '1';
  close.addEventListener('click', () => {
    document.getElementById('overlay-map')?.classList.add('hidden');
  });
}

/**
 * Кнопка «Повторить» на оверлее потери связи.
 *
 * Перезагрузка страницы, а не повтор запроса: пока нет связи, повтор
 * ничего не изменит, а после неё boot() честно проверит сохранённый
 * токен и вернёт игрока в ЕГО аккаунт. Главное - не нажимать «Играть за
 * 10 секунд»: гостем это заводит новый аккаунт, и прогресс старого
 * выглядит пропавшим.
 */
export function wireLostRetry(): void {
  const btn = document.getElementById('btn-retry');
  if (!btn || btn.dataset.wired === '1') return;
  btn.dataset.wired = '1';
  btn.addEventListener('click', () => {
    window.location.reload();
  });
}

function redrawWorldMap(): void {
  if (!me || !world) return;
  drawWorldMap(
    { x: me.pos.x, z: me.pos.z },
    [...world.monsters.values()].map((m) => ({ x: m.pos.x, z: m.pos.z })),
    Object.values(NPC_WORLD_POSITIONS).map((n) => ({ x: n.x, z: n.z })),
    world3d?.getNavRoute() ?? [],
    // Маркер игрока на большой карте смотрит по камере, а не на север.
    world3d?.getCameraPose().yaw ?? 0,
  );
}

// ── Explore-цели: подошёл к точке квеста — засчитать на сервере.
// Без этого explore закрывался только регионом (сразу при взятии),
// а не походом к воротам/лагерю.
async function checkExploreObjectives(): Promise<void> {
  if (!session.character || !me || !world) return;
  try {
    if (!navDefs) navDefs = (await api.quests()).quests;
    const { quests: state } = await api.questState(session.character.id);
    for (const st of state) {
      if (st.status !== 'active') continue;
      const def = navDefs.find((q) => q.id === st.questId);
      if (!def) continue;
      for (const o of def.objectives) {
        if (o.type !== 'explore' || o.optional) continue;
        if ((st.progress[o.id] ?? 0) >= o.required) continue;
        const key = `${st.questId}:${o.id}`;
        if (exploreSent.has(key)) continue;
        const target = resolveQuestTarget(o, def);
        if (!target) continue;
        if (Math.hypot(target.x - me.pos.x, target.z - me.pos.z) > 8) continue;
        exploreSent.add(key);
        try {
          const res = await api.questExplore(session.character.id, st.questId, o.id);
          if (res.completed?.length) {
            for (const q of res.completed) {
              toast(t('dialogue.quest_done').replace('{name}', q.titleRu).replace('{n}', String(q.experience)).replace('{unit}', t('world.exp')), 'success');
            }
            window.dispatchEvent(new CustomEvent('quest:accepted'));
          }
        } catch { exploreSent.delete(key); }
      }
    }
  } catch { /* навигация не критична */ }
}

function loop(now: number): void {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (!world || !me) return;

  // Сетевые сущности: интерполяция чужих игроков/монстров, чистка FX
  world.update(dt);

  // 3D-движок: управление мной, физика, риги, камера, рендер
  world3d?.update(dt, now, night);

  // Пакеты движения — по факту позиции, которую задал 3D-движок
  // Мёртвый не шлёт пакеты движения: сервер их всё равно игнорирует,
  // а лишний трафик только мешал бы увидеть, что персонаж стоит.
  if (me.moving && !isDead() && now - lastMoveSent > MOVE_SEND_MS) {
    lastMoveSent = now;
    socket.emit('player:move', {
      position: { ...me.pos },
      direction: world3d?.moveDir ?? { x: 0, y: 0, z: 1 },
      // Шаг 2 стелса: приседание едет на сервер. Без этого поля сервер знал
      // только координаты и считал, что игрок стоит: правило скрытности
      // сокращает обзор стража, но приседать «невидимо» было нечем.
      //
      // Обман здесь не опасен: приседание замедляет игрока, а притворяться
      // присевшим на бегу невыгодно - античит ловит превышение скорости
      // (validateMovement). Значит, соврать можно только в свою пользу
      // максимум на 5 единиц видимости, и цена этого - бан за скорость.
      crouch: world3d?.crouching ?? false,
    });
  }

  // Шаг 3 стелса: попытка кражи кошелька. Отправляется из игрового цикла, а
  // не прямо из обработчика клавиш: сокет доступен здесь, а движок о нём не
  // знает. Флаг одноразовый, поэтому удержание F не превращается в поток
  // запросов.
  //
  // Отдельно от пакета движения и по той же причине: координаты не передаются.
  // Их сервер берёт сам из последнего проверенного античитом пакета, иначе
  // игрок объявил бы «стою в четырёх единицах от торговца», находясь в порту.
  if (world3d?.consumeStealRequest()) {
    socket.emit('steal:attempt');
  }
  // Запрос документов: координаты сервер берёт сам из последнего проверенного
  // античитом пакета движения, иначе игрок объявил бы «стою у стола», находясь
  // в порту.
  if (world3d?.consumeDocumentRequest()) {
    socket.emit(SOCKET_EVENTS.DOCUMENT_ATTEMPT);
  }

  // ── Выносливость ──
  // Раньше стамина не тратилась нигде, кроме навыков: плыть можно было
  // бесконечно. Теперь плавание её расходует, а на суше она восстанавливается
  // (после отдыха — быстрее). Сервер считает то же самое раз в 5 секунд.
  // Снаряжение для воды (сапоги/плащ) уменьшает расход и снимает замедление.
  world3d?.setWaterBonus(session.waterBonus.waterSpeed, session.waterBonus.swimStamina);
  // Скорость скакуна приходит с сервера: она считается по таблице скакунов
  // и уровню в character_mounts, и там же считается предел античита
  world3d?.setMountSpeed(session.mount?.speed ?? 0);
  // Вид скакуна под игроком: id выбирает модель (конь/верблюд), скорость —
  // решает, сходить ли с земли. Без этого вызова у коня был только бонус
  // скорости, а самого коня в сцене не было.
  world3d?.setMount(
    session.mount && session.mount.speed > 0
      ? { id: session.mount.id, speed: session.mount.speed }
      : null,
  );
  // Экипировка для аватара: оружие в руке и цвет брони. Пока сервер не
  // ответил (session.gear === null), риг показывает вид класса
  world3d?.setLocalGear(session.gear);
  // Лодка (если встал на воду) заменяет сапоги в воде: лучший бонус, не сумма
  const boat = session.boat;
  world3d?.setBoat(
    boat ? boat.id : null,
    boat ? boat.waterSpeed : 0,
    boat ? 0.5 : 0,               // в лодке выносливость почти не тратится
    boat ? boat.swimSpeed : 0,
  );

  // Знак «опасность в воде» — раз в секунду, не каждый кадр
  dangerTick -= dt;
  if (dangerTick <= 0) {
    dangerTick = 1;
    if (world) {
      checkWaterDanger({
        swimming: world3d?.isSwimming ?? false,
        inBoat: session.boat !== null,
        monsters: [...world.monsters.values()],
      });
    }
  }
  // Живая позиция для рыбалки и прочих «где я сейчас» запросов.
  // session.character.position обновляется только раз в несколько секунд
  // с сервера — для заброса удочки такая задержка означала бы промах.
  if (me) {
    const p = session.selfPos;
    p.x = me.pos.x; p.z = me.pos.z;
  }
  const swimming = world3d?.isSwimming ?? false;
  // Три взаимоисключающих ветки: вода, бег, суша. Раньше их было две, и при
  // спринте на суше выполнялась вторая — то есть выносливость не только не
  // тратилась, но и полностью восстанавливалась, а удержание Shift было
  // бесплатным: от монстров можно было убегать вечно.
  if (swimming) {
    const drain = STAMINA.SWIM_DRAIN_PER_SEC * (1 - (world3d?.waterStaminaSave ?? 0));
    session.stamina = Math.max(0, session.stamina - session.maxStamina * drain * dt);
  } else if (world3d?.isSprinting()) {
    // Дно равно нулю: пока полоса не кончилась, спринт невозможен, и при
    // удержании Shift игра честно ждёт отдыха вместо отрицательной полоски.
    session.stamina = Math.max(0, session.stamina - session.maxStamina * STAMINA.SPRINT_DRAIN_PER_SEC * dt);
  } else {
    const rate = session.stamina < session.maxStamina * 0.6
      ? STAMINA.LAND_REGEN_PER_SEC
      : STAMINA.IDLE_REGEN_PER_SEC;
    session.stamina = Math.min(session.maxStamina, session.stamina + session.maxStamina * rate * dt);
  }
  // Устал — бег и усиленное плавание отключаются
  world3d?.setSprintAllowed(session.stamina > session.maxStamina * STAMINA.SPRINT_MIN);
  if (world3d?.exhaustedNow) toast(t('world.exhausted'), 'error');

  session.mana = Math.min(session.maxMana, session.mana + session.maxMana * 0.02 * dt);
  if (Math.random() < dt * 0.5) refreshBars();

  tickCooldowns();
  // Туториал: шаг «иди» засчитывается по реально пройденному расстоянию
  tickTutorial();

  // Туман войны: открываем местность ВСЕГДА, независимо от того, видна ли
  // мини-карта. Выключенный виджет не должен стирать память о мире: походил с
  // выключенной картой, включил — карта помнит.
  if (me.id) revealAround(me.pos.x, me.pos.z);

  // Запись памяти на диск: не на каждом кадре, а раз в несколько секунд.
  if (now - lastFogSave > 5000) {
    lastFogSave = now;
    flushFog();
  }

  // Мини-карта: игрок в центре, монстры вокруг (раз в ~0.5с)
  if (now - lastMinimapDraw > 500) {
    lastMinimapDraw = now;
    // NPC и маршрут передаются так же, как на большой карте: без них зелёные
    // точки и пунктир до цели на мини-карте не рисуются, хотя код есть.
    const regionLabel = updateMinimap(
      { x: me.pos.x, z: me.pos.z },
      [...world.monsters.values()].map((m) => ({ x: m.pos.x, z: m.pos.z })),
      Object.values(NPC_WORLD_POSITIONS).map((n) => ({ x: n.x, z: n.z, nameRu: n.nameRu })),
      world3d?.getNavRoute() ?? [],
      // Карта поворачивается по камере: игрок смотрит вверх.
      world3d?.getCameraPose().yaw ?? 0,
    );
    // Подпись региона: элемент есть в разметке, но строку в него никто не
    // писал. Название уже переведено внутри updateMinimap.
    const regionEl = document.getElementById('minimap-region');
    if (regionEl) {
      regionEl.textContent = regionLabel;
      regionEl.classList.toggle('hidden', !regionLabel);
    }
  }

  // Большая карта (M): перерисовка раз в ~1.5с, пока открыта
  if (now - lastWorldmapDraw > 1500) {
    lastWorldmapDraw = now;
    if (!document.getElementById('overlay-map')?.classList.contains('hidden')) {
      redrawWorldMap();
    }
  }

  // Explore-цели: дошёл до точки — засчитать на сервере (раз в ~3с)
  if (now - lastExploreCheck > 3000) {
    lastExploreCheck = now;
    void checkExploreObjectives();
  }
}
