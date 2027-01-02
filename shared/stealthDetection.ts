// ============================================================
// Слой обнаружения при скрытности — Empire of Safavids
// ============================================================
// Обнаружение зависит от дистанции, восприятия наблюдателя,
// освещения, шума, приседания и движения.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково
// на сервере и клиенте: сервер решает, заметили ли игрока,
// клиент рисует индикатор.

export type AlertLevel = 'unaware' | 'suspicious' | 'searching' | 'alerted';

export interface StealthDetectionContext {
  /** Дистанция до наблюдателя */
  distance: number;
  /** Восприятие наблюдателя (0-100) */
  observerPerception: number;
  /** Уровень освещения (0-1, 1 = полный свет) */
  lightLevel: number;
  /** Уровень шума (0-1) */
  noise: number;
  /** Игрок присел */
  crouching?: boolean;
  /** Игрок движется */
  moving?: boolean;
  /** Видимость по погоде (0.3-1.0) */
  weatherVisibility?: number;
}

export const DEFAULT_DETECTION_THRESHOLD = 0.5;

export function stealthNoise(ctx: StealthDetectionContext): number {
  let noise = ctx.noise;
  if (ctx.crouching) noise *= 0.4;
  if (ctx.moving) noise *= 1.3;
  return Math.min(1, Math.max(0, noise));
}

export function stealthVisibility(ctx: StealthDetectionContext): number {
  let vis = ctx.lightLevel * (ctx.weatherVisibility ?? 1);
  if (ctx.crouching) vis *= 0.5;
  if (ctx.moving) vis *= 1.2;
  return Math.min(1, Math.max(0, vis));
}

export function detectionScore(ctx: StealthDetectionContext): number {
  const distanceFactor = Math.max(0, 1 - ctx.distance / 20);
  const noise = stealthNoise(ctx);
  const vis = stealthVisibility(ctx);
  const perception = ctx.observerPerception / 100;
  return Math.min(1, Math.max(0, perception * distanceFactor * (0.4 + 0.6 * noise) * vis));
}

export function isDetected(ctx: StealthDetectionContext, threshold: number = DEFAULT_DETECTION_THRESHOLD): boolean {
  return detectionScore(ctx) >= threshold;
}

export function alertLevel(score: number): AlertLevel {
  if (score < 0.2) return 'unaware';
  if (score < 0.4) return 'suspicious';
  if (score < 0.7) return 'searching';
  return 'alerted';
}

export function detectionRadius(baseSight: number, ctx: StealthDetectionContext): number {
  let radius = baseSight * ctx.lightLevel * (ctx.weatherVisibility ?? 1);
  if (ctx.crouching) radius *= 0.5;
  if (ctx.moving) radius *= 1.1;
  return Math.max(0, radius);
}

export function alertLevelFromContext(ctx: StealthDetectionContext): AlertLevel {
  return alertLevel(detectionScore(ctx));
}

export function detectionDesc(level: AlertLevel): string {
  switch (level) {
    case 'unaware':
      return 'Не замечен';
    case 'suspicious':
      return 'Подозрение';
    case 'searching':
      return 'Поиск';
    case 'alerted':
      return 'Обнаружен';
    default:
      return 'Неизвестно';
  }
}
