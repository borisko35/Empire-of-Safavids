import { NPC_SHOPS, isShopOpen } from '../services/AuctionService';

describe('shop hours', () => {
  it('isShopOpen returns true when no openHours', () => {
    expect(isShopOpen(undefined, 0)).toBe(true);
    expect(isShopOpen(undefined, 23)).toBe(true);
  });

  it('isShopOpen respects daytime hours', () => {
    const hours = { from: 6, to: 22 };
    expect(isShopOpen(hours, 6)).toBe(true);
    expect(isShopOpen(hours, 12)).toBe(true);
    expect(isShopOpen(hours, 21)).toBe(true);
    expect(isShopOpen(hours, 22)).toBe(false);
    expect(isShopOpen(hours, 3)).toBe(false);
  });

  it('isShopOpen respects overnight hours', () => {
    const hours = { from: 22, to: 6 };
    expect(isShopOpen(hours, 23)).toBe(true);
    expect(isShopOpen(hours, 0)).toBe(true);
    expect(isShopOpen(hours, 5)).toBe(true);
    expect(isShopOpen(hours, 6)).toBe(false);
    expect(isShopOpen(hours, 12)).toBe(false);
    expect(isShopOpen(hours, 21)).toBe(false);
  });

  it('premium shop has no openHours (always open)', () => {
    expect(NPC_SHOPS['shop_premium'].openHours).toBeUndefined();
  });

  it('other shops have openHours', () => {
    expect(NPC_SHOPS['shop_tabriz_general'].openHours).toBeDefined();
    expect(NPC_SHOPS['shop_isfahan_bazaar'].openHours).toBeDefined();
    expect(NPC_SHOPS['shop_khorasan_rare'].openHours).toBeDefined();
  });
});