import {
  DIFFICULTY_MODIFIERS,
  difficultyModifier,
  canAcceptQuest,
  scaledReward,
  scaledEnemyHp,
  scaledEnemyDamage,
  difficultyColor,
} from '../../../shared/questDifficulty';

describe('quest difficulty', () => {
  it('has all 5 difficulties', () => {
    expect(Object.keys(DIFFICULTY_MODIFIERS).length).toBe(5);
  });

  it('difficultyModifier returns correct modifier', () => {
    const mod = difficultyModifier('hard');
    expect(mod.expMultiplier).toBe(1.3);
    expect(mod.minPlayerLevel).toBe(10);
  });

  it('canAcceptQuest checks level', () => {
    expect(canAcceptQuest('easy', 1)).toBe(true);
    expect(canAcceptQuest('legendary', 1)).toBe(false);
    expect(canAcceptQuest('legendary', 50)).toBe(true);
  });

  it('scaledReward applies multiplier', () => {
    expect(scaledReward(100, 'normal', 'exp')).toBe(100);
    expect(scaledReward(100, 'hard', 'exp')).toBe(130);
    expect(scaledReward(100, 'legendary', 'gold')).toBe(200);
  });

  it('scaledEnemyHp applies multiplier', () => {
    expect(scaledEnemyHp(100, 'normal')).toBe(100);
    expect(scaledEnemyHp(100, 'hard')).toBe(150);
  });

  it('scaledEnemyDamage applies multiplier', () => {
    expect(scaledEnemyDamage(100, 'normal')).toBe(100);
    expect(scaledEnemyDamage(100, 'legendary')).toBe(200);
  });

  it('difficultyColor returns color', () => {
    expect(difficultyColor('easy')).toBe('#1eff00');
    expect(difficultyColor('legendary')).toBe('#ff8000');
  });
});