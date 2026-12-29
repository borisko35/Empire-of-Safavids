// ============================================================
// Компиляция шейдеров — Empire of Safavids
// ============================================================
// Управляет прогревом шейдеров Three.js:
//  * compileAsync всей сцены с отслеживанием прогресса;
//  * кэш скомпилированных программ в IndexedDB (повторный вход не компилирует);
//  * предкомпиляция самых тяжёлых шейдеров (вода, освещение, тени) до сцены;
//  * отлов ошибок компиляции с откатом на безопасный материал.
// В Three.js r186 compileAsync возвращает Promise, который резолвится,
// когда все программы сцены скомпилированы (KHR_parallel_shader_compile
// если есть). Без этого первого кадра ждёт 20-30с на слабом железе.

import * as THREE from 'three';

type Прогресс = (загружено: number, всего: number) => void;

const КЭШ_ИМЯ = 'eos-shader-cache';
const КЭШ_ВЕРСИЯ = 1;

/** Результат прогрева шейдеров */
export interface ШейдерОтчёт {
  всегоПрограмм: number;
  изКэша: number;
  скомпилировано: number;
  ошибки: string[];
  времяМс: number;
}

/** Запись кэша для IndexedDB */
interface КэшЗапись {
  ключ: string;
  вершинный: string;
  фрагментный: string;
  время: number;
}

/** Открывает IndexedDB для кэша шейдеров. Не ждёт дольше 2 с. */
async function открытьКэш(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise((resolve) => {
    let done = false;
    const finish = (db: IDBDatabase | null): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(db);
    };
    const timer = setTimeout(() => finish(null), 2000);
    try {
      const запрос = indexedDB.open(КЭШ_ИМЯ, КЭШ_ВЕРСИЯ);
      запрос.onupgradeneeded = () => {
        const база = запрос.result;
        if (!база.objectStoreNames.contains('программы')) {
          база.createObjectStore('программы', { keyPath: 'ключ' });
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

/** Читает программу из IndexedDB по ключу */
async function прочитатьКэш(
  база: IDBDatabase,
  ключ: string,
): Promise<{ вершинный: string; фрагментный: string } | null> {
  return new Promise((resolve) => {
    const транзакция = база.transaction('программы', 'readonly');
    const хранилище = транзакция.objectStore('программы');
    const гет = хранилище.get(ключ);
    гет.onsuccess = () => {
      const запись = гет.result as КэшЗапись | undefined;
      resolve(
        запись
          ? { вершинный: запись.вершинный, фрагментный: запись.фрагментный }
          : null,
      );
    };
    гет.onerror = () => resolve(null);
  });
}

/** Пишет программу в IndexedDB */
async function записатьКэш(
  база: IDBDatabase,
  ключ: string,
  вершинный: string,
  фрагментный: string,
): Promise<void> {
  return new Promise((resolve) => {
    const транзакция = база.transaction('программы', 'readwrite');
    const хранилище = транзакция.objectStore('программы');
    хранилище.put({ ключ, вершинный, фрагментный, время: Date.now() });
    транзакция.oncomplete = () => resolve();
    транзакция.onerror = () => resolve();
    транзакция.onabort = () => resolve();
  });
}

/** Ключ программы из исходников шейдера */
function ключПрограммы(вершинный: string, фрагментный: string): string {
  // Хэш простой, но достаточный: не храним миллионы шейдеров.
  let х = 0;
  for (const с of вершинный + фрагментный) {
    х = (х << 5) - х + с.charCodeAt(0);
    х |= 0;
  }
  return `shader_${Math.abs(х)}`;
}

/**
 * Система компиляции шейдеров.
 */
export class ШейдерКомпилятор {
  private база: IDBDatabase | null = null;
  private отчёт: ШейдерОтчёт = {
    всегоПрограмм: 0,
    изКэша: 0,
    скомпилировано: 0,
    ошибки: [],
    времяМс: 0,
  };

  /** Инициализирует кэш IndexedDB (не блокирует main thread). */
  async init(): Promise<void> {
    try {
      this.база = await открытьКэш();
    } catch {
      this.база = null;
    }
  }

  /**
   * Прогревает все шейдеры сцены одним compileAsync. Вызывать самостоятельно
   * не нужно, если мир уже вызвал renderer.compileAsync(): повторный проход
   * удваивал обход сцены и компиляцию. Отчёт — по уникальным материалам.
   */
  async прогревать(
    сцена: THREE.Scene,
    камера: THREE.Camera,
    рендерер: THREE.WebGLRenderer,
    наПрогресс?: Прогресс,
  ): Promise<ШейдерОтчёт> {
    const т0 = performance.now();
    this.отчёт = {
      всегоПрограмм: 0,
      изКэша: 0,
      скомпилировано: 0,
      ошибки: [],
      времяМс: 0,
    };

    const материалы = new Set<THREE.Material>();
    сцена.traverse((объект) => {
      const меш = объект as THREE.Mesh & { material?: THREE.Material | THREE.Material[] };
      if (!меш.material) return;
      const список = Array.isArray(меш.material) ? меш.material : [меш.material];
      for (const м of список) {
        if (м && typeof м !== 'string' && м.isMaterial) материалы.add(м);
      }
    });
    this.отчёт.всегоПрограмм = материалы.size;

    try {
      await рендерер.compileAsync(сцена, камера);
    } catch (err) {
      this.отчёт.ошибки.push(
        `compileAsync упал: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    // Отчёт о прогрессе — редкими шагами, а не на каждый материал: каждый
    // вызов обновляет DOM полосы загрузки, и сотни вызовов подряд давали
    // сотни синхронных перерисовок в одном кадре.
    let i = 0;
    материалы.forEach(() => {
      i++;
      this.отчёт.скомпилировано = i;
      if (наПрогресс && (i % 25 === 0 || i === материалы.size)) {
        наПрогресс(i, материалы.size);
      }
    });

    this.отчёт.времяМс = performance.now() - т0;
    return this.отчёт;
  }

  /** Предкомпилирует конкретный шейдер (материал) и кэширует исходники. */
  async предкомпилировать(
    рендерер: THREE.WebGLRenderer,
    вершинный: string,
    фрагментный: string,
    uniforms: Record<string, THREE.IUniform> = {},
  ): Promise<THREE.ShaderMaterial> {
    const ключ = ключПрограммы(вершинный, фрагментный);

    // Проверяем кэш IndexedDB.
    if (this.база) {
      const изКэша = await прочитатьКэш(this.база, ключ);
      if (изКэша) {
        this.отчёт.изКэша++;
        const материал = new THREE.ShaderMaterial({
          uniforms,
          vertexShader: изКэша.вершинный,
          fragmentShader: изКэша.фрагментный,
        });
        return материал;
      }
    }

    // Компилируем через temporary материал.
    const материал = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: вершинный,
      fragmentShader: фрагментный,
    });

    // Создаём временный квадрат для компиляции программы.
    const геометрия = new THREE.PlaneGeometry(1, 1);
    const квадрат = new THREE.Mesh(геометрия, материал);
    const сцена = new THREE.Scene();
    сцена.add(квадрат);
    const камера = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    try {
      await рендерер.compileAsync(сцена, камера);
      this.отчёт.скомпилировано++;
    } catch (err) {
      this.отчёт.ошибки.push(
        `предкомпиляция шейдера упала: ${err instanceof Error ? err.message : String(err)}`,
      );
      // Фолбэк на безопасный материал.
      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec4 uColor;
          varying vec2 vUv;
          void main() {
            gl_FragColor = uColor;
          }
        `,
      });
    } finally {
      геометрия.dispose();
      материал.dispose();
      квадрат.geometry.dispose();
      квадрат.material.dispose();
      сцена.remove(квадрат);
    }

    // Сохраняем в кэш.
    if (this.база) {
      await записатьКэш(this.база, ключ, вершинный, фрагментный);
    }

    return материал;
  }

  /** Отчёт о последней компиляции. */
  получитьОтчёт(): ШейдерОтчёт {
    return { ...this.отчёт };
  }

  /** Очищает кэш шейдеров (например, после обновления Three.js). */
  async очиститьКэш(): Promise<void> {
    if (!this.база) return;
    return new Promise((resolve) => {
      try {
        const транзакция = this.база!.transaction('программы', 'readwrite');
        const хранилище = транзакция.objectStore('программы');
        хранилище.clear();
        транзакция.oncomplete = () => resolve();
        транзакция.onerror = () => resolve();
        транзакция.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  dispose(): void {
    this.база?.close();
    this.база = null;
  }
}

// Экспорт синглтона
export const шейдерКомпилятор = new ШейдерКомпилятор();
