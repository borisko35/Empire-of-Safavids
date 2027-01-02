import {
  actionAtHour,
  defaultDailySchedule,
  dailyLifeList,
} from '../../../shared/npcDailyLife';

describe('npc daily life', () => {
  it('actionAtHour returns waking at hour 7', () => {
    const action = actionAtHour(defaultDailySchedule, 7);
    expect(action).toBe('waking');
  });

  it('actionAtHour returns working at hour 10', () => {
    const action = actionAtHour(defaultDailySchedule, 10);
    expect(action).toBe('working');
  });

  it('actionAtHour returns eating at hour 12', () => {
    const action = actionAtHour(defaultDailySchedule, 12);
    expect(action).toBe('eating');
  });

  it('actionAtHour returns sleeping at hour 23', () => {
    const action = actionAtHour(defaultDailySchedule, 23);
    expect(action).toBe('sleeping');
  });

  it('dailyLifeList returns categories', () => {
    expect(dailyLifeList().length).toBe(4);
  });
});
