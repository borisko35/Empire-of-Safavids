import {
  createTravelRoute,
  travelTime,
  travelList,
} from '../../../shared/npcTravel';

describe('npc travel', () => {
  it('createTravelRoute creates route', () => {
    const route = createTravelRoute('Tehran', 'Isfahan', 'horse', 300);
    expect(route.fromCity).toBe('Tehran');
    expect(route.toCity).toBe('Isfahan');
    expect(route.mode).toBe('horse');
    expect(route.distance).toBe(300);
  });

  it('travelTime calculates time', () => {
    const route = createTravelRoute('Tehran', 'Isfahan', 'horse', 300);
    expect(travelTime(route)).toBe(38);
  });

  it('travelList returns all modes', () => {
    expect(travelList().length).toBe(3);
  });
});
