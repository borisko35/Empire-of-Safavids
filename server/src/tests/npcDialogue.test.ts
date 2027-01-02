import {
  merchantDialogue,
  scholarDialogue,
  healerDialogue,
  defaultDialogue,
  dialogueList,
} from '../../../shared/npcDialogue';

describe('npc dialogue', () => {
  it('merchantDialogue returns line', () => {
    const line = merchantDialogue(10);
    expect(line).toHaveProperty('speaker');
    expect(line).toHaveProperty('textRu');
    expect(line.speaker).toBe('merchant');
  });

  it('scholarDialogue returns line', () => {
    const line = scholarDialogue(10);
    expect(line.speaker).toBe('scholar');
    expect(typeof line.textRu).toBe('string');
  });

  it('healerDialogue returns line', () => {
    const line = healerDialogue(10);
    expect(line.speaker).toBe('healer');
  });

  it('defaultDialogue returns line for merchant', () => {
    const line = defaultDialogue('merchant');
    expect(line.speaker).toBe('merchant');
  });

  it('defaultDialogue returns line for guard', () => {
    const line = defaultDialogue('guard');
    expect(line.speaker).toBe('guard');
  });

  it('dialogueList returns list', () => {
    expect(dialogueList().length).toBe(4);
  });
});
