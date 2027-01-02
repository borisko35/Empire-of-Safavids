import {
  defaultMarketState,
  priceForGood,
  updateMarket,
  marketList,
} from '../../../shared/npcMarketSystem';

describe('npc market system', () => {
  it('defaultMarketState returns state', () => {
    const state = defaultMarketState();
    expect(state.goods).toBeDefined();
    expect(state.demand).toBeDefined();
    expect(state.supply).toBeDefined();
  });

  it('priceForGood returns positive number', () => {
    const state = defaultMarketState();
    const price = priceForGood(state, 'food', 5);
    expect(price).toBeGreaterThan(0);
  });

  it('updateMarket returns updated state', () => {
    const state = defaultMarketState();
    const updated = updateMarket(state, 10);
    expect(updated.goods).toBeDefined();
    expect(updated.demand).toBeDefined();
  });

  it('marketList returns all goods', () => {
    expect(marketList().length).toBe(6);
  });
});
