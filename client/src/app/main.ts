// ============================================================
// Точка входа игрового клиента — Empire of Safavids
// ============================================================

import { api, ApiError } from './api';
import { detectLocale, loadLocale, t } from './i18n';
import { toast } from './hud';
import { clearAuth, session, persistAuth, Character } from './state';
import { enterWorld, showScreen, wireLostRetry } from './world';
import { enterAsGuest, initAuthScreen, showAuthError } from './screens/auth';
import { initCharsScreen } from './screens/chars';
import { audio } from './audio';
import { getSettings, applyDisplayMode, updateSettings, syncDisplayModeWithBrowser } from './settings';
import { initConnectionIndicator } from './connectionIndicator';
import { captureReferralFromUrl } from './referral';
// Wire asset bundle system so Vite includes it (otherwise client/src/assets/* is dead code).
// See client/src/assets/index.ts — TextureSystem / SpriteSystem / AssetStorage catalogs.
// TODO: preload critical bundles (bundle_core) here when CDN is live; currently procedural
// textures and file-based PNG sprites are used as fallback.
import { textureManager, spriteManager, assetStorage } from '../assets/index';
import { loadSafavidAssets } from './game3d/safavidLoader';
import { проверитьИграбельность, можноЗапуститьИгру } from './game3d/playabilityCheck';
void textureManager; void spriteManager; void assetStorage;

/**
 * Отозвал ли сервер сессию.
 *
 * ЧТО ЗДЕСЬ БЫЛО. Любой отказ запроса считался отказом в сессии, и токен
 * стирался в catch без разбора - включая обрыв сети, когда сервер не
 * ответил НИЧЕГО. Сценарий, который это давал: у гостя на секунду пропал
 * интернет (или сервер перезапустился), клиент выкидывал его на экран
 * входа, гость нажимал «Играть за 10 секунд» - и получал НОВЫЙ гостевой
 * аккаунт. Персонаж и весь прогресс выглядели пропавшими, хотя лежали на
 * сервере целы. Именно это и случилось при съёмке скриншотов: вкладка
 * возвращалась к выбору персонажа, а следующий вход гостем заводил нового.
 *
 * Теперь сессию стирает ТОЛЬКО сервер: 401 (нет/просрочен токен) и 403.
 * Остальное - обрыв сети, таймаут, 5xx - сессии не касается: это не отказ
 * в ней, и ждать надо соединения, а не входа заново.
 */
function сессияОтозвана(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 401 || err.status === 403);
}

function isTransientNetworkError(err: unknown): boolean {
  if (err instanceof ApiError) return !сессияОтозвана(err);
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return msg.includes('network') || msg.includes('fetch') || msg.includes('failed to fetch') || msg.includes('timeout');
  }
  return false;
}

function clearOAuthState(): void {
  sessionStorage.removeItem('eos_oauth_provider');
  sessionStorage.removeItem('eos_oauth_linking');
}

async function boot(): Promise<void> {
  // Словарь нужен для перевода интерфейса, но его отсутствие не должно
  // оставлять игрока на пустом экране — тексты останутся как в разметке
  try {
    await loadLocale(detectLocale());
  } catch {
    console.warn('[i18n] failed to load locale, falling back to markup');
  }

  // Загружаем исторические ассеты Сефевидов (одежда, доспехи, оружие из Blender)
  // Чтобы они были готовы к созданию персонажа и входу в мир.
  // Без токена не запускаем вовсе: файлы моделей закрыты auth_request в nginx,
  // и запрос гостя гарантированно кончается 401 — шум в консоли и нулевая
  // польза. Подобравший ассеты вызов при входе в мир и на экране персонажей
  // (SafavidEquipment3D.apply / applyToScene) всё равно повторяет загрузку.
  try {
    if (localStorage.getItem('eos_token')) {
      await loadSafavidAssets();
      console.log('[Safavid] Historical assets loaded');
    } else {
      console.log('[Safavid] Historical assets deferred until login (no token yet)');
    }
  } catch (err) {
    console.warn('[Safavid] Failed to load historical assets, will retry on world entry:', err);
  }

  // Индикатор состояния соединения
  initConnectionIndicator();

  // Проверка играбельности устройства: WebGL, GPU, память, сеть.
  // Если устройство критически слабое — предупреждаем игрока заранее,
  // а не пускаем в мир, где всё будет тормозить.
  const играбельность = проверитьИграбельность();
  console.debug('[Играбельность]', JSON.stringify(играбельность.устройство));
  console.debug('[Играбельность] уровень:', играбельность.уровень, 'оценка:', играбельность.оценка);
  if (играбельность.уровень === 'критично') {
    toast(
      'Устройство может не потянуть игру. ' +
      играбельность.проблемы.join('. ') +
      '. ' +
      играбельность.рекомендации.join('. '),
      'warning',
    );
  } else if (играбельность.уровень === 'предупреждение') {
    toast(
      'Рекомендуем «Низкое» качество графики в настройках. ' +
      играбельность.проблемы.join('. '),
      'info',
    );
  }

  // Экранный режим, громкость и звуки интерфейса — до входа в игру
  applyBootSettings();
  initUiSounds();

  // Музыка на экранах входа/регистрации/персонажей — после первого жеста
  audio.installAuthMusicTrigger();

  // Код приглашения из ссылки ?ref= забираем ДО всего остального: он может
  // прийти к уже вошедшему игроку, и код надо запомнить до восстановления сессии
  captureReferralFromUrl();

  // Обновление страницы во время игры: персонаж уже создан и сессия жива -
  // сразу к персонажам, который сам войдёт в мир. Без проверки сессии
  // выход из игры с последующим F5 приводил сюда с пустым токеном,
  // gotoCharacters молча возвращался, и игрок оставался на пустом экране:
  // ни входа, ни мира (§378).
  const createdChar = localStorage.getItem('created_character');
  if (createdChar && session.token) {
    await gotoCharacters();
    return;
  }

  // Вход ведёт к ВЫБОРУ персонажей (§378): там и список, и серверное
  // создание. Форма создания из параллельной работы персонажа на сервере
  // не создавала вовсе (id генерился Math.random), и сокет отвечал
  // «Character not found» - воронка регистрации была мертва.
  initAuthScreen(() => void gotoCharacters());

  // Провайдер (Google/Facebook) вернул игрока с кодом и state — завершаем вход.
  // Проверяем ДО восстановления сессии: если игрок уже вошёл (например, как
  // гость), код надо обменять, чтобы внешний вход привязался к его же
  // аккаунту, а не завёл второй.
  const returned = await finishOAuthReturn();
  if (returned) return;

  // «Играть за 10 секунд» с лендинга: /game/?guest=1
  //
  // Смысл: между «заинтересовался» и «играет» стоял экран входа с полями
  // почты и пароля. Для нового игрока, который пришёл посмотреть, это
  // был барьер в четыре поля. Ссылка с лендинга ведёт сразу в гостя.
  if (await enterAsGuestFromLink()) return;

  // Есть сохранённая сессия — сразу к персонажам
  if (session.token) {
    try {
      await api.characters(); // проверка, что сессия жива
      await gotoCharacters();
      return;
    } catch (err) {
      // Сеть недоступна — вход стирать нельзя (см. сессияОтозвана).
      // Иначе перезагрузка страницы без связи выкидывала бы игрока из
      // игры, а гостя — в новый аккаунт с пустым списком персонажей.
      if (isTransientNetworkError(err)) {
        showConnectionLost();
        return;
      }
      if (сессияОтозвана(err)) {
        clearAuth();
        showScreen('screen-auth');
        return;
      }
      showConnectionLost();
      return;
    }
  } else {
    showScreen('screen-auth');
  }
}

/**
 * Завершает внешний вход, если провайдер вернул нас с кодом.
 *
 * Провайдеры возвращают игрока на адрес игры с параметрами ?code=…&state=…
 * (Google) либо ?code=… (ВК, state идёт в ответе вместе с ошибкой).
 * Возвращаем true, если вход был и мы ушли к персонажам.
 */
/**
 * Вход гостя по ссылке с лендинга: /game/?guest=1
 *
 * Параметр убирается из адреса сразу: иначе обновление страницы (F5 или
 * тап по адресной строке) завело бы нового гостя и съедало суточный лимит
 * гостей на адрес. Уже вошедшего игрока ссылка не трогает: при сохранённой
 * сессии он и так идёт к персонажам.
 *
 * Возвращает true, если вход состоялся. При неудаче (например, суточный
 * лимит гостей на адрес исчерпан) показываем обычный экран входа с понятной
 * ошибкой: молча упасть на пустой экран нельзя.
 */
async function enterAsGuestFromLink(): Promise<boolean> {
  const url = new URL(window.location.href);
  if (url.searchParams.get('guest') !== '1') return false;

  // Адрес чистим ДО проверки сессии, а не после. Параметр свою работу уже
  // сделал, и держать его дальше незачем: оставленная ссылка — это мина на
  // мине. Игрок, у которого сессия уже есть, уходит к персонажам с
  // «?guest=1» в строке; стоит ему выйти из аккаунта (или истечь токену) и
  // нажать F5 — и он получит нового гостя, вместо того чтобы увидеть
  // экран входа. Нашли это на живом проде, а не в коде.
  url.searchParams.delete('guest');
  window.history.replaceState({}, '', url.toString());

  // Вошедшего игрока не трогаем: он и так идёт к персонажам
  if (session.token) return false;

  try {
    await enterAsGuest();
    await gotoCharacters();
    return true;
  } catch (err) {
    const code = err instanceof ApiError ? err.code : undefined;
    const localized = code ? t(`errors.${code}`) : '';
    showAuthError(localized && localized !== `errors.${code}`
      ? localized
      : ((err as Error).message || t('common.error')));
    showScreen('screen-auth');
    return false;
  }
}

async function finishOAuthReturn(): Promise<boolean> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const denied = url.searchParams.get('error');
  if (!code && !denied) return false;

  // Параметры входа не должны болтаться в адресной строке: иначе игрок
  // обновит страницу и повторит вход с уже сгоревшим state
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  window.history.replaceState({}, '', url.toString());

  if (denied || !code) {
    // Игрок отказался на экране провайдера — это не ошибка, просто молча
    // возвращаем на экран входа
    if (session.token) {
      await gotoCharacters();
      return true;
    }
    showScreen('screen-auth');
    return true;
  }
  if (!state) {
    if (session.token) {
      await gotoCharacters();
      return true;
    }
    showScreen('screen-auth');
    return true;
  }

  // Какой провайдер — определяем по тому, что удалось получить раньше
  const provider = sessionStorage.getItem('eos_oauth_provider') ?? 'google';
  // Привязка отличается от входа: игрок уже вошёл, и выбрасывать его на
  // экран входа при ошибке — бессмысленно. Он должен остаться в игре и
  // увидеть, что произошло.
  const wasLinking = sessionStorage.getItem('eos_oauth_linking') === '1';
  try {
    const { data } = await api.oauthCallback(provider, code, state);
    persistAuth(data.token, data.userId, data.username, false);
    clearOAuthState();
    if (wasLinking) {
      toast(t('link.provider_linked'), 'success');
    }
    await gotoCharacters();
  } catch (err) {
    clearOAuthState();
    if (wasLinking && session.token) {
      // Привязка не удалась, но аккаунт живой: остаёмся в игре и говорим почему
      const code_ = (err as { code?: string }).code;
      const msg = code_ === 'identity_taken'
        ? t('link.identity_taken')
        : ((err as Error).message || t('link.provider_failed'));
      toast(msg, 'error');
      await gotoCharacters();
      return true;
    }
    if (session.token) {
      await gotoCharacters();
      return true;
    }
    // Неверный или просроченный state, отказ провайдера — экран входа
    showScreen('screen-auth');
  }
  return true;
}

/**
 * Нет связи: сказать об этом и НЕ выкидывать на вход.
 *
 * Отдельная функция, потому что молчание тут вредно, а экран входа -
 * тем более: гость на нём нажал бы «Играть за 10 секунд» и получил новый
 * аккаунт, то есть ровно то, от чего мы его отстраховываем. Показываем
 * оверлей потери связи (тот же, что при обрыве в игре): сессия жива,
 * токен на месте, вернётся связь - вернётся игрок.
 */
function showConnectionLost(): void {
  const el = document.getElementById('overlay-lost');
  const reason = document.getElementById('lost-reason');
  if (!el) {
    showScreen('screen-auth');
    return;
  }
  if (reason) reason.textContent = t('conn.lost_hint');
  el.classList.remove('hidden');
  // Кнопка повтора подключается здесь, а не только при входе в мир:
  // до входа оверлей тоже показывается, и без кнопки игрок на нём
  // застревал бы навсегда.
  wireLostRetry();
}

/** Переход к экрану персонажей */
export async function gotoCharacters(): Promise<void> {
  if (!session.token) return;
  try {
    await api.characters(); // проверка, что сессия жива
  } catch (err) {
    // Обрыв связи не отказ в сессии. Раньше здесь стоял безусловный
    // clearAuth(), и гость после секундной потери связи получал новый
    // аккаунт вместо своего - см. сессияОтозвана.
    if (!сессияОтозвана(err)) {
      showConnectionLost();
      return;
    }
    clearAuth();
    clearOAuthState();
    showScreen('screen-auth');
    return;
  }
  // Обновление страницы в мире: сохранённый персонаж входит сразу. id
  // настоящего персонажа - uuidv4 с сервера; в localStorage могли остаться
  // локальные id формы создания (9 символов, Math.random) - с ними сокет
  // отвечал «Character not found» и игрок крутился на одном экране. Такой
  // хвост стирается, и игрок попадает на выбор (§378).
  const createdChar = localStorage.getItem('created_character');
  if (createdChar) {
    try {
      const character = JSON.parse(createdChar);
      if (character && typeof character.id === 'string' &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(character.id)) {
        enterWorld(character);
        return;
      }
    } catch {
      // битый JSON - хвост, подлежащий стиранию
    }
    localStorage.removeItem('created_character');
  }
  // Экран выбора/создания персонажа: список с сервера и серверное создание
  await initCharsScreen((c: Character) => void enterWorld(c));
}

/** Полный выход (из меню мира) */
export function logoutLocal(): void {
  clearAuth();
  clearOAuthState();
  showScreen('screen-auth');
}

void boot();

/**
 * Звуки интерфейса по всему клиенту: щелчок по кнопке, шёпот при
 * наведении, открытие/закрытие панелей. Раньше интерфейс был беззвучным.
 * Вешается один раз глобально — иначе пришлось бы править каждый экран.
 */
function initUiSounds(): void {
  const CLICKABLE = 'button, .btn, .tab, select, input[type="checkbox"], input[type="radio"]';
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement | null)?.closest?.(CLICKABLE)) audio.uiClick();
  });

  let lastHover = 0;
  document.addEventListener('pointerover', (e) => {
    if (!(e.target as HTMLElement | null)?.closest?.('button, .btn, .tab, select')) return;
    const now = performance.now();
    if (now - lastHover < 80) return;   // не тарахтим при быстром движении мыши
    lastHover = now;
    audio.uiHover();
  });

  // Открытие/закрытие любых панелей и меню: следим за классом .hidden,
  // чтобы звук был везде, а не только там, где мы о нём вспомнили.
  const obs = new MutationObserver((records) => {
    // Если элемент переключили несколько раз за кадр, записи схлопываются.
    // Берём ПЕРВУЮ запись элемента: её oldValue — состояние до всех
    // переключений, а текущий класс — состояние после них. Сравнив их,
    // получаем ровно одно «открылось/закрылось» вместо мусора.
    const first = new Map<HTMLElement, MutationRecord>();
    for (const r of records) {
      const el = r.target as HTMLElement;
      if (el.classList && !first.has(el)) first.set(el, r);
    }
    for (const [el, r] of first) {
      const wasHidden = (r.oldValue ?? '').split(/\s+/).includes('hidden');
      const isHidden = el.classList.contains('hidden');
      if (wasHidden === isHidden) continue;
      if (isHidden) audio.uiClose(); else audio.uiOpen();
      // Сюжетная музыка — на время диалога с NPC
      if (el.id === 'panel-dialog') audio.setMusicMood(isHidden ? 'explore' : 'story');
    }
  });
  for (const el of document.querySelectorAll<HTMLElement>('.overlay, .side-panel')) {
    obs.observe(el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }

  // Квест принят/выполнен — короткая фанфара
  window.addEventListener('quest:accepted', () => audio.questDone());
}

/** Экранный режим и громкость — применяются сразу, до входа в мир */
function applyBootSettings(): void {
  const s = getSettings();
  // Полный экран без жеста пользователя браузер не даст — остаёмся в окне
  const mode = (s.display === 'fullscreen' && !document.fullscreenElement) ? 'borderless' : s.display;
  if (mode !== s.display) updateSettings({ display: mode });
  void applyDisplayMode(mode);
  audio.setMusicVolume(s.music);
  audio.setSfxVolume(s.sfx);
  // Пользователь мог выйти из полного экрана клавишей Esc — синхронизируем
  document.addEventListener('fullscreenchange', () => syncDisplayModeWithBrowser());
}
