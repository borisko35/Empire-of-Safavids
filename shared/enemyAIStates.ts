// ============================================================
// Состояния ИИ врага — Empire of Safavids
// ============================================================
// Враг может находиться в разных состояниях: патрулирование,
// преследование, расследование, возврат, ожидание, бегство.
// Состояния влияют на передвижение и агрессию.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер управляет состоянием, клиент рисует анимацию.

export type EnemyAIState =
  | 'patrolling'      // патрулирует маршрут
  | 'chasing'         // преследует игрока
  | 'investigating'   // расследует звук или след
  | 'returning'       // возращается к точке патрулирования
  | 'idle'            // стоит на месте
  | 'fleeing';        // убегает от боя

export interface AIStateData {
  /** Текущее состояние */
  state: EnemyAIState;
  /** Таймер состояния (мс) */
  timer: number;
  /** Целевая позиция (для chasing/investigating) */
  targetPos?: { x: number; z: number };
  /** Номер точки патрулирования */
  waypointIndex?: number;
}

/** Минимальный таймер переключения состояния */
export const AI_STATE_MIN_DURATION = 500; // 0.5 сек

/** Максимальный таймер перед возвращением */
export const AI_RETURN_MAX_TIME = 5000; // 5 сек

/** Шанс перехода в состояние investigating при обнаружении следов */
export const INVESTIGATE_CHANCE = 0.3; // 30%

/**
 * Обновить состояние ИИ.
 * Возвращает новое состояние и таймер.
 */
export function updateAIState(
  currentState: EnemyAIState,
  currentTimer: number,
  deltaTime: number,
  playerSeen: boolean,
  cluesDetected: boolean,
): { state: EnemyAIState; timer: number } {
  // Счетчик времени в текущем состоянии
  const newTimer = currentTimer - deltaTime;

  // Если таймер истек — переключаем состояние
  if (newTimer <= 0) {
    // Переходы между состояниями
    switch (currentState) {
      case 'patrolling':
        // При обнаружении следов — расследование с шансом INVESTIGATE_CHANCE
        if (cluesDetected && Math.random() < INVESTIGATE_CHANCE) {
          return { state: 'investigating', timer: 3000 };
        }
        // Иначе продолжаем патрулирование
        return { state: 'patrolling', timer: 2000 };

      case 'chasing':
        if (!playerSeen) {
          // Игрок убежал — возвращаемся
          return { state: 'returning', timer: AI_RETURN_MAX_TIME };
        }
        // Продолжаем преследование
        return { state: 'chasing', timer: 1000 };

      case 'investigating':
        if (cluesDetected) {
          // Следы еще есть — продолжаем расследование
          return { state: 'investigating', timer: 2000 };
        }
        // Следов нет — возвращаемся к патрулированию
        return { state: 'patrolling', timer: 2000 };

      case 'returning':
        // Добрались до точки — патрулирование
        return { state: 'patrolling', timer: 2000 };

      case 'idle':
        // После паузы — патрулирование
        return { state: 'patrolling', timer: 2000 };

      case 'fleeing':
        // Убежали достаточно далеко — ожидание
        return { state: 'idle', timer: 3000 };
    }
  }

  // Таймер еще не истек — оставляем текущее состояние
  return { state: currentState, timer: newTimer };
}

/**
 * Получить состояние для отрисовки анимации.
 */
export function animationState(state: EnemyAIState): string {
  switch (state) {
    case 'patrolling':
      return 'walk';
    case 'chasing':
      return 'run';
    case 'investigating':
      return 'search';
    case 'returning':
      return 'walk';
    case 'idle':
      return 'stand';
    case 'fleeing':
      return 'run';
  }
}