import {
  timeOfDayFromHour,
  isNight,
  patrolFrequencyMultiplier,
  guardDetectionMultiplier,
  npcSpawnMultiplier,
  ambushChanceMultiplier,
  npcTravelSpeedMultiplier,
  timeOfDayList,
  nextTimeOfDay,
} from '../../../shared/dayNightCycle';

describe('day/night cycle patrol modifiers', () => {
  it('has all time of day values', () => {
    const list = timeOfDayList();
    expect(list.length).toBe(7);
  });

  it('timeOfDayFromHour maps hour to a time of day', () => {
    expect(timeOfDayFromHour(6)).toBe('dawn');
    expect(timeOfDayFromHour(10)).toBe('morning');
    expect(timeOfDayFromHour(13)).toBe('noon');
    expect(timeOfDayFromHour(16)).toBe('afternoon');
    expect(timeOfDayFromHour(19)).toBe('dusk');
    expect(timeOfDayFromHour(22)).toBe('night');
    expect(timeOfDayFromHour(2)).toBe('midnight');
  });

  it('isNight returns true for night and midnight', () => {
    expect(isNight('night')).toBe(true);
    expect(isNight('midnight')).toBe(true);
    expect(isNight('dawn')).toBe(false);
    expect(isNight('morning')).toBe(false);
  });

  it('patrolFrequencyMultiplier is higher at night', () => {
    expect(patrolFrequencyMultiplier('night')).toBeGreaterThan(
      patrolFrequencyMultiplier('noon')
    );
    expect(patrolFrequencyMultiplier('midnight')).toBeGreaterThan(
      patrolFrequencyMultiplier('afternoon')
    );
  });

  it('guardDetectionMultiplier is lower at night', () => {
    expect(guardDetectionMultiplier('night')).toBeLessThan(
      guardDetectionMultiplier('morning')
    );
    expect(guardDetectionMultiplier('midnight')).toBeLessThan(
      guardDetectionMultiplier('dawn')
    );
  });

  it('npcSpawnMultiplier is highest at noon', () => {
    expect(npcSpawnMultiplier('noon')).toBeGreaterThan(
      npcSpawnMultiplier('night')
    );
    expect(npcSpawnMultiplier('noon')).toBeGreaterThanOrEqual(
      npcSpawnMultiplier('dusk')
    );
  });

  it('ambushChanceMultiplier is highest at midnight', () => {
    expect(ambushChanceMultiplier('midnight')).toBeGreaterThanOrEqual(
      ambushChanceMultiplier('noon')
    );
    expect(ambushChanceMultiplier('night')).toBeGreaterThan(
      ambushChanceMultiplier('morning')
    );
  });

  it('npcTravelSpeedMultiplier is lower at night', () => {
    expect(npcTravelSpeedMultiplier('night')).toBeLessThan(
      npcTravelSpeedMultiplier('morning')
    );
    expect(npcTravelSpeedMultiplier('midnight')).toBeLessThan(
      npcTravelSpeedMultiplier('dawn')
    );
  });

  it('nextTimeOfDay cycles correctly', () => {
    expect(nextTimeOfDay('dawn')).toBe('morning');
    expect(nextTimeOfDay('night')).toBe('midnight');
    expect(nextTimeOfDay('midnight')).toBe('dawn');
  });
});
