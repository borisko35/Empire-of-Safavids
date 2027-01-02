import {
  createInventory,
  addItem,
  removeItem,
  hasItem,
  inventoryList,
} from '../../../shared/npcInventory';

describe('npc inventory', () => {
  it('createInventory creates empty inventory', () => {
    const inv = createInventory(5);
    expect(inv.items.length).toBe(0);
    expect(inv.capacity).toBe(5);
  });

  it('addItem adds item', () => {
    const inv = createInventory(5);
    const updated = addItem(inv, { id: 'food', nameRu: 'Еда', count: 3 });
    expect(updated.items.length).toBe(1);
    expect(hasItem(updated, 'food')).toBe(true);
  });

  it('addItem stacks existing item', () => {
    const inv = createInventory(5);
    const first = addItem(inv, { id: 'food', nameRu: 'Еда', count: 3 });
    const second = addItem(first, { id: 'food', nameRu: 'Еда', count: 2 });
    expect(second.items.length).toBe(1);
    expect(second.items[0].count).toBe(5);
  });

  it('removeItem removes count', () => {
    const inv = createInventory(5);
    const withItem = addItem(inv, { id: 'food', nameRu: 'Еда', count: 3 });
    const removed = removeItem(withItem, 'food', 2);
    expect(removed.items[0].count).toBe(1);
  });

  it('removeItem removes item when zero', () => {
    const inv = createInventory(5);
    const withItem = addItem(inv, { id: 'food', nameRu: 'Еда', count: 2 });
    const removed = removeItem(withItem, 'food', 2);
    expect(removed.items.length).toBe(0);
  });

  it('inventoryList returns list', () => {
    expect(inventoryList().length).toBe(4);
  });
});
