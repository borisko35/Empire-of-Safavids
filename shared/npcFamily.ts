// ============================================================
// Семейная система NPC — Empire of Safavids
// ============================================================
// Семьи живут в домах и взаимодействуют между собой.
//
// ПОЧЕМУ ФАЙЛ В shared/. Правило обязано считаться одинаково на обеих
// сторонах: состав семьи берётся из одного места.

export type FamilyRole =
  | 'father'
  | 'mother'
  | 'son'
  | 'daughter'
  | 'grandfather'
  | 'grandmother'
  | 'uncle'
  | 'aunt';

export interface FamilyMember {
  npcId: string;
  nameRu: string;
  role: FamilyRole;
}

export interface Family {
  id: string;
  homeId: string;
  members: FamilyMember[];
}

export function createFamily(id: string, homeId: string, members: FamilyMember[] = []): Family {
  return { id, homeId, members: [...members] };
}

export function addMember(family: Family, member: FamilyMember): Family {
  if (family.members.some(m => m.npcId === member.npcId)) return family;
  return { ...family, members: [...family.members, member] };
}

export function removeMember(family: Family, npcId: string): Family {
  return { ...family, members: family.members.filter(m => m.npcId !== npcId) };
}

export function getMembersByRole(family: Family, role: FamilyRole): FamilyMember[] {
  return family.members.filter(m => m.role === role);
}

export function familySize(family: Family): number {
  return family.members.length;
}

export function isFamilyMember(family: Family, npcId: string): boolean {
  return family.members.some(m => m.npcId === npcId);
}

export function familyRoleList(): FamilyRole[] {
  return ['father', 'mother', 'son', 'daughter', 'grandfather', 'grandmother', 'uncle', 'aunt'];
}

export function getFamilyHead(family: Family): FamilyMember | null {
  const father = family.members.find(m => m.role === 'father');
  if (father) return father;
  const mother = family.members.find(m => m.role === 'mother');
  if (mother) return mother;
  return family.members[0] ?? null;
}
