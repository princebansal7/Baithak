/**
 * Saving and restoring Imposter in localStorage.
 *
 * localStorage is readable by anyone holding the device (dev tools, for one), so this
 * keeps a game from being lost on refresh. It doesn't keep the words secret from a
 * determined snoop.
 */
import { DEFAULT_SETTINGS } from './setup';
import { EMPTY_BOARD, GameRecord, Scoreboard } from './scoring';
import { GameState, Phase, Settings } from './types';

export const STORAGE = {
  game: 'imposter-game-v1',
  roster: 'imposter-roster-v1',
  settings: 'imposter-settings-v1',
  scores: 'imposter-scores-v1',
  recent: 'imposter-recent-v1',
  custom: 'imposter-custom-pairs-v1',
  draft: 'imposter-custom-draft-v1',
} as const;

const PHASES: Phase[] = ['pass', 'reveal', 'handoff', 'discussion', 'voting', 'results', 'elimination', 'guess', 'over'];

/** Fills in settings added since the data was saved and drops values of the wrong type. */
export function normalizeSettings(raw: unknown): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
    const def = DEFAULT_SETTINGS[k];
    const val = r[k];
    if (Array.isArray(def) ? Array.isArray(val) && val.every((x) => typeof x === 'string') : typeof val === typeof def) {
      (out as unknown as Record<string, unknown>)[k] = val;
    }
  }
  return out;
}

/**
 * Restores a saved game, or returns null if it's missing, from another version, or damaged.
 * A refresh never lands on a secret: a word on screen goes back behind the privacy
 * screen, and a half-finished private ballot starts that voter over.
 */
export function restoreGame(json: string | null): GameState | null {
  if (!json) return null;
  let g: GameState;
  try {
    g = JSON.parse(json);
  } catch {
    return null;
  }
  const ok =
    g && g.v === 1 && typeof g.id === 'string' && PHASES.includes(g.phase) &&
    Array.isArray(g.players) && g.players.length >= 3 &&
    g.players.every((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && (p.role === 'crew' || p.role === 'imposter')) &&
    g.pair && typeof g.pair.crewWord === 'string' &&
    Array.isArray(g.revealOrder) && Array.isArray(g.history);
  if (!ok) return null;
  if ((g.phase === 'voting' || g.phase === 'results') && !g.voting) return null;

  g = { ...g, settings: normalizeSettings(g.settings) };
  if (g.phase === 'reveal') g = { ...g, phase: 'pass' };
  if (g.phase === 'voting' && g.voting?.step === 'ballot') g = { ...g, voting: { ...g.voting, step: 'pass' } };
  // saves from before passing went straight to the next player
  if (g.phase === 'handoff' && g.revealIndex < g.revealOrder.length) g = { ...g, phase: 'pass' };
  const v = g.voting;
  if (g.phase === 'voting' && v?.step === 'handoff' && v.index + 1 < v.voters.length) g = { ...g, voting: { ...v, index: v.index + 1, step: 'pass' } };
  return g;
}

export function restoreScores(json: string | null): Scoreboard {
  try {
    const b = json ? JSON.parse(json) : null;
    if (b && typeof b.games === 'number' && b.players && typeof b.players === 'object' && Array.isArray(b.counted)) {
      // game-by-game history is extra: drop a damaged game rather than the whole board
      const okRows = (rows: unknown) => Array.isArray(rows) && rows.every((r) => r && typeof r.name === 'string' && typeof r.points === 'number' && Array.isArray(r.items));
      let history: GameRecord[] = Array.isArray(b.history)
        ? b.history.filter((h: GameRecord) => h && typeof h.number === 'number' && (h.winner === 'crew' || h.winner === 'imposter') && okRows(h.rows))
        : [];
      // boards saved before the history kept only the last game's scorecard
      if (!Array.isArray(b.history) && b.last && (b.last.winner === 'crew' || b.last.winner === 'imposter') && okRows(b.last.rows)) {
        history = [{ id: 'earlier', number: b.games, at: 0, winner: b.last.winner, category: '', crewWord: '', imposterWord: null, rows: b.last.rows }];
      }
      delete b.last;
      return { ...b, history };
    }
  } catch {
    /* fall through */
  }
  return EMPTY_BOARD;
}

export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: unknown): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the game still works, it just won't survive a refresh */
  }
}
