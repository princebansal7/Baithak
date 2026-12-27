import { describe, expect, it } from 'vitest';
import { DEFAULT_NAMES, defaultNames, resizeNames } from './players';

describe('default player names', () => {
  it('fills in the group in order, then Player 15, Player 16…', () => {
    expect(defaultNames(3)).toEqual(['Prince', 'Prashant', 'Geeky']);
    const many = defaultNames(16);
    expect(many.slice(0, 14)).toEqual(DEFAULT_NAMES);
    expect(many.slice(14)).toEqual(['Player 15', 'Player 16']);
  });

  it('keeps existing names and renames when growing, and skips names already taken', () => {
    expect(resizeNames(['Asha', 'prashant'], 4)).toEqual(['Asha', 'prashant', 'Prince', 'Geeky']);
  });

  it('drops names from the end when shrinking', () => {
    expect(resizeNames(['A', 'B', 'C'], 1)).toEqual(['A']);
    expect(resizeNames(['A'], 0)).toEqual([]);
  });

  it('never produces duplicates', () => {
    const names = resizeNames(['Player 15', 'Prince'], 20);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBe(20);
  });
});
