import {
  placeForHour,
  cityPlaceList,
} from '../../../shared/npcCityLife';

describe('npc city life', () => {
  it('placeForHour returns market in morning', () => {
    expect(placeForHour(10, false)).toBe('market');
  });

  it('placeForHour returns home at night', () => {
    expect(placeForHour(23, false)).toBe('home');
  });

  it('cityPlaceList returns all places', () => {
    expect(cityPlaceList().length).toBe(6);
  });
});
