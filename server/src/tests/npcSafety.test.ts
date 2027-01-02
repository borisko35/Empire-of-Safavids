import {
  generateNpc,
} from '../../../shared/npcPopulation';
import {
  isCombatAllowed,
  canAttack,
  canTakeDamage,
  canPvp,
  isPeaceful,
  safetyDesc,
  childSafetyRules,
} from '../../../shared/npcSafety';

describe('npc safety', () => {
  const child = generateNpc('c1', 'Хасан', 'child', 8, 'student', 'home1');
  const adult = generateNpc('a1', 'Али', 'male', 35, 'blacksmith', 'home1');

  it('children are not combat allowed', () => {
    expect(isCombatAllowed(child)).toBe(false);
    expect(canAttack(child)).toBe(false);
    expect(canTakeDamage(child)).toBe(false);
    expect(canPvp(child)).toBe(false);
  });

  it('adults are combat allowed', () => {
    expect(isCombatAllowed(adult)).toBe(true);
    expect(canAttack(adult)).toBe(true);
    expect(canTakeDamage(adult)).toBe(true);
    expect(canPvp(adult)).toBe(true);
  });

  it('isPeaceful returns true for children', () => {
    expect(isPeaceful(child)).toBe(true);
    expect(isPeaceful(adult)).toBe(false);
  });

  it('safetyDesc returns correct text', () => {
    expect(safetyDesc(child)).toContain('Дети');
    expect(safetyDesc(adult)).toContain('Боевой');
  });

  it('childSafetyRules returns list', () => {
    const rules = childSafetyRules();
    expect(rules.length).toBeGreaterThan(0);
  });
});
