import {
  createGuard,
  deactivate,
  guardList,
} from '../../../shared/npcGuard';

describe('npc guard', () => {
  it('createGuard creates guard', () => {
    const g = createGuard('g1', 'soldier', ['street1', 'street2']);
    expect(g.id).toBe('g1');
    expect(g.rank).toBe('soldier');
    expect(g.patrolRoute.length).toBe(2);
    expect(g.active).toBe(true);
  });

  it('deactivate sets active to false', () => {
    const g = createGuard('g2', 'militia', ['p1']);
    const d = deactivate(g);
    expect(d.active).toBe(false);
  });

  it('guardList returns all ranks', () => {
    expect(guardList().length).toBe(4);
  });
});
