import {
  createComboState,
  registerHit,
  comboDamage,
  isComboActive,
  resetCombo,
  isComboComplete,
  comboSkillBonus,
  comboDesc,
} from '../../../shared/comboSystem';

describe('combo system', () => {
  it('createComboState returns initial state', () => {
    const state = createComboState();
    expect(state.hits).toBe(0);
    expect(state.active).toBe(false);
    expect(state.totalDamage).toBe(0);
  });

  it('registerHit increases hit count', () => {
    const state = createComboState();
    const newState = registerHit(state, 100, 1000);
    expect(newState.hits).toBe(1);
    expect(newState.active).toBe(true);
  });

  it('comboDamage applies multiplier', () => {
    expect(comboDamage(100, 1)).toBe(100);
    expect(comboDamage(100, 2)).toBe(110);
    expect(comboDamage(100, 3)).toBe(150);
  });

  it('isComboActive checks time window', () => {
    const state = registerHit(createComboState(), 100, 1000);
    expect(isComboActive(state, 1500)).toBe(true);
    expect(isComboActive(state, 3000)).toBe(false);
  });

  it('resetCombo clears state', () => {
    const state = resetCombo();
    expect(state.hits).toBe(0);
    expect(state.active).toBe(false);
  });

  it('isComboComplete checks max hits', () => {
    let state = createComboState();
    state = registerHit(state, 100, 1000);
    state = registerHit(state, 100, 1500);
    state = registerHit(state, 100, 2000);
    expect(isComboComplete(state)).toBe(true);
  });

  it('comboSkillBonus returns correct values', () => {
    expect(comboSkillBonus('combo_master')).toBe(0.2);
    expect(comboSkillBonus('fury')).toBe(0.25);
    expect(comboSkillBonus('unknown')).toBe(0);
  });

  it('comboDesc returns description', () => {
    expect(comboDesc(3, 360)).toContain('Комбо x3');
    expect(comboDesc(0, 0)).toContain('Нет комбо');
  });
});