// ============================================================
// Сокеты навыков (горячие клавиши 1–8) — Empire of Safavids
// ============================================================
//
// ОДНО МЕСТО РАСКЛАДКИ. Раньше раскладку читали и писали два файла — панель
// навыков (panels.ts) и панель умений (hud.ts), — и работали они с разными
// наборами: панель писала id навыков профессии, а HUD искал их среди классовых
// и по номеру слота молча брал другой навык. Игрок назначал навык в сокет,
// нажимал 1 и получал не тот удар. Клавиатура (world.ts) читала вообще сырой
// список класса, мимо раскладки. Теперь раскладка одна, слотов восемь, а
// слот принимает и классовый навык, и активный навык профессии.
import type { IconName } from '../ui/icons';

/** Сколько слотов у панели навыков и горячих клавиш. */
export const SKILL_SLOTS = 8;

/** Событие окна: раскладка изменилась, полосе навыков пора перерисоваться. */
export const LOADOUT_EVENT = 'skill-loadout:changed';

/** Вид навыка: классовый бьёт из боя, профессийный включается по нажатию. */
export type SkillKind = 'combat' | 'profession';

export interface HotbarSkill {
  id: string;
  nameRu: string;
  kind: SkillKind;
  manaCost: number;
  staminaCost: number;
  cooldown: number;
  damageMultiplier?: number;
  aoe?: boolean;
  active?: unknown;
  professionId?: string;
  level?: number;
}

export function loadoutKey(characterId: string): string {
  return characterId ? `eos_skill_loadout_${characterId}` : 'eos_skill_loadout';
}

/** Раскладка ровно из SKILL_SLOTS ячеек, без повторов и без мусора. */
function normalize(ids: unknown): (string | null)[] {
  const out: (string | null)[] = new Array(SKILL_SLOTS).fill(null);
  if (!Array.isArray(ids)) return out;
  const seen = new Set<string>();
  for (let i = 0; i < SKILL_SLOTS; i += 1) {
    const value = ids[i];
    if (typeof value === 'string' && value && !seen.has(value)) {
      out[i] = value;
      seen.add(value);
    }
  }
  return out;
}

function hasSaved(characterId: string): boolean {
  try {
    return localStorage.getItem(loadoutKey(characterId)) !== null;
  } catch {
    return false;
  }
}

export function readLoadoutIds(characterId: string): (string | null)[] {
  try {
    const raw = localStorage.getItem(loadoutKey(characterId));
    if (!raw) return new Array(SKILL_SLOTS).fill(null);
    return normalize(JSON.parse(raw));
  } catch {
    return new Array(SKILL_SLOTS).fill(null);
  }
}

export function writeLoadoutIds(characterId: string, ids: (string | null)[]): void {
  try {
    localStorage.setItem(loadoutKey(characterId), JSON.stringify(normalize(ids)));
  } catch { /* ignore */ }
  try {
    window.dispatchEvent(new CustomEvent(LOADOUT_EVENT));
  } catch { /* ignore */ }
}

/**
 * Слоты с навыками. Пока раскладку не сохраняли, слоты заполняются по порядку
 * из общего набора: игрок видит навыки сразу, а не пустую полосу.
 */
export function loadSlots<T extends HotbarSkill>(characterId: string, pool: T[]): (T | null)[] {
  const byId = new Map<string, T>(pool.map((s) => [s.id, s]));
  const slots: (T | null)[] = new Array(SKILL_SLOTS).fill(null);
  if (!hasSaved(characterId)) {
    for (let i = 0; i < SKILL_SLOTS && i < pool.length; i += 1) slots[i] = pool[i];
    return slots;
  }
  const ids = readLoadoutIds(characterId);
  for (let i = 0; i < SKILL_SLOTS; i += 1) {
    const id = ids[i];
    if (id) slots[i] = byId.get(id) ?? null;
  }
  return slots;
}

/**
 * Идентификаторы для правки. Пока раскладка не сохранена, на экране показана
 * стартовая (первые слоты общего набора): правка начинается с неё, иначе
 * первое же перетаскивание стёрло бы всё остальное.
 */
function editableIds(characterId: string, poolIds?: string[]): (string | null)[] {
  const ids = readLoadoutIds(characterId);
  if (!hasSaved(characterId) && poolIds) {
    for (let i = 0; i < SKILL_SLOTS && i < poolIds.length; i += 1) {
      if (!ids[i]) ids[i] = poolIds[i];
    }
  }
  return ids;
}

/** Кнопка «В сокет»: первое свободное место. false — свободных мест нет. */
export function assignToFreeSlot(characterId: string, skillId: string, poolIds: string[]): boolean {
  const ids = editableIds(characterId, poolIds);
  if (ids.includes(skillId)) return true;
  const free = ids.findIndex((x) => x === null);
  if (free < 0) return false;
  ids[free] = skillId;
  writeLoadoutIds(characterId, ids);
  return true;
}

/** Поставить навык в слот. Если он уже стоял в другом слоте — меняем местами. */
export function placeSkill(characterId: string, slotIndex: number, skillId: string, poolIds?: string[]): void {
  if (!Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex >= SKILL_SLOTS) return;
  const ids = editableIds(characterId, poolIds);
  const previous = ids[slotIndex];
  const oldIndex = ids.indexOf(skillId);
  ids[slotIndex] = skillId;
  if (oldIndex >= 0 && oldIndex !== slotIndex) ids[oldIndex] = previous;
  writeLoadoutIds(characterId, ids);
}

export function clearSlot(characterId: string, slotIndex: number, poolIds?: string[]): void {
  if (!Number.isFinite(slotIndex) || slotIndex < 0 || slotIndex >= SKILL_SLOTS) return;
  const ids = editableIds(characterId, poolIds);
  if (ids[slotIndex] === null) return;
  ids[slotIndex] = null;
  writeLoadoutIds(characterId, ids);
}

export function resetLoadout(characterId: string): void {
  try {
    localStorage.removeItem(loadoutKey(characterId));
  } catch { /* ignore */ }
  try {
    window.dispatchEvent(new CustomEvent(LOADOUT_EVENT));
  } catch { /* ignore */ }
}

// ── Профили раскладки ───────────────────────────────────────
// Три сохранённые раскладки на персонажа: бой, крафт, сбор — игрок не
// переставляет навыки вручную перед каждой задачей. Ключи подписей уже
// были в словарях (loadout_profile_1..3, save_loadout, delete_loadout),
// а кнопок не было.
export const LOADOUT_PROFILES = 3;

function profilesKey(characterId: string): string {
  return `eos_skill_profiles_${characterId}`;
}

export function readProfiles(characterId: string): ((string | null)[] | null)[] {
  const out: ((string | null)[] | null)[] = new Array(LOADOUT_PROFILES).fill(null);
  try {
    const raw = localStorage.getItem(profilesKey(characterId));
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return out;
    for (let i = 0; i < LOADOUT_PROFILES; i += 1) {
      const ids = normalize(parsed[i]);
      if (ids.some((x) => x !== null)) out[i] = ids;
    }
  } catch { /* ignore */ }
  return out;
}

function writeProfiles(characterId: string, profiles: ((string | null)[] | null)[]): void {
  try {
    localStorage.setItem(profilesKey(characterId), JSON.stringify(profiles));
  } catch { /* ignore */ }
}

/** Сохранить текущую раскладку в профиль. */
export function saveProfile(characterId: string, index: number, poolIds?: string[]): void {
  if (!Number.isFinite(index) || index < 0 || index >= LOADOUT_PROFILES) return;
  const profiles = readProfiles(characterId);
  profiles[index] = editableIds(characterId, poolIds);
  writeProfiles(characterId, profiles);
}

/** Загрузить профиль в текущую раскладку. false — профиль пуст. */
export function applyProfile(characterId: string, index: number): boolean {
  if (!Number.isFinite(index) || index < 0 || index >= LOADOUT_PROFILES) return false;
  const ids = readProfiles(characterId)[index];
  if (!ids) return false;
  writeLoadoutIds(characterId, ids);
  return true;
}

export function deleteProfile(characterId: string, index: number): void {
  if (!Number.isFinite(index) || index < 0 || index >= LOADOUT_PROFILES) return;
  const profiles = readProfiles(characterId);
  profiles[index] = null;
  writeProfiles(characterId, profiles);
}

/** Подбор иконки навыка по его id. Один рецепт на панель и на полосу навыков. */
export function skillIconFor(skill: { id: string; aoe?: boolean }): IconName {
  const id = skill.id;
  if (id.includes('heal') || id.includes('tonic') || id.includes('antidote') || id.includes('purify')) return 'heart';
  if (id.includes('aimed') || id.includes('arrow') || id.includes('headshot') || id.includes('eagle') || id.includes('multi_shot') || id.includes('shot')) return 'bow';
  if (id.includes('haggle') || id.includes('bulk') || id.includes('market')) return 'coin';
  if (id.includes('herb') || id.includes('gather')) return 'leaf';
  if (id.includes('forge') || id.includes('reinforce') || id.includes('masterwork') || id.includes('repair')) return 'hammer';
  if (id.includes('alams') || id.includes('zikr') || id.includes('taj') || id.includes('whirling')) return 'flame';
  if (id.includes('spot') || id.includes('treasure') || id.includes('scout') || id.includes('explorer')) return 'compass';
  if (id.includes('shield') || id.includes('wall')) return 'shield';
  if (id.includes('whirlwind') || id.includes('battle_cry') || id.includes('power_strike') || id.includes('execution')) return 'sword';
  return skill.aoe ? 'bolt' : 'sword';
}
