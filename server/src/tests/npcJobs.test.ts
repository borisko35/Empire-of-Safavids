import {
  jobByType,
  canWork,
  jobList,
} from '../../../shared/npcJobs';

describe('npc jobs', () => {
  it('jobByType returns job', () => {
    const job = jobByType('merchant');
    expect(job).not.toBeNull();
    expect(job?.nameRu).toBe('Купец');
  });

  it('canWork checks age', () => {
    const job = jobByType('merchant')!;
    expect(canWork(job, 20)).toBe(true);
    expect(canWork(job, 15)).toBe(false);
  });

  it('jobList returns all types', () => {
    expect(jobList().length).toBe(7);
  });
});
