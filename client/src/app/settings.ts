// ============================================================
// Настройки игры — Empire of Safavids
// ============================================================
// Единое хранилище настроек (localStorage) и их применение:
//  * экранный режим — полный экран / без рамок / с рамкой;
//  * качество графики — 6 уровней от «слабой» до «ультра»;
//  * громкость музыки и эффектов, подсказки, мини-карта, туман.
// Панель настроек (#overlay-settings) читает и пишет сюда, движок
// получает изменения через подписку onSettingsChange().

export type GraphicsLevel = 'minimum' | 'low' | 'medium' | 'high' | 'very-high' | 'ultra';
export type DisplayMode = 'fullscreen' | 'borderless' | 'windowed';

/** От слабого к мощному — ровно в этом порядке идут пункты в меню */
export const GRAPHICS_LEVELS: GraphicsLevel[] = ['minimum', 'low', 'medium', 'high', 'very-high', 'ultra'];
export const DISPLAY_MODES: DisplayMode[] = ['fullscreen', 'borderless', 'windowed'];

export interface GameSettings {
  graphics: GraphicsLevel;
  display: DisplayMode;
  /** Громкость музыки, 0..100 */
  music: number;
  /** Громкость эффектов и эмбиента, 0..100 */
  sfx: number;
  hints: boolean;
  minimap: boolean;
  fog: boolean;
  /**
   * Автобой: игрок выбирает сам, вручную или автоматом.
   *
   * По умолчанию ВЫКЛЮЧЕН, и это не упущение: автобой без переключателя
   * лишает игрока контроля над боем. Выключатель лежит в настройках и в
   * постоянном ряду кнопок, а не спрятан.
   */
  autobattle: boolean;
  cameraSensitivity: number;
  cameraInvertY: boolean;
  cameraDistance: number;
  cameraRotationSpeed: number;
  cameraSmoothing: boolean;
  cameraAutoObstacle: boolean;
  /** Настройки графики */
  gfxResolution: number; // 50–100%
  gfxShadows: 'off' | 'low' | 'high';
  gfxDrawDistance: 'near' | 'medium' | 'far';
  gfxTextures: 'low' | 'medium' | 'high';
  gfxParticles: 'off' | 'low' | 'high';
  gfxMsaa: 'off' | 'on';
  gfxFpsLimit: 'unlimited' | '30' | '60';
}

/** Что реально меняет уровень графики в 3D-движке */
export interface GraphicsProfile {
  /** Множитель к devicePixelRatio: <1 — сжатый кадр (быстро), >1 — суперсэмплинг (красиво) */
  pixelScale: number;
  shadows: boolean;
  shadowMapSize: number;
  /** Дальность прорисовки (far тумана), метры */
  fogFar: number;
  /** Доля частиц погоды, 0..1 */
  weather: number;
  /** Screen-space ambient occlusion: контактные тени и глубина */
  ssao: boolean;
  /** Screen-space reflections: отражения в воде, мокром камне, металле, стекле */
  ssr: boolean;
  /** Bloom: свечение ярких источников (факелы, окна, магия, солнце) */
  bloom: boolean;
}

// Шесть уровней: каждый следующий заметно дороже, но и заметно красивее.
// Мягкие тени (PCFSoftShadowMap) включены во всех уровнях с тенями: кромка
// перестаёт быть ступенькой. Разница уровней идёт по разрешению кадра,
// размеру карты теней и дальности.
// Прежний комментарий здесь утверждал, что мягких теней в Three.js нет.
// Это было правдой когда-то; в 0.186 константа на месте. Запись стоила
// проекту мягких теней, поэтому проверка shadowQuality сторожит её возврат.
const PROFILES: Record<GraphicsLevel, GraphicsProfile> = {
  minimum: { pixelScale: 0.6,  shadows: false, shadowMapSize: 512,  fogFar: 240, weather: 0.30, ssao: false, ssr: false, bloom: false },
  low:     { pixelScale: 0.8,  shadows: true,  shadowMapSize: 1024, fogFar: 340, weather: 0.55, ssao: false, ssr: false, bloom: false },
  medium:  { pixelScale: 1.0,  shadows: true,  shadowMapSize: 1024, fogFar: 440, weather: 0.75, ssao: true,  ssr: false, bloom: false },
  high:    { pixelScale: 1.2,  shadows: true,  shadowMapSize: 2048, fogFar: 560, weather: 1.00, ssao: true,  ssr: true,  bloom: true },
  'very-high': { pixelScale: 1.45, shadows: true,  shadowMapSize: 2048, fogFar: 700, weather: 1.00, ssao: true,  ssr: true,  bloom: true },
  ultra:   { pixelScale: 1.75, shadows: true,  shadowMapSize: 4096, fogFar: 850, weather: 1.00, ssao: true,  ssr: true,  bloom: true },
};

const KEY = 'eos_settings_v1';

export const DEFAULTS: GameSettings = {
  // Фактический заводской уровень выдаёт defaultGraphics() (адаптивный);
  // значение здесь — только для полноты типа.
  graphics: 'good',
  display: 'borderless',
  music: 50,
  sfx: 70,
  hints: true,
  minimap: true,
  fog: true,
  autobattle: false,
  cameraSensitivity: 50,
  cameraInvertY: false,
  cameraDistance: 50,
  cameraRotationSpeed: 50,
  cameraSmoothing: true,
  cameraAutoObstacle: true,
  gfxResolution: 100,
  gfxShadows: 'high',
  gfxDrawDistance: 'far',
  gfxTextures: 'high',
  gfxParticles: 'high',
  gfxMsaa: 'on',
  gfxFpsLimit: '60',
};

// Заводская графика — АДАПТИВНАЯ, а не один «high» на всех.
//
// ЧТО БЫЛО. Уровень по умолчанию был зашит 'high': SSR + bloom + тени
// 2048 + pixelScale 1.2 у каждого нового игрока. 7.11.2026 владелец вошёл
// в мир и не смог играть: замер на живом входе показал первый кадр
// композера 27.5 секунд ОДНИМ синхронным таском, после чего поток не
// брал новых задач — SSR-пайплайн не оставлял окну шанса ни на одном
// кадре. Игрок видел «тормозит, невозможно сдвинуться».
//
// КАК ТЕПЕРЬ. Детект железа один раз за сессию: софтверный GL
// (SwiftShader, llvmpipe) не тянет даже средний пайплайн — ему 'low';
// до четырёх ядер — 'medium'; остальным — 'good': тени и SSAO на месте,
// а SSR и bloom игрок включает сам, когда убедится, что его машина их
// тянет. Сохранённые настройки уважаются: детект работает только для
// тех, кто ещё не выбирал уровень руками.
let заводскаяГрафика: GraphicsLevel | null = null;
function defaultGraphics(): GraphicsLevel {
  if (заводскаяГрафика) return заводскаяГрафика;
  let level: GraphicsLevel = 'good';
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|software|basic render/i.test(renderer)) level = 'low';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    if (level === 'good' && (navigator.hardwareConcurrency ?? 8) <= 4) level = 'medium';
  } catch {
    // Детект не удался — остаёмся на консервативном 'good': игра должна
    // запуститься у всех, красоту добирают в настройках.
  }
  заводскаяГрафика = level;
  return level;
}

function isGraphics(v: unknown): v is GraphicsLevel {
  return typeof v === 'string' && (GRAPHICS_LEVELS as string[]).includes(v);
}
function isDisplay(v: unknown): v is DisplayMode {
  return typeof v === 'string' && (DISPLAY_MODES as string[]).includes(v);
}
function pct(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
}

let cached: GameSettings | null = null;
const listeners = new Set<(s: GameSettings) => void>();

/** Прочитать настройки (кэшируются; повреждённый localStorage откатывается к заводским) */
export function getSettings(): GameSettings {
  if (cached) return cached;
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
  } catch {
    raw = {};
  }
  cached = {
    graphics: isGraphics(raw.graphics) ? raw.graphics : defaultGraphics(),
    display: isDisplay(raw.display) ? raw.display : DEFAULTS.display,
    music: pct(raw.music, DEFAULTS.music),
    sfx: pct(raw.sfx, DEFAULTS.sfx),
    hints: typeof raw.hints === 'boolean' ? raw.hints : DEFAULTS.hints,
    minimap: typeof raw.minimap === 'boolean' ? raw.minimap : DEFAULTS.minimap,
    fog: typeof raw.fog === 'boolean' ? raw.fog : DEFAULTS.fog,
    // Отсутствие поля у старых игроков - это «не включал», а не «включил».
    // Читать default тут нельзя: DEFAULT был бы true, и у всех, кто играл до
    // появления автобоя, он включился бы сам при первом же входе.
    autobattle: typeof raw.autobattle === 'boolean' ? raw.autobattle : false,
    cameraSensitivity: pct(raw.cameraSensitivity, DEFAULTS.cameraSensitivity),
    cameraInvertY: typeof raw.cameraInvertY === 'boolean' ? raw.cameraInvertY : DEFAULTS.cameraInvertY,
    cameraDistance: pct(raw.cameraDistance, DEFAULTS.cameraDistance),
    cameraRotationSpeed: pct(raw.cameraRotationSpeed, DEFAULTS.cameraRotationSpeed),
    cameraSmoothing: typeof raw.cameraSmoothing === 'boolean' ? raw.cameraSmoothing : DEFAULTS.cameraSmoothing,
    cameraAutoObstacle: typeof raw.cameraAutoObstacle === 'boolean' ? raw.cameraAutoObstacle : DEFAULTS.cameraAutoObstacle,
    gfxResolution: pct(raw.gfxResolution, DEFAULTS.gfxResolution),
    gfxShadows: (['off','low','high'] as const).includes(raw.gfxShadows as any) ? raw.gfxShadows as any : DEFAULTS.gfxShadows,
    gfxDrawDistance: (['near','medium','far'] as const).includes(raw.gfxDrawDistance as any) ? raw.gfxDrawDistance as any : DEFAULTS.gfxDrawDistance,
    gfxTextures: (['low','medium','high'] as const).includes(raw.gfxTextures as any) ? raw.gfxTextures as any : DEFAULTS.gfxTextures,
    gfxParticles: (['off','low','high'] as const).includes(raw.gfxParticles as any) ? raw.gfxParticles as any : DEFAULTS.gfxParticles,
    gfxMsaa: (['off','on'] as const).includes(raw.gfxMsaa as any) ? raw.gfxMsaa as any : DEFAULTS.gfxMsaa,
    gfxFpsLimit: (['unlimited','30','60'] as const).includes(raw.gfxFpsLimit as any) ? raw.gfxFpsLimit as any : DEFAULTS.gfxFpsLimit,
  };
  return cached;
}

/** Изменить часть настроек, сохранить и уведомить подписчиков */
export function updateSettings(patch: Partial<GameSettings>): GameSettings {
  const next = { ...getSettings(), ...patch };
  cached = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch { /* приватный режим — просто не сохраняем */ }
  for (const fn of listeners) fn(next);
  return next;
}

/** Подписка на изменения (возвращает отписку) */
export function onSettingsChange(fn: (s: GameSettings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Профиль качества для уровня (fallback — «высокое») */
export function graphicsProfile(level: GraphicsLevel): GraphicsProfile {
  return PROFILES[level] ?? PROFILES.high;
}

// ── Экранный режим ───────────────────────────────────────────
// Полный экран — настоящий Fullscreen API (исчезает панель браузера).
// «Без рамок» — игра ровно на всё окно браузера (inset: 0).
// «С рамкой» — вокруг игры видимая рамка и поля (как старое окно).
// Рамкой САМОГО окна браузера страница управлять не может — это
// запрещено браузерами, поэтому все три режима живут внутри страницы.

export async function applyDisplayMode(mode: DisplayMode): Promise<void> {
  document.body.dataset.display = mode;
  const wantFullscreen = mode === 'fullscreen';
  try {
    if (wantFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else if (!wantFullscreen && document.fullscreenElement) {
      await document.exitFullscreen();
    }
  } catch {
    // Браузер мог отказать (например, без жеста пользователя) — остаёмся в окне
  }
}

/** Пользователь мог выйти из полного экрана клавишей Esc — синхронизируем состояние */
export function syncDisplayModeWithBrowser(): void {
  const s = getSettings();
  if (s.display === 'fullscreen' && !document.fullscreenElement) {
    updateSettings({ display: 'borderless' });
    void applyDisplayMode('borderless');
  }
}
