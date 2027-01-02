import {
  FamilyMember,
  createFamily,
  addMember,
  removeMember,
  getMembersByRole,
  familySize,
  isFamilyMember,
  familyRoleList,
  getFamilyHead,
} from '../../../shared/npcFamily';

describe('npc family', () => {
  const members: FamilyMember[] = [
    { npcId: 'ali', nameRu: 'Али', role: 'father' },
    { npcId: 'fatima', nameRu: 'Фатима', role: 'mother' },
    { npcId: 'hasan', nameRu: 'Хасан', role: 'son' },
    { npcId: 'zeynab', nameRu: 'Зейнаб', role: 'daughter' },
    { npcId: 'muhammad', nameRu: 'Мухаммад', role: 'grandfather' },
  ];

  it('createFamily creates family with members', () => {
    const fam = createFamily('fam1', 'home1', members);
    expect(fam.id).toBe('fam1');
    expect(fam.homeId).toBe('home1');
    expect(fam.members.length).toBe(5);
  });

  it('addMember adds new member', () => {
    const fam = createFamily('fam2', 'home2');
    const newFam = addMember(fam, { npcId: 'new', nameRu: 'Новый', role: 'son' });
    expect(newFam.members.length).toBe(1);
    expect(isFamilyMember(newFam, 'new')).toBe(true);
  });

  it('addMember does not duplicate', () => {
    const fam = createFamily('fam3', 'home3', [members[0]]);
    const newFam = addMember(fam, members[0]);
    expect(newFam.members.length).toBe(1);
  });

  it('removeMember removes member', () => {
    const fam = createFamily('fam4', 'home4', members);
    const newFam = removeMember(fam, 'hasan');
    expect(newFam.members.length).toBe(4);
    expect(isFamilyMember(newFam, 'hasan')).toBe(false);
  });

  it('getMembersByRole filters correctly', () => {
    const fam = createFamily('fam5', 'home5', members);
    const sons = getMembersByRole(fam, 'son');
    expect(sons.length).toBe(1);
    expect(sons[0].npcId).toBe('hasan');
  });

  it('familySize returns count', () => {
    const fam = createFamily('fam6', 'home6', members);
    expect(familySize(fam)).toBe(5);
  });

  it('isFamilyMember checks membership', () => {
    const fam = createFamily('fam7', 'home7', members);
    expect(isFamilyMember(fam, 'ali')).toBe(true);
    expect(isFamilyMember(fam, 'unknown')).toBe(false);
  });

  it('familyRoleList returns all roles', () => {
    expect(familyRoleList().length).toBe(8);
  });

  it('getFamilyHead returns father first', () => {
    const fam = createFamily('fam8', 'home8', members);
    const head = getFamilyHead(fam);
    expect(head).not.toBeNull();
    expect(head?.role).toBe('father');
  });
});
