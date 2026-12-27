import { RAW_CATEGORIES, RawCategory } from '../data/wordPairs';
import { pick, Rng } from './random';
import { Difficulty, Mode, WordPair } from './types';

export const RANDOM_MIX = 'random-mix';
export const CUSTOM_CATEGORY_ID = 'my-words';
const RECENT_LIMIT = 600;

export interface CategoryInfo {
  id: string;
  name: string;
  emoji: string;
  count: number;
}

export function buildPairs(raw: readonly RawCategory[]): WordPair[] {
  return raw.flatMap((c) =>
    c.pairs.map(([wordA, wordB, difficulty, hint, directional], i) => ({
      id: `${c.id}-${String(i + 1).padStart(3, '0')}`,
      categoryId: c.id,
      category: c.name,
      wordA,
      wordB,
      difficulty,
      hint,
      directional: !!directional,
    }))
  );
}

export const DECK: WordPair[] = buildPairs(RAW_CATEGORIES);

export function categoryList(pool: WordPair[]): CategoryInfo[] {
  const out: CategoryInfo[] = RAW_CATEGORIES.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, count: 0 }));
  const custom: CategoryInfo = { id: CUSTOM_CATEGORY_ID, name: 'My words', emoji: '✍️', count: 0 };
  for (const p of pool) {
    const c = out.find((x) => x.id === p.categoryId) ?? (p.categoryId === CUSTOM_CATEGORY_ID ? custom : null);
    if (c) c.count++;
  }
  return custom.count ? [...out, custom] : out;
}

/** Random Mix covers every built-in category (saved custom words only when picked on purpose). */
export function poolFor(pool: WordPair[], categoryIds: string[]): WordPair[] {
  const all = categoryIds.includes(RANDOM_MIX);
  return pool.filter((p) => (all ? p.categoryId !== CUSTOM_CATEGORY_ID : false) || categoryIds.includes(p.categoryId));
}

export interface PairPick {
  pair: WordPair;
  recent: string[];
  notice: string | null;
}

/**
 * Picks a category from the selection, then a pair inside it, so a big category
 * doesn't crowd out a small one. Skips recently played pairs when asked; if every pair
 * in the selection has been played, the pile starts over (with a notice) instead of failing.
 */
export function selectPair(args: {
  pool: WordPair[];
  categoryIds: string[];
  difficulty: Difficulty | 'any';
  mode: Mode;
  avoidRepeats: boolean;
  recent: string[];
  rng: Rng;
}): PairPick {
  const { pool, categoryIds, difficulty, mode, avoidRepeats, rng } = args;
  let recent = args.recent;
  const notices: string[] = [];

  const inCategories = poolFor(pool, categoryIds);
  if (!inCategories.length) throw new Error('No word pairs in the selected categories.');

  let candidates = inCategories;
  if (difficulty !== 'any') {
    const level = inCategories.filter((p) => p.difficulty === difficulty);
    if (level.length) candidates = level;
    else notices.push(`No ${difficulty} pairs in these categories, so any level was used.`);
  } else if (mode === 'mystery') {
    // Mystery mode leans on close pairs.
    const tricky = inCategories.filter((p) => p.difficulty !== 'easy');
    if (tricky.length) candidates = tricky;
  }

  if (avoidRepeats) {
    const played = new Set(recent);
    const fresh = candidates.filter((p) => !played.has(p.id));
    if (fresh.length) candidates = fresh;
    else {
      const ids = new Set(candidates.map((p) => p.id));
      recent = recent.filter((id) => !ids.has(id));
      notices.push("You've played every pair in these categories, so the pile has been reshuffled.");
    }
  }

  const categories = Array.from(new Set(candidates.map((p) => p.categoryId)));
  const category = pick(categories, rng);
  const pair = pick(candidates.filter((p) => p.categoryId === category), rng);
  return {
    pair,
    recent: [...recent.filter((id) => id !== pair.id), pair.id].slice(-RECENT_LIMIT),
    notice: notices.length ? notices.join(' ') : null,
  };
}

/* ─── Saved custom pairs: validation and JSON import ─────────────────────── */

export function validateCustomPair(wordA: string, wordB: string, existing: WordPair[] = []): string | null {
  const a = wordA.trim();
  const b = wordB.trim();
  if (!a || !b) return 'Enter both words.';
  if (a.length > 40 || b.length > 40) return 'Keep each word under 40 characters.';
  if (a.toLocaleLowerCase() === b.toLocaleLowerCase()) return 'The two words need to be different.';
  const k = pairKey(a, b);
  if (existing.some((p) => pairKey(p.wordA, p.wordB) === k)) return 'You already saved that pair.';
  return null;
}

const pairKey = (a: string, b: string) => [a.trim().toLocaleLowerCase(), b.trim().toLocaleLowerCase()].sort().join('|');

export function makeCustomPair(wordA: string, wordB: string, hint: string, id: string): WordPair {
  return {
    id: `${CUSTOM_CATEGORY_ID}-${id}`,
    categoryId: CUSTOM_CATEGORY_ID,
    category: 'My words',
    wordA: wordA.trim(),
    wordB: wordB.trim(),
    difficulty: 'medium',
    hint: hint.trim(),
    directional: false,
  };
}

/**
 * Accepts either an array of pairs or `{ pairs: [...] }`, with wordA/wordB (or a/b) fields.
 * Invalid rows and duplicates are skipped and counted, never thrown.
 */
export function importCustomPairs(
  json: string,
  existing: WordPair[],
  makeId: () => string
): { added: WordPair[]; skipped: number; error: string | null } {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { added: [], skipped: 0, error: "That file isn't valid JSON." };
  }
  const rows = Array.isArray(data) ? data : (data as { pairs?: unknown })?.pairs;
  if (!Array.isArray(rows)) return { added: [], skipped: 0, error: 'Expected a list of word pairs.' };

  const added: WordPair[] = [];
  let skipped = 0;
  for (const row of rows) {
    const r = (row ?? {}) as Record<string, unknown>;
    const a = typeof r.wordA === 'string' ? r.wordA : typeof r.a === 'string' ? r.a : '';
    const b = typeof r.wordB === 'string' ? r.wordB : typeof r.b === 'string' ? r.b : '';
    const hint = typeof r.hint === 'string' ? r.hint : '';
    if (validateCustomPair(a, b, [...existing, ...added])) {
      skipped++;
      continue;
    }
    added.push(makeCustomPair(a, b, hint, makeId()));
  }
  return { added, skipped, error: null };
}

export function exportCustomPairs(pairs: WordPair[]): string {
  return JSON.stringify(
    { game: 'imposter', version: 1, pairs: pairs.map(({ wordA, wordB, hint }) => ({ wordA, wordB, hint })) },
    null,
    2
  );
}
