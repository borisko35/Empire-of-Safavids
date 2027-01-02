import {
  createGossip,
  spreadGossip,
  isGossipKnown,
  gossipList,
} from '../../../shared/npcGossip';

describe('npc gossip', () => {
  it('createGossip creates entry', () => {
    const g = createGossip('g1', 'player', 'Игрок помог', 'n1');
    expect(g.id).toBe('g1');
    expect(g.topic).toBe('player');
    expect(g.spread).toBe(10);
  });

  it('spreadGossip increases spread', () => {
    const g = createGossip('g2', 'market', 'Цены выросли', 'n2');
    const spread = spreadGossip(g, 50);
    expect(spread.spread).toBe(60);
  });

  it('isGossipKnown checks threshold', () => {
    const g = createGossip('g3', 'weather', 'Дождь', 'n3');
    expect(isGossipKnown(g)).toBe(false);
    const spread = spreadGossip(g, 50);
    expect(isGossipKnown(spread)).toBe(true);
  });

  it('gossipList returns all topics', () => {
    expect(gossipList().length).toBe(6);
  });
});
