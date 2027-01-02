import {
  Waypoint,
  createRoute,
  routeLength,
  nearestWaypoint,
  routeList,
} from '../../../shared/npcNavigation';

describe('npc navigation', () => {
  const wps: Waypoint[] = [
    { x: 0, z: 0, labelRu: 'Дом' },
    { x: 10, z: 0, labelRu: 'Рынок' },
    { x: 10, z: 10, labelRu: 'Работа' },
  ];

  it('createRoute creates route', () => {
    const route = createRoute('r1', 'Дом-рынок', wps);
    expect(route.id).toBe('r1');
    expect(route.nameRu).toBe('Дом-рынок');
    expect(route.waypoints.length).toBe(3);
  });

  it('routeLength returns count', () => {
    const route = createRoute('r2', 'Тест', wps);
    expect(routeLength(route)).toBe(3);
  });

  it('nearestWaypoint returns closest', () => {
    const route = createRoute('r3', 'Тест', wps);
    const wp = nearestWaypoint(route, 9, 1);
    expect(wp).not.toBeNull();
    expect(wp?.labelRu).toBe('Рынок');
  });

  it('nearestWaypoint returns null for empty', () => {
    const route = createRoute('r4', 'Пусто', []);
    expect(nearestWaypoint(route, 0, 0)).toBeNull();
  });

  it('routeList returns list', () => {
    expect(routeList().length).toBe(3);
  });
});
