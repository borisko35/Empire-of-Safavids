// ============================================================
// Оптимизация загрузки — Empire of Safavids
// ============================================================
// Управляет загрузкой ресурсов игры:
//  * приоритетная загрузка критических ресурсов (шрифты, базовые текстуры, карта);
//  * отложенная загрузка некритичных (декор, модели NPC, звуки);
//  * кэш ресурсов в IndexedDB (повторный вход — из кэша);
//  * прогресс-бар с точными процентами;
//  * отмена загрузки при выходе из мира.
// Интегрируется с существующим showLoading/markLoading в world.ts.

type Прогресс = (процент: number, этап: string) => void;

const КЭШ_ИМЯ = 'eos-assets-cache';
const КЭШ_ВЕРСИЯ = 1;

/** Описание одного ресурса для загрузки. */
export interface РесурсЗагрузки {
  /** Уникальный ключ ресурса */
  ключ: string;
  /** URL файла */
  url: string;
  /** Тип: изображение / модель / звук / текст */
  тип: 'изображение' | 'модель' | 'звук' | 'текст';
  /** Приоритет: чем ниже, тем раньше грузится */
  приоритет: number;
  /** Критический — без него игра не запускается */
  критический: boolean;
  /** Размер в байтах (для оценки времени) */
  размер?: number;
}

/** Статус загрузки ресурса. */
type Статус = 'очередь' | 'загружается' | 'загружен' | 'ошибка' | 'изКэша';

interface СостояниеРесурса {
  статус: Статус;
  загружено: number;
  всего: number;
  данные: unknown;
}

/** Кэш загруженных ресурсов в IndexedDB. */
interface КэшЗаписьРесурса {
  ключ: string;
  url: string;
  тип: string;
  данные: string; // base64 или текст
  время: number;
}

/** Система оптимизации загрузки. */
export class ОптимизаторЗагрузки {
  private очередь: РесурсЗагрузки[] = [];
  private состояния = new Map<string, СостояниеРесурса>();
  private загруженоРесурсов = 0;
  private всегоРесурсов = 0;
  private база: IDBDatabase | null = null;
  private отменено = false;

  /**
   * Инициализирует кэш IndexedDB. Никогда не «зависает»: при onblocked,
   * ошибке или таймауте просто остаёмся без кэша.
   */
  async init(): Promise<void> {
    if (typeof indexedDB === 'undefined') {
      this.база = null;
      return;
    }
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = (db: IDBDatabase | null): void => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.база = db;
        resolve();
      };
      const timer = setTimeout(() => finish(null), 2000);
      try {
        const запрос = indexedDB.open(КЭШ_ИМЯ, КЭШ_ВЕРСИЯ);
        запрос.onupgradeneeded = () => {
          const база = запрос.result;
          if (!база.objectStoreNames.contains('ресурсы')) {
            база.createObjectStore('ресурсы', { keyPath: 'ключ' });
          }
        };
        запрос.onsuccess = () => {
          if (done) {
            запрос.result.close();
            return;
          }
          finish(запрос.result);
        };
        запрос.onerror = () => finish(null);
        запрос.onblocked = () => finish(null);
      } catch {
        finish(null);
      }
    });
  }

  /** Добавляет ресурс в очередь загрузки. */
  добавить(ресурс: РесурсЗагрузки): void {
    this.очередь.push(ресурс);
    this.состояния.set(ресурс.ключ, {
      статус: 'очередь',
      загружено: 0,
      всего: 0,
      данные: null,
    });
    this.всегоРесурсов++;
  }

  /** Добавляет пакет ресурсов. */
  добавитьПакет(ресурсы: РесурсЗагрузки[]): void {
    for (const р of ресурсы) this.добавить(р);
  }

  /** Запускает загрузку всех ресурсов в порядке приоритета. */
  async загрузить(
    наПрогресс?: Прогресс,
  ): Promise<{ ошибки: string[]; загружено: number; всего: number }> {
    const ошибки: string[] = [];
    this.отменено = false;

    // Сортируем по приоритету (чем ниже, тем раньше).
    this.очередь.sort((a, b) => a.приоритет - b.приоритет);

    const база = await this.открытьБазу();

    for (const ресурс of this.очередь) {
      if (this.отменено) break;

      const состояние = this.состояния.get(ресурс.ключ);
      if (!состояние) continue;
      состояние.статус = 'загружается';

      try {
        // Пробуем кэш.
        const изКэша = await this.прочитатьИзКэша(база, ресурс.ключ);
        if (изКэша) {
          состояние.данные = изКэша;
          состояние.статус = 'изКэша';
          состояние.загружено = состояние.всего = 1;
          this.загруженоРесурсов++;
          if (наПрогресс) {
            наПрогресс(
              Math.round((this.загруженоРесурсов / this.всегоРесурсов) * 100),
              ресурс.ключ,
            );
          }
          continue;
        }

        // Загружаем из сети.
        const данные = await this.скачатьРесурс(ресурс, состояние);
        состояние.данные = данные;
        состояние.статус = 'загружен';
        this.загруженоРесурсов++;

        // Сохраняем в кэш (критичные ресурсы — всегда, некритичные — если есть место).
        if (ресурс.критический && база) {
          await this.записатьВКэш(база, ресурс, данные);
        }

        if (наПрогресс) {
          наПрогресс(
            Math.round((this.загруженоРесурсов / this.всегоРесурсов) * 100),
            ресурс.ключ,
          );
        }
      } catch (err) {
        состояние.статус = 'ошибка';
        const сообщение =
          ресурс.ключ + ': ' + (err instanceof Error ? err.message : String(err));
        ошибки.push(сообщение);
        console.warn('[Загрузка] ' + сообщение);

        if (ресурс.критический) {
          // Критический ресурс не загрузился — игра не может запуститься.
          throw new Error('Критический ресурс не загружен: ' + ресурс.ключ);
        }
      }
    }

    return {
      ошибки,
      загружено: this.загруженоРесурсов,
      всего: this.всегоРесурсов,
    };
  }

  /** Отменяет загрузку (выход из мира). */
  отменить(): void {
    this.отменено = true;
  }

  /** Получить загруженные данные ресурса по ключу. */
  получить<Т = unknown>(ключ: string): Т | null {
    const состояние = this.состояния.get(ключ);
    if (!состояние || (состояние.статус !== 'загружен' && состояние.статус !== 'изКэша')) {
      return null;
    }
    return состояние.данные as Т;
  }

  /** Проверяет, загружен ли ресурс. */
  загружен(ключ: string): boolean {
    const состояние = this.состояния.get(ключ);
    return !!(
      состояние &&
      (состояние.статус === 'загружен' || состояние.статус === 'изКэша')
    );
  }

  /** Очистить все состояния (перезапуск загрузки). */
  сбросить(): void {
    this.очередь = [];
    this.состояния.clear();
    this.загруженоРесурсов = 0;
    this.всегоРесурсов = 0;
    this.отменено = false;
  }

  dispose(): void {
    this.база?.close();
    this.база = null;
  }

  // ── Внутреннее ──────────────────────────────────────────

  private открытьБазу(): Promise<IDBDatabase | null> {
    if (!this.база) return Promise.resolve(null);
    return Promise.resolve(this.база);
  }

  private прочитатьИзКэша(
    база: IDBDatabase | null,
    ключ: string,
  ): Promise<unknown | null> {
    if (!база) return Promise.resolve(null);
    return new Promise((resolve) => {
      const транзакция = база.transaction('ресурсы', 'readonly');
      const хранилище = транзакция.objectStore('ресурсы');
      const гет = хранилище.get(ключ);
      гет.onsuccess = () => {
        const запись = гет.result as КэшЗаписьРесурса | undefined;
        resolve(запись ? JSON.parse(запись.данные) : null);
      };
      гет.onerror = () => resolve(null);
    });
  }

  private записатьВКэш(
    база: IDBDatabase,
    ресурс: РесурсЗагрузки,
    данные: unknown,
  ): Promise<void> {
    return new Promise((resolve) => {
      try {
        const транзакция = база.transaction('ресурсы', 'readwrite');
        const хранилище = транзакция.objectStore('ресурсы');
        хранилище.put({
          ключ: ресурс.ключ,
          url: ресурс.url,
          тип: ресурс.тип,
          данные: JSON.stringify(данные),
          время: Date.now(),
        });
        транзакция.oncomplete = () => resolve();
        транзакция.onerror = () => resolve();
        транзакция.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  private async скачатьРесурс(
    ресурс: РесурсЗагрузки,
    состояние: СостояниеРесурса,
  ): Promise<unknown> {
    const ответ = await fetch(ресурс.url);
    if (!ответ.ok) throw new Error('HTTP ' + ответ.status);

    состояние.всего = Number(ответ.headers.get('content-length')) || 0;

    switch (ресурс.тип) {
      case 'изображение': {
        const blob = await ответ.blob();
        return new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          const объектUrl = URL.createObjectURL(blob);
          img.onload = () => {
            URL.revokeObjectURL(объектUrl);
            resolve(img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(объектUrl);
            reject(new Error('Ошибка декодирования изображения'));
          };
          img.src = объектUrl;
        });
      }
      case 'модель': {
        // GLB/GLTF возвращаем как массив байт; парсинг делает вызывающий код.
        return ответ.arrayBuffer();
      }
      case 'звук': {
        return ответ.arrayBuffer();
      }
      case 'текст': {
        return ответ.text();
      }
      default:
        return ответ.text();
    }
  }
}

// Экспорт синглтона
export const оптимизаторЗагрузки = new ОптимизаторЗагрузки();
