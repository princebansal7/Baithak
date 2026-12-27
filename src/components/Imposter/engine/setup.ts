import { RosterPlayer, Settings } from './types';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const MAX_NAME = 24;

export const DEFAULT_SETTINGS: Settings = {
  mode: 'classic',
  autoImposters: true,
  imposters: 1,
  wordSource: 'deck',
  categoryIds: ['random-mix'],
  difficulty: 'any',
  clueRounds: 1,
  timerSeconds: 60,
  randomRevealOrder: true,
  showCategory: true,
  avoidRepeats: true,
  imposterHint: false,
  imposterTeammates: false,
  blankClue: 'category',
  votingMethod: 'group',
  tieRule: 'revote',
  revealOnElimination: true,
  eliminatedCanClue: false,
  eliminatedCanVote: false,
  showVotes: true,
  finalGuess: false,
  surviveVotes: 0,
  scoring: true,
};

/** 1 imposter for 3–5 players, 2 for 6–9, 3 for 10 or more. */
export function recommendedImposters(players: number): number {
  const n = players <= 5 ? 1 : players <= 9 ? 2 : 3;
  return Math.min(n, maxImposters(players));
}

/** Imposters must start outnumbered, or they'd win before anyone speaks. */
export function maxImposters(players: number): number {
  return Math.max(1, Math.ceil(players / 2) - 1);
}

export function imposterCount(settings: Settings, players: number): number {
  if (settings.autoImposters) return recommendedImposters(players);
  return Math.min(Math.max(1, Math.round(settings.imposters)), maxImposters(players));
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/** Returns an error message, or null if the name can be used. */
export function validateName(name: string, roster: RosterPlayer[], exceptId?: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Type a name first.';
  if (trimmed.length > MAX_NAME) return `Keep names under ${MAX_NAME + 1} characters.`;
  if (roster.some((p) => p.id !== exceptId && key(p.name) === key(trimmed))) return `${trimmed} is already playing.`;
  return null;
}

/**
 * Splits "Asha, Ben, Chetan" (commas or new lines) into names that can be added.
 * Skips blanks silently, and reports duplicates and names that don't fit.
 */
export function parseNames(input: string, roster: RosterPlayer[]): { names: string[]; skipped: string[] } {
  const names: string[] = [];
  const skipped: string[] = [];
  const taken = new Set(roster.map((p) => key(p.name)));
  for (const raw of input.split(/[,\n]/)) {
    const name = raw.trim().replace(/\s+/g, ' ');
    if (!name) continue;
    if (taken.has(key(name)) || name.length > MAX_NAME || roster.length + names.length >= MAX_PLAYERS) {
      skipped.push(name);
      continue;
    }
    taken.add(key(name));
    names.push(name);
  }
  return { names, skipped };
}

/** The people who actually get a word: everyone, minus the host if they're only running the game. */
export function participants(roster: RosterPlayer[], hostId: string | null, hostPlays: boolean): RosterPlayer[] {
  return hostPlays || !hostId ? roster : roster.filter((p) => p.id !== hostId);
}

export interface SetupIssue {
  level: 'error' | 'warning';
  message: string;
}

export function validateSetup(args: {
  roster: RosterPlayer[];
  hostId: string | null;
  hostPlays: boolean;
  settings: Settings;
  /** pairs available for the selected categories */
  availablePairs: number;
  custom: { wordA: string; wordB: string } | null;
}): SetupIssue[] {
  const { roster, hostId, hostPlays, settings, availablePairs, custom } = args;
  const issues: SetupIssue[] = [];
  const n = participants(roster, hostId, hostPlays).length;

  if (n < MIN_PLAYERS) {
    issues.push({
      level: 'error',
      message: `You need at least ${MIN_PLAYERS} players${!hostPlays && hostId ? ' besides the host' : ''}. ${n} so far.`,
    });
  }
  if (roster.length > MAX_PLAYERS) issues.push({ level: 'error', message: `${MAX_PLAYERS} players is the most this game can handle.` });

  const seen = new Set<string>();
  for (const p of roster) {
    if (!p.name.trim()) issues.push({ level: 'error', message: 'One of the players has no name.' });
    else if (seen.has(key(p.name))) issues.push({ level: 'error', message: `${p.name.trim()} is on the list twice.` });
    seen.add(key(p.name));
  }

  if (n >= MIN_PLAYERS) {
    const max = maxImposters(n);
    if (!settings.autoImposters && settings.imposters > max) {
      issues.push({ level: 'warning', message: `${n} players can have at most ${max} imposter${max > 1 ? 's' : ''}, so the game will use ${max}.` });
    } else if (!settings.autoImposters && settings.imposters > recommendedImposters(n)) {
      issues.push({ level: 'warning', message: `${settings.imposters} imposters is a lot for ${n} players. ${recommendedImposters(n)} keeps it balanced.` });
    }
  }

  if (settings.wordSource === 'custom') {
    const a = custom?.wordA.trim() ?? '';
    const b = custom?.wordB.trim() ?? '';
    if (!a || (!b && settings.mode !== 'blank')) issues.push({ level: 'error', message: 'Enter both words for your custom pair.' });
    else if (a.toLocaleLowerCase() === b.toLocaleLowerCase()) issues.push({ level: 'error', message: 'The two custom words need to be different.' });
  } else {
    if (!settings.categoryIds.length) issues.push({ level: 'error', message: 'Pick at least one category.' });
    else if (availablePairs === 0) issues.push({ level: 'error', message: 'The selected categories have no word pairs. Pick another category.' });
  }
  return issues;
}
