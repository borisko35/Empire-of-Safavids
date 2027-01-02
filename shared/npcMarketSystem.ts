// ============================================================
// Рынок NPC — Empire of Safavids
// ============================================================
// Торговая система: цены, ассортимент, спрос и предложение.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: цены берутся из одного места.

export type GoodType = 'food' | 'cloth' | 'iron' | 'herbs' | 'luxury' | 'tools';

export interface Good {
  type: GoodType;
  nameRu: string;
  basePrice: number;
}

export interface MarketState {
  goods: Record<GoodType, number>; // price multiplier
  demand: Record<GoodType, number>; // 0-100
  supply: Record<GoodType, number>; // 0-100
}

export const GOODS: readonly Good[] = [
  { type: 'food', nameRu: 'Еда', basePrice: 5 },
  { type: 'cloth', nameRu: 'Ткань', basePrice: 15 },
  { type: 'iron', nameRu: 'Железо', basePrice: 20 },
  { type: 'herbs', nameRu: 'Травы', basePrice: 10 },
  { type: 'luxury', nameRu: 'Роскошь', basePrice: 50 },
  { type: 'tools', nameRu: 'Инструменты', basePrice: 25 },
];

export function defaultMarketState(): MarketState {
  const goods = {} as Record<GoodType, number>;
  const demand = {} as Record<GoodType, number>;
  const supply = {} as Record<GoodType, number>;
  for (const g of GOODS) {
    goods[g.type] = 1.0;
    demand[g.type] = 50;
    supply[g.type] = 50;
  }
  return { goods, demand, supply };
}

export function priceForGood(state: MarketState, good: GoodType, basePrice: number): number {
  const mult = state.goods[good] ?? 1.0;
  const demandFactor = (state.demand[good] ?? 50) / 50;
  const supplyFactor = 50 / (state.supply[good] ?? 50);
  return Math.round(basePrice * mult * demandFactor * supplyFactor);
}

export function updateMarket(state: MarketState, hour: number): MarketState {
  const newGoods = { ...state.goods };
  const newDemand = { ...state.demand };
  const newSupply = { ...state.supply };
  for (const g of GOODS) {
    // Prices fluctuate slightly
    newGoods[g.type] = Math.max(0.5, Math.min(2.0, newGoods[g.type] + (Math.random() - 0.5) * 0.1));
    // Demand increases during market hours
    if (hour >= 8 && hour < 18) {
      newDemand[g.type] = Math.min(100, newDemand[g.type] + 5);
    } else {
      newDemand[g.type] = Math.max(0, newDemand[g.type] - 3);
    }
    // Supply adjusts
    newSupply[g.type] = Math.max(0, Math.min(100, newSupply[g.type] + (Math.random() - 0.5) * 10));
  }
  return { goods: newGoods, demand: newDemand, supply: newSupply };
}

export function marketList(): string[] {
  return GOODS.map(g => g.type);
}
