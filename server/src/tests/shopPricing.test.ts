import {
  priceMultiplier,
  calculatePrice,
  increaseDemand,
  increaseSupply,
  decayValue,
  priceStateDesc,
  MIN_PRICE_MULTIPLIER,
  MAX_PRICE_MULTIPLIER,
} from '../../../shared/shopPricing';

describe('shop pricing', () => {
  it('priceMultiplier returns 1 when demand equals supply', () => {
    expect(priceMultiplier(50, 50)).toBeCloseTo(1.0, 2);
  });

  it('priceMultiplier increases when demand exceeds supply', () => {
    const mult = priceMultiplier(80, 20);
    expect(mult).toBeGreaterThan(1.0);
  });

  it('priceMultiplier decreases when supply exceeds demand', () => {
    const mult = priceMultiplier(20, 80);
    expect(mult).toBeLessThan(1.0);
  });

  it('priceMultiplier is clamped to min/max', () => {
    expect(priceMultiplier(100, 0)).toBeLessThanOrEqual(MAX_PRICE_MULTIPLIER);
    expect(priceMultiplier(0, 100)).toBeGreaterThanOrEqual(MIN_PRICE_MULTIPLIER);
  });

  it('calculatePrice applies multiplier', () => {
    const price = calculatePrice(100, 50, 50);
    expect(price).toBe(100);
  });

  it('increaseDemand caps at 100', () => {
    expect(increaseDemand(98, 5)).toBe(100);
  });

  it('increaseSupply caps at 100', () => {
    expect(increaseSupply(98, 5)).toBe(100);
  });

  it('decayValue does not go below 0', () => {
    expect(decayValue(1, 5)).toBe(0);
  });

  it('priceStateDesc returns correct description', () => {
    expect(priceStateDesc(1.6)).toBe('Очень дорого');
    expect(priceStateDesc(1.0)).toBe('Нормальная цена');
    expect(priceStateDesc(0.7)).toBe('Очень дёшево');
  });
});