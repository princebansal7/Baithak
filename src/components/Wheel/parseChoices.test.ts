import { describe, expect, it } from 'vitest';
import { parseChoiceLines } from './parseChoices';

describe('parseChoiceLines', () => {
  it('reads names alone, or names with a description after a colon or a dash', () => {
    expect(parseChoiceLines('Pizza\n\n  Biryani  \nHot Seat: Answer every question\nCharades - Act out a movie\nNever Ever – Own up')).toEqual([
      { label: 'Pizza' },
      { label: 'Biryani' },
      { label: 'Hot Seat', description: 'Answer every question' },
      { label: 'Charades', description: 'Act out a movie' },
      { label: 'Never Ever', description: 'Own up' },
    ]);
  });

  it('keeps hyphenated names whole and splits only once', () => {
    expect(parseChoiceLines('Spider-Man\nT-shirt day: Wear a silly T-shirt: any colour')).toEqual([
      { label: 'Spider-Man' },
      { label: 'T-shirt day', description: 'Wear a silly T-shirt: any colour' },
    ]);
  });

  it('skips lines with no name and drops an empty description', () => {
    expect(parseChoiceLines(': no name\nDosa:')).toEqual([{ label: 'Dosa' }]);
  });

  it('caps names at 60 and descriptions at 140 characters', () => {
    const [c] = parseChoiceLines(`${'n'.repeat(80)}: ${'d'.repeat(200)}`);
    expect(c.label).toHaveLength(60);
    expect(c.description).toHaveLength(140);
  });
});
