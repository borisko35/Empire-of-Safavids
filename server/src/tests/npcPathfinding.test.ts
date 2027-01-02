import {
  createPath,
  pathLength,
  pathIsEmpty,
  pathList,
} from '../../../shared/npcPathfinding';

describe('npc pathfinding', () => {
  it('createPath creates path', () => {
    const path = createPath([{ x: 0, z: 0 }, { x: 10, z: 0 }]);
    expect(path.length).toBe(2);
  });

  it('pathLength returns length', () => {
    const path = createPath([{ x: 0, z: 0 }]);
    expect(pathLength(path)).toBe(1);
  });

  it('pathIsEmpty returns true for empty', () => {
    expect(pathIsEmpty([])).toBe(true);
    expect(pathIsEmpty([{ x: 0, z: 0 }])).toBe(false);
  });

  it('pathList returns list', () => {
    expect(pathList().length).toBe(3);
  });
});
