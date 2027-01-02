import {
  applyTimeOfDayMultipliers,
  activityAtHourWithTime,
  patrolList,
  PatrolScheduleEntry,
} from '../../../shared/npcPatrolSchedule';

describe('npc patrol schedule', () => {
  const baseEntries: PatrolScheduleEntry[] = [
    { fromHour: 6, toHour: 12, activity: 'patrolling', descRu: 'Патруль', frequencyMultiplier: 1, speedMultiplier: 1 },
    { fromHour: 22, toHour: 4, activity: 'patrolling', descRu: 'Ночной патруль', frequencyMultiplier: 1, speedMultiplier: 1 },
  ];

  it('applyTimeOfDayMultipliers fills multipliers', () => {
    const result = applyTimeOfDayMultipliers(baseEntries, 23);
    expect(result[0].frequencyMultiplier).toBeGreaterThan(1);
    expect(result[0].speedMultiplier).toBeLessThan(1);
  });

  it('activityAtHourWithTime returns correct activity', () => {
    expect(activityAtHourWithTime(baseEntries, 8)).toBe('patrolling');
    expect(activityAtHourWithTime(baseEntries, 23)).toBe('patrolling');
  });

  it('patrolList returns array', () => {
    expect(patrolList().length).toBeGreaterThan(0);
  });
});
