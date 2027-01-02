// ============================================================
// Инвентарь NPC — Empire of Safavids
// ============================================================
// Предметы, которые NPC носят и используют.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: инвентарь берётся из одного места.

export interface InventoryItem {
  id: string;
  nameRu: string;
  count: number;
}

export interface NpcInventory {
  items: InventoryItem[];
  capacity: number;
}

export function createInventory(capacity: number): NpcInventory {
  return { items: [], capacity };
}

export function addItem(inv: NpcInventory, item: InventoryItem): NpcInventory {
  const existing = inv.items.find(i => i.id === item.id);
  if (existing) {
    existing.count += item.count;
    return { ...inv };
  }
  if (inv.items.length >= inv.capacity) return inv;
  return { ...inv, items: [...inv.items, item] };
}

export function removeItem(inv: NpcInventory, itemId: string, count: number): NpcInventory {
  const items = inv.items.map(i => {
    if (i.id === itemId) {
      return { ...i, count: Math.max(0, i.count - count) };
    }
    return i;
  }).filter(i => i.count > 0);
  return { ...inv, items };
}

export function hasItem(inv: NpcInventory, itemId: string): boolean {
  return inv.items.some(i => i.id === itemId && i.count > 0);
}

export function inventoryList(): string[] {
  return ['food', 'cloth', 'iron', 'herbs'];
}
