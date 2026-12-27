/**
 * Default player names, used by every game that needs players. Pick a number of players and
 * the names fill in from this list (then "Player 15", "Player 16", …), so typing names is optional.
 */
export const DEFAULT_NAMES = [
  'Prince', 'Prashant', 'Geeky', 'Ujjwal', 'Orro', 'Vikrant', 'Utkarsh',
  'Aayush', 'Mona', 'Radhika', 'Shraddha', 'Rajshree', 'Shuchi', 'Sangeeta',
];

export const DEFAULT_PLAYER_COUNT = 6;

export const defaultName = (i: number) => DEFAULT_NAMES[i] ?? `Player ${i + 1}`;

/**
 * Grows or shrinks a list of names to `n`. Shrinking drops names from the end; growing
 * keeps every existing name and adds the next default names that aren't already taken.
 */
export function resizeNames(current: string[], n: number): string[] {
  if (n <= current.length) return current.slice(0, Math.max(0, n));
  const taken = new Set(current.map((s) => s.trim().toLowerCase()));
  const out = current.slice();
  for (let i = 0; out.length < n; i++) {
    const name = defaultName(i);
    if (taken.has(name.toLowerCase())) continue;
    taken.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}

export const defaultNames = (n: number = DEFAULT_PLAYER_COUNT) => resizeNames([], n);
