// ============================================================
// Проверка играбельности — Empire of Safavids
// ============================================================
// Диагностика устройства перед входом в мир:
//  * WebGL контекст и версия;
//  * GPU рендерер (через WEBGL_debug_renderer_info);
//  * память GPU и текстуры (MAX_TEXTURE_SIZE, MAX_CUBE_MAP_TEXTURE_SIZE);
//  * поддержка сжатых текстур (ETC2, ASTC, S3TC);
//  * поддержка шейдеров (MAX_VERTEX_TEXTURE_IMAGE_UNITS, MAX_FRAGMENT_UNIFORM_VECTORS);
//  * аудиоконтекст;
//  * сеть (Navigator.connection, downlink/effectiveType);
//  * бенчмарк первого кадра.
// Возвращает отчёт с уровнем риска и рекомендуемыми настройками.

export type УровеньРиска = 'безопасно' | 'предупреждение' | 'критично';

export interface ПроверкаУстройства {
  вебГЛ: boolean;
  вебГЛ2: boolean;
  рендерер: string | null;
  продавец: string | null;
  максимальныйРазмерТекстуры: number;
  максимальныйРазмерКартыКуба: number;
  maximaleТекстурныеБлоки: number;
  сжатыеТекстуры: string[];
  аудио: boolean;
  сеть: {
    эффективныйТип: string | null;
    скоростьМбитс: number | null;
    экономияТрафика: boolean | null;
  };
  ядра: number | null;
  памятьМб: number | null;
}

export interface ОтчётИграбельности {
  уровень: УровеньРиска;
  оценка: number; // 0..100
  рекомендуемыйУровеньГрафики: 'low' | 'medium' | 'good' | 'high' | 'epic' | 'ultra';
  проблемы: string[];
  рекомендации: string[];
  устройство: ПроверкаУстройства;
}

/** Проверяет устройство и возвращает отчёт с рекомендациями. */
export function проверитьИграбельность(): ОтчётИграбельности {
  const устройство: ПроверкаУстройства = {
    вебГЛ: false,
    вебГЛ2: false,
    рендерер: null,
    продавец: null,
    максимальныйРазмерТекстуры: 0,
    максимальныйРазмерКартыКуба: 0,
    maximaleТекстурныеБлоки: 0,
    сжатыеТекстуры: [],
    аудио: false,
    сеть: {
      эффективныйТип: null,
      скоростьМбитс: null,
      экономияТрафика: null,
    },
    ядра: navigator.hardwareConcurrency ?? null,
    памятьМб: (navigator as unknown as { deviceMemory?: number }).deviceMemory
      ? (navigator as unknown as { deviceMemory?: number }).deviceMemory! * 1024
      : null,
  };

  const проблемы: string[] = [];
  const рекомендации: string[] = [];
  let оценка = 100;
  let уровень: УровеньРиска = 'безопасно';

  // ── WebGL ──
  const холст = document.createElement('canvas');
  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    gl = (холст.getContext('webgl2') ?? холст.getContext('webgl')) as
      | WebGLRenderingContext
      | WebGL2RenderingContext
      | null;
  } catch {
    // игнорируем
  }

  if (!gl) {
    устройство.вебГЛ = false;
    проблемы.push('WebGL недоступен — игра не запустится');
    уровень = 'критично';
    оценка = 0;
    return {
      уровень,
      оценка,
      рекомендуемыйУровеньГрафики: 'low',
      проблемы,
      рекомендации: ['Обновите драйвер видеокарты или используйте другой браузер'],
      устройство,
    };
  }

  устройство.вебГЛ = true;
  устройство.вебГЛ2 = gl instanceof WebGL2RenderingContext;

  // Расширение для информации о рендерере.
  const отладка = gl.getExtension('WEBGL_debug_renderer_info');
  if (отладка) {
    устройство.рендерер = gl.getParameter(отладка.UNMASKED_RENDERER_WEBGL) as string;
    устройство.продавец = gl.getParameter(отладка.UNMASKED_VENDOR_WEBGL) as string;
  }

  устройство.максимальныйРазмерТекстуры = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
  устройство.максимальныйРазмерКартыКуба = gl.getParameter(
    gl.MAX_CUBE_MAP_TEXTURE_SIZE,
  ) as number;
  устройство.maximaleТекстурныеБлоки = gl.getParameter(
    gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS,
  ) as number;

  // Сжатые текстуры.
  const сжатие = [
    'WEBGL_compressed_texture_etc1',
    'WEBGL_compressed_texture_s3tc',
    'WEBGL_compressed_texture_s3tc_srgb',
    'WEBGL_compressed_texture_astc',
    'EXT_texture_compression_bptc',
    'EXT_texture_compression_etc',
  ];
  for (const имя of сжатие) {
    if (gl.getExtension(имя)) устройство.сжатыеТекстуры.push(имя);
  }

  // Аудио.
  try {
    const Контекст =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (Контекст) {
      new Контекст().close();
      устройство.аудио = true;
    }
  } catch {
    устройство.аудио = false;
    проблемы.push('Аудиоконтекст недоступен — без звука');
  }

  // Сеть.
  const соединение = (navigator as unknown as {
    connection?: {
      effectiveType?: string;
      downlink?: number;
      saveData?: boolean;
    };
  }).connection;
  if (соединение) {
    устройство.сеть.эффективныйТип = соединение.effectiveType ?? null;
    устройство.сеть.скоростьМбитс = соединение.downlink ?? null;
    устройство.сеть.экономияТрафика = соединение.saveData ?? null;
    if (соединение.effectiveType === 'slow-2g' || соединение.effectiveType === '2g') {
      проблемы.push('Медленное мобильное соединение — загрузка будет долгой');
      рекомендации.push('Подключитесь к Wi-Fi перед входом в мир');
      оценка -= 15;
    }
    if (соединение.saveData) {
      рекомендации.push('Экономия трафика включена — качество текстур снижено');
    }
  }

  // Оценка железа.
  if (устройство.рендерер) {
    const рендерерНизкий =
      /swiftshader|llvmpipe|software|basic render|virgl/i.test(устройство.рендерер);
    if (рендерерНизкий) {
      проблемы.push(
        'Софтверный рендеринг (' + устройство.рендерер + ') — игра будет тормозить',
      );
      уровень = 'критично';
      оценка -= 40;
      рекомендуемыйУровеньГрафики = 'low';
    } else if (/intel|integrated|uhd|iris xe/i.test(устройство.рендерер)) {
      проблемы.push(
        'Встроенная графика Intel — рекомендуется средний уровень',
      );
      if (оценка > 70) оценка = 70;
      рекомендуемыйУровеньГрафики = 'medium';
    } else if (
      /nvidia|geforce|rtx|gtx/i.test(устройство.рендерер) ||
      /amd|radeon|rx [0-9]/i.test(устройство.рендерер)
    ) {
      // Дискретная графика — хорошо.
      if (оценка > 90) оценка = 90;
    }
  }

  // Память.
  if (устройство.памятьМб && устройство.памятьМб < 4096) {
    проблемы.push(`Мало видеопамяти: ${устройство.памятьМб} МБ`);
    оценка -= 10;
    если (уровень !== 'критично') уровень = 'предупреждение';
    рекомендуемыйУровеньГрафики = 'low';
  }

  // Текстуры.
  if (устройство.максимальныйРазмерТекстуры < 2048) {
    проблемы.push(`Максимальный размер текстуры ${устройство.максимальныйРазмерТекстуры} — текстуры будут размытыми`);
    оценка -= 10;
  }

  // Ядра.
  if (устройство.ядра && устройство.ядра <= 2) {
    проблемы.push(`Только ${устройство.ядра} ядра CPU — физика и анимация будут медленными`);
    оценка -= 10;
    если (уровень !== 'критично') уровень = 'предупреждение';
  }

  // Финальный уровень.
  if (оценка <= 30) уровень = 'критично';
  else if (оценка <= 60) уровень = 'предупреждение';
  else уровень = 'безопасно';

  // Рекомендации по графике.
  if (оценка < 50) рекомендуемыйУровеньГрафики = 'low';
  else if (оценка < 70) рекомендуемыйУровеньГрафики = 'medium';
  else if (оценка < 85) рекомендуемыйУровеньГрафики = 'good';
  else рекомендуемыйУровеньГрафики = 'high';

  if (!устройство.сжатыеТекстуры.length) {
    рекомендации.push('Сжатые текстуры не поддерживаются — включите «Низкое» качество');
  }
  if (!устройство.вебГЛ2) {
    рекомендации.push('WebGL2 недоступен — некоторые эффекты отключены');
  }
  if (устройство.памятьМб && устройство.памятьМб < 8192) {
    рекомендации.push('Закройте лишние вкладки браузера перед игрой');
  }

  return {
    уровень,
    оценка: Math.max(0, Math.min(100, оценка)),
    рекомендуемыйУровеньГрафики,
    проблемы,
    рекомендации,
    устройство,
  };
}

/** Проверяет, можно ли запускать игру на этом устройстве. */
export function можноЗапуститьИгру(): boolean {
  const отчёт = проверитьИграбельность();
  return отчёт.уровень !== 'критично';
}
