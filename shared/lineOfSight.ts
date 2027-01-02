// ============================================================
// Линия видимости — Empire of Safavids
// ============================================================
// Монстр видит игрока, только если между ними нет препятствия.
// Проверка: луч от глаз монстра к глазам игрока не пересекает
// стены, деревья, здания и рельеф.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер решает, видит ли монстр игрока (аггро), клиент
// рисует индикатор обнаружения. Две копии разъехались бы.
//
// ИСПОЛЬЗОВАНИЕ. AISystem вызывает hasLineOfSight(monsterPos, playerPos, obstacles)
// при проверке видимости. Если false — монстр не агрится и не преследует.

export interface Position3D {
  x: number;
  y: number;
  z: number;
}

export interface Obstacle {
  /** Центр препятствия */
  center: Position3D;
  /** Радиус препятствия (упрощённая сфера) */
  radius: number;
  /** Высота препятствия (для рельефа) */
  height: number;
}

/**
 * Проверяет, есть ли линия видимости между двумя точками.
 *
 * Упрощённая проверка: луч от from к to. Если на пути есть препятствие
 * (сфера), линия видимости заблокирована.
 *
 * @param from - точка, откуда смотрят (глаза монстра)
 * @param to - точка, куда смотрят (глаза игрока)
 * @param obstacles - список препятствий (деревья, здания, рельеф)
 * @param eyeHeight - высота глаз над землёй (по умолчанию 1.6 м)
 */
export function hasLineOfSight(
  from: Position3D,
  to: Position3D,
  obstacles: Obstacle[] = [],
  eyeHeight: number = 1.6,
): boolean {
  // Точки на уровне глаз
  const fromEye = { x: from.x, y: from.y + eyeHeight, z: from.z };
  const toEye = { x: to.x, y: to.y + eyeHeight, z: to.z };

  // Вектор от from к to
  const dx = toEye.x - fromEye.x;
  const dy = toEye.y - fromEye.y;
  const dz = toEye.z - fromEye.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (dist < 0.01) return true; // Точки совпадают

  // Нормализуем направление
  const dir = { x: dx / dist, y: dy / dist, z: dz / dist };

  // Проверяем каждое препятствие
  for (const obs of obstacles) {
    const oc = obs.center;
    // Вектор от from к центру препятствия
    const ocx = oc.x - fromEye.x;
    const ocy = oc.y - fromEye.y;
    const ocz = oc.z - fromEye.z;

    // Проекция на направление луча
    const t = ocx * dir.x + ocy * dir.y + ocz * dir.z;

    // Если проекция вне отрезка [0, dist] — препятствие не на пути
    if (t < 0 || t > dist) continue;

    // Ближайшая точка на луче к центру препятствия
    const closestX = fromEye.x + dir.x * t;
    const closestY = fromEye.y + dir.y * t;
    const closestZ = fromEye.z + dir.z * t;

    // Расстояние от центра препятствия до ближайшей точки на луче
    const distToCenter = Math.sqrt(
      (oc.x - closestX) ** 2 +
      (oc.y - closestY) ** 2 +
      (oc.z - closestZ) ** 2,
    );

    // Если расстояние меньше радиуса — луч пересекает препятствие
    if (distToCenter < obs.radius) {
      // Проверяем высоту: если препятствие ниже глаз — может быть видно поверх
      if (oc.y + obs.height < fromEye.y && oc.y + obs.height < toEye.y) {
        continue; // Препятствие ниже уровня глаз — не блокирует
      }
      return false;
    }
  }

  return true;
}

/**
 * Проверяет, виден ли игрок в радиусе обзора монстра.
 *
 * @param monsterPos - позиция монстра
 * @param playerPos - позиция игрока
 * @param viewRange - радиус обзора монстра
 * @param viewAngle - угол обзора в градусах (по умолчанию 120°)
 * @param monsterFacing - направление, куда смотрит монстр (опционально)
 * @param obstacles - список препятствий
 */
export function canSeePlayer(
  monsterPos: Position3D,
  playerPos: Position3D,
  viewRange: number,
  viewAngle: number = 120,
  monsterFacing?: Position3D,
  obstacles: Obstacle[] = [],
): boolean {
  // Расстояние до игрока
  const dx = playerPos.x - monsterPos.x;
  const dy = playerPos.y - monsterPos.y;
  const dz = playerPos.z - monsterPos.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  // Вне радиуса обзора
  if (dist > viewRange) return false;

  // Проверка угла обзора (если задано направление)
  if (monsterFacing) {
    const lenF = Math.sqrt(monsterFacing.x ** 2 + monsterFacing.z ** 2);
    if (lenF > 0.01) {
      const cosAngle = (monsterFacing.x * dx + monsterFacing.z * dz) / (lenF * Math.sqrt(dx * dx + dz * dz));
      const halfAngle = (viewAngle / 2) * (Math.PI / 180);
      if (cosAngle < Math.cos(halfAngle)) return false;
    }
  }

  // Проверка линии видимости
  return hasLineOfSight(monsterPos, playerPos, obstacles);
}

/**
 * Список препятствий из зданий региона.
 * Упрощённая генерация: каждое здание — сфера.
 */
export function obstaclesFromBuildings(
  buildings: { position: Position3D; radius: number; height: number }[],
): Obstacle[] {
  return buildings.map((b) => ({
    center: b.position,
    radius: b.radius,
    height: b.height,
  }));
}