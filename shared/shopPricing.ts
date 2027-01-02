// ============================================================
// Динамическое ценообразование лавок — Empire of Safavids
// ============================================================
// Цены в лавках меняются в зависимости от спроса и предложения.
// Популярные товары дорожают, залежавшиеся — дешевеют.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: сервер считает цену, клиент показывает.

export interface ShopPriceState {
  /** ID товара */
  itemId: string;
  /** Базовая цена */
  basePrice: number;
  /** Текущий спрос (0-100) */
  demand: number;
  /** Текущее предложение (0-100) */
  supply: number;
  /** Текущая цена */
  currentPrice: number;
  /** Время последнего обновления */
  lastUpdated: number;
}

export interface PriceModifier {
  /** Множитель цены */
  multiplier: number;
  /** Описание */
  descRu: string;
}

/** Минимальный множитель цены */
export const MIN_PRICE_MULTIPLIER = 0.5;

/** Максимальный множитель цены */
export const MAX_PRICE_MULTIPLIER = 2.0;

/**
 * Рассчитать множитель цены на основе спроса и предложения.
 * Спрос высокий, предложение низкое → цена растёт.
 * Спрос низкий, предложение высокое → цена падает.
 */
export function priceMultiplier(demand: number, supply: number): number {
  // Нормализуем входные данные
  const d = Math.max(0, Math.min(100, demand));
  const s = Math.max(0, Math.min(100, supply));

  // Базовый множитель: спрос/предложение
  // Если предложение = 0, используем 1 чтобы избежать деления на ноль
  const ratio = d / Math.max(1, s);

  // Масштабируем: ratio 1 → 1.0, ratio 2 → 1.5, ratio 0.5 → 0.75
  const multiplier = 1 + (ratio - 1) * 0.25;

  // Ограничиваем диапазон
  return Math.max(MIN_PRICE_MULTIPLIER, Math.min(MAX_PRICE_MULTIPLIER, multiplier));
}

/**
 * Рассчитать текущую цену товара.
 */
export function calculatePrice(basePrice: number, demand: number, supply: number): number {
  const mult = priceMultiplier(demand, supply);
  return Math.round(basePrice * mult);
}

/**
 * Обновить спрос: покупка увеличивает спрос.
 */
export function increaseDemand(currentDemand: number, amount: number = 5): number {
  return Math.min(100, currentDemand + amount);
}

/**
 * Обновить предложение: пополнение увеличивает предложение.
 */
export function increaseSupply(currentSupply: number, amount: number = 5): number {
  return Math.min(100, currentSupply + amount);
}

/**
 * Естественное затухание спроса/предложения со временем.
 */
export function decayValue(value: number, decayRate: number = 2): number {
  return Math.max(0, value - decayRate);
}

/**
 * Описание состояния цены.
 */
export function priceStateDesc(multiplier: number): string {
  if (multiplier >= 1.5) return 'Очень дорого';
  if (multiplier >= 1.2) return 'Дорого';
  if (multiplier >= 1.05) return 'Немного дороже';
  if (multiplier >= 0.95) return 'Нормальная цена';
  if (multiplier >= 0.8) return 'Дёшево';
  return 'Очень дёшево';
}