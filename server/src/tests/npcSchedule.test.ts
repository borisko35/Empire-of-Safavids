import {
  NPC_SCHEDULES,
  scheduleForNpcType,
  activityAtHour,
  isNpcActive,
  npcTypes,
} from '../../../shared/npcSchedule';

describe('NPC daily schedule', () => {
  it('has at least 5 schedules', () => {
    expect(NPC_SCHEDULES.length).toBeGreaterThanOrEqual(5);
  });

  it('all npcTypes are unique', () => {
    const types = NPC_SCHEDULES.map((s) => s.npcType);
    expect(new Set(types).size).toBe(types.length);
  });

  it('scheduleForNpcType returns correct schedule', () => {
    const s = scheduleForNpcType('merchant');
    expect(s).not.toBeNull();
    expect(s!.npcType).toBe('merchant');
  });

  it('scheduleForNpcType returns null for unknown', () => {
    expect(scheduleForNpcType('nonexistent')).toBeNull();
  });

  it('activityAtHour returns trading for merchant at noon', () => {
    const s = scheduleForNpcType('merchant')!;
    expect(activityAtHour(s, 12)).toBe('trading');
  });

  it('activityAtHour returns sleeping for merchant at midnight', () => {
    const s = scheduleForNpcType('merchant')!;
    expect(activityAtHour(s, 0)).toBe('sleeping');
  });

  it('isNpcActive returns false when sleeping', () => {
    const s = scheduleForNpcType('merchant')!;
    expect(isNpcActive(s, 0)).toBe(false);
  });

  it('isNpcActive returns true when working', () => {
    const s = scheduleForNpcType('farmer')!;
    expect(isNpcActive(s, 10)).toBe(true);
  });

  it('npcTypes returns all types', () => {
    const types = npcTypes();
    expect(types.length).toBe(NPC_SCHEDULES.length);
    expect(types).toContain('merchant');
    expect(types).toContain('guard');
  });

  it('overnight entry works (night_guard at midnight)', () => {
    const s = scheduleForNpcType('night_guard')!;
    expect(activityAtHour(s, 0)).toBe('patrolling');
  });
});