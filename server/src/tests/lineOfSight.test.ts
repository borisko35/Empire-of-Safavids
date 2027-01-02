import {
  hasLineOfSight,
  canSeePlayer,
  obstaclesFromBuildings,
  type Position3D,
  type Obstacle,
} from '../../../shared/lineOfSight';

describe('line of sight', () => {
  it('returns true when no obstacles between points', () => {
    const from: Position3D = { x: 0, y: 0, z: 0 };
    const to: Position3D = { x: 10, y: 0, z: 0 };
    expect(hasLineOfSight(from, to, [])).toBe(true);
  });

  it('returns false when obstacle blocks the path', () => {
    const from: Position3D = { x: 0, y: 0, z: 0 };
    const to: Position3D = { x: 10, y: 0, z: 0 };
    const obstacle: Obstacle = {
      center: { x: 5, y: 0, z: 0 },
      radius: 2,
      height: 3,
    };
    expect(hasLineOfSight(from, to, [obstacle])).toBe(false);
  });

  it('returns true when obstacle is far from the path', () => {
    const from: Position3D = { x: 0, y: 0, z: 0 };
    const to: Position3D = { x: 10, y: 0, z: 0 };
    const obstacle: Obstacle = {
      center: { x: 5, y: 0, z: 10 },
      radius: 2,
      height: 3,
    };
    expect(hasLineOfSight(from, to, [obstacle])).toBe(true);
  });

  it('returns true when points are very close', () => {
    const from: Position3D = { x: 0, y: 0, z: 0 };
    const to: Position3D = { x: 0.005, y: 0, z: 0 };
    expect(hasLineOfSight(from, to, [])).toBe(true);
  });

  it('canSeePlayer returns false when out of range', () => {
    const monster: Position3D = { x: 0, y: 0, z: 0 };
    const player: Position3D = { x: 100, y: 0, z: 0 };
    expect(canSeePlayer(monster, player, 20)).toBe(false);
  });

  it('canSeePlayer returns true when in range and visible', () => {
    const monster: Position3D = { x: 0, y: 0, z: 0 };
    const player: Position3D = { x: 5, y: 0, z: 0 };
    expect(canSeePlayer(monster, player, 20)).toBe(true);
  });

  it('canSeePlayer respects view angle', () => {
    const monster: Position3D = { x: 0, y: 0, z: 0 };
    const player: Position3D = { x: 0, y: 0, z: 5 };
    const facing: Position3D = { x: 0, y: 0, z: 1 }; // looking forward (positive z)
    // Player is directly in front, should be visible
    expect(canSeePlayer(monster, player, 20, 120, facing)).toBe(true);
  });

  it('obstaclesFromBuildings converts correctly', () => {
    const buildings = [
      { position: { x: 1, y: 0, z: 2 } as Position3D, radius: 3, height: 5 },
    ];
    const obstacles = obstaclesFromBuildings(buildings);
    expect(obstacles.length).toBe(1);
    expect(obstacles[0].radius).toBe(3);
    expect(obstacles[0].height).toBe(5);
  });
});