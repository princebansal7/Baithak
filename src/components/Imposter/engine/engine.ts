/**
 * The Imposter game as a pure state machine: createGame() deals a game, reduce() moves it
 * through explicit phases and ignores any action that doesn't fit the current phase
 * (it returns the same state object, so callers and tests can tell nothing happened).
 */
import { imposterCount, MIN_PLAYERS, participants } from './setup';
import { newId, randomInt, Rng, secureRandom, shuffle } from './random';
import { selectPair } from './words';
import {
  CustomPairDraft, GamePlayer, GameState, Role, RosterPlayer, SecretCard, Settings, Tally,
  TieRule, TimerState, VoteRecord, VotingState, WordPair,
} from './types';

/* ─── Dealing a game ───────────────────────────────────────────────────────── */

export interface NewGameArgs {
  roster: RosterPlayer[];
  hostId: string | null;
  hostPlays: boolean;
  settings: Settings;
  pool: WordPair[];
  recent: string[];
  custom: CustomPairDraft | null;
  rng?: Rng;
  now?: number;
}

export function createGame(args: NewGameArgs): { game: GameState; recent: string[] } {
  const { roster, hostId, hostPlays, settings, pool, custom } = args;
  const rng = args.rng ?? secureRandom;
  const now = args.now ?? Date.now();

  const people = participants(roster, hostId, hostPlays);
  if (people.length < MIN_PLAYERS) throw new Error(`At least ${MIN_PLAYERS} players are needed.`);
  const blank = settings.mode === 'blank';

  // 1–2. the word pair
  let recent = args.recent;
  let notice: string | null = null;
  let pair: GameState['pair'];
  if (settings.wordSource === 'custom') {
    if (!custom) throw new Error('Custom words are missing.');
    const words = [custom.wordA.trim(), custom.wordB.trim()];
    if (!words[0] || (!blank && !words[1])) throw new Error('Custom words are missing.');
    const crewIdx = blank && !words[1] ? 0 : custom.crewWord === 'a' ? 0 : custom.crewWord === 'b' ? 1 : randomInt(2, rng);
    pair = {
      id: 'custom',
      category: custom.category.trim() || 'Custom',
      crewWord: words[crewIdx],
      imposterWord: blank ? null : words[1 - crewIdx],
      hint: '',
    };
  } else {
    const picked = selectPair({
      pool, categoryIds: settings.categoryIds, difficulty: settings.difficulty,
      mode: settings.mode, avoidRepeats: settings.avoidRepeats, recent, rng,
    });
    recent = picked.recent;
    notice = picked.notice;
    // 8. which side of the pair the crew gets is random, unless the pair says otherwise
    const crewIdx = picked.pair.directional ? 0 : randomInt(2, rng);
    const words = [picked.pair.wordA, picked.pair.wordB];
    pair = {
      id: picked.pair.id,
      category: picked.pair.category,
      crewWord: words[crewIdx],
      imposterWord: blank ? null : words[1 - crewIdx],
      hint: picked.pair.hint,
    };
  }

  // 3–7. roles: one shuffle decides who the imposters are; words follow the role
  const k = imposterCount(settings, people.length);
  const imposterIds = new Set(shuffle(people.map((p) => p.id), rng).slice(0, k));
  const players: GamePlayer[] = people.map((p) => ({
    id: p.id,
    name: p.name.trim(),
    role: imposterIds.has(p.id) ? 'imposter' : 'crew',
    eliminated: false,
  }));

  const ids = players.map((p) => p.id);
  const game: GameState = {
    v: 1,
    id: newId(rng),
    createdAt: now,
    phase: 'pass',
    settings: { ...settings, imposters: k },
    players,
    hostId,
    hostPlays,
    pair,
    revealOrder: settings.randomRevealOrder ? shuffle(ids, rng) : ids,
    revealIndex: 0,
    round: 0,
    roundInCycle: 0,
    speakerOrder: [],
    speakerIndex: 0,
    timer: freshTimer(settings.timerSeconds),
    voteNumber: 0,
    voting: null,
    results: null,
    lastEliminatedId: null,
    history: [],
    winner: null,
    winReason: null,
    guessCorrect: null,
    notes: '',
    notice,
  };
  return { game, recent };
}

/* ─── Reading the state ────────────────────────────────────────────────────── */

export const playerById = (g: GameState, id: string | null | undefined) => g.players.find((p) => p.id === id);
export const activePlayers = (g: GameState) => g.players.filter((p) => !p.eliminated);
export const imposters = (g: GameState) => g.players.filter((p) => p.role === 'imposter');
export const currentRevealer = (g: GameState) => playerById(g, g.revealOrder[g.revealIndex]);
export const currentVoter = (g: GameState) => (g.voting ? playerById(g, g.voting.voters[g.voting.index]) : undefined);

export function wordFor(g: GameState, playerId: string): string | null {
  const p = playerById(g, playerId);
  if (!p) return null;
  return p.role === 'imposter' ? g.pair.imposterWord : g.pair.crewWord;
}

/** Everything one player is allowed to see on their secret card, for the chosen mode. */
export function secretFor(g: GameState, playerId: string): SecretCard {
  const p = playerById(g, playerId);
  if (!p) throw new Error('Unknown player');
  const s = g.settings;
  const isImp = p.role === 'imposter';
  const knowsRole = s.mode === 'roles' || (isImp && (s.mode === 'informed' || s.mode === 'blank'));
  const category = s.mode === 'mystery' || !s.showCategory ? null : g.pair.category;
  const card: SecretCard = { name: p.name, word: wordFor(g, playerId), category, role: knowsRole ? p.role : null, hint: null, teammates: [] };

  if (isImp && knowsRole) {
    if (s.imposterTeammates) card.teammates = g.players.filter((o) => o.role === 'imposter' && o.id !== p.id).map((o) => o.name);
    if (s.mode === 'blank') {
      // No Word mode: the imposter's only lead is what the host allowed
      card.category = s.blankClue === 'nothing' ? null : g.pair.category;
      card.hint = s.blankClue === 'hint' && g.pair.hint ? g.pair.hint : null;
    } else if (s.imposterHint && g.pair.hint) {
      card.hint = g.pair.hint;
    }
  }
  return card;
}

export function tally(ballots: { targetId: string }[], candidates: string[]): Tally {
  const counts: Record<string, number> = Object.fromEntries(candidates.map((id) => [id, 0]));
  for (const b of ballots) if (b.targetId in counts) counts[b.targetId]++;
  const max = Math.max(0, ...Object.values(counts));
  const top = candidates.filter((id) => counts[id] === max);
  return { counts, top, max, tie: top.length > 1 };
}

export function checkWinner(g: Pick<GameState, 'players' | 'settings' | 'voteNumber'>): { winner: Role; reason: string } | null {
  const active = g.players.filter((p) => !p.eliminated);
  const imps = active.filter((p) => p.role === 'imposter').length;
  const crew = active.length - imps;
  if (imps === 0) return { winner: 'crew', reason: 'Every imposter was caught.' };
  if (imps >= crew) return { winner: 'imposter', reason: 'The imposters now match the crew in number.' };
  if (g.settings.surviveVotes > 0 && g.voteNumber >= g.settings.surviveVotes) {
    return { winner: 'imposter', reason: `The imposters survived ${g.settings.surviveVotes} vote${g.settings.surviveVotes > 1 ? 's' : ''}.` };
  }
  return null;
}

/* ─── Timer: an absolute end time, so backgrounding the tab can't make it drift ── */

export const freshTimer = (seconds: number): TimerState => ({ durationMs: seconds * 1000, endsAt: null, remainingMs: seconds * 1000 });

export const timerRemaining = (t: TimerState, now: number): number =>
  t.endsAt === null ? Math.max(0, t.remainingMs) : Math.max(0, t.endsAt - now);

export const timerRunning = (t: TimerState, now: number): boolean => t.endsAt !== null && t.endsAt > now;

export function timerStep(t: TimerState, op: 'start' | 'pause' | 'reset' | 'end', now: number): TimerState {
  if (t.durationMs <= 0) return t;
  switch (op) {
    case 'start': {
      if (t.endsAt !== null) return t;
      const left = t.remainingMs > 0 ? t.remainingMs : t.durationMs;
      return { ...t, endsAt: now + left, remainingMs: left };
    }
    case 'pause':
      return t.endsAt === null ? t : { ...t, endsAt: null, remainingMs: Math.max(0, t.endsAt - now) };
    case 'reset':
      return { ...t, endsAt: null, remainingMs: t.durationMs };
    case 'end':
      return { ...t, endsAt: null, remainingMs: 0 };
  }
}

/* ─── Moving the game along ────────────────────────────────────────────────── */

export type GameAction =
  | { type: 'reveal' }
  | { type: 'conceal' }
  | { type: 'pass-on' }
  | { type: 'ready' }
  | { type: 'privacy' }
  | { type: 'next-speaker' }
  | { type: 'next-round' }
  | { type: 'timer'; op: 'start' | 'pause' | 'reset' | 'end'; now: number }
  | { type: 'start-voting' }
  | { type: 'voter-ready' }
  | { type: 'cast'; targetId: string }
  | { type: 'next-voter' }
  | { type: 'group-eliminate'; targetId: string | null }
  | { type: 'resolve'; rule?: TieRule; targetId?: string }
  | { type: 'continue' }
  | { type: 'guess'; correct: boolean }
  | { type: 'notes'; text: string }
  | { type: 'dismiss-notice' };

/** Can this voter vote on the current ballot, for this target? Returns an error message or null. */
export function ballotError(v: VotingState, voterId: string, targetId: string): string | null {
  if (!v.voters.includes(voterId)) return "This player can't vote.";
  if (v.ballots.some((b) => b.voterId === voterId)) return 'This player has already voted.';
  if (!v.candidates.includes(targetId)) return "That player can't be voted for.";
  if (targetId === voterId) return "You can't vote for yourself.";
  return null;
}

function startRound(g: GameState, rng: Rng, newCycle: boolean): GameState {
  const speakers = g.players.filter((p) => !p.eliminated || g.settings.eliminatedCanClue).map((p) => p.id);
  // seats go round in roster order, starting from a random player
  const start = randomInt(speakers.length, rng);
  return {
    ...g,
    phase: 'discussion',
    round: g.round + 1,
    roundInCycle: newCycle ? 1 : g.roundInCycle + 1,
    speakerOrder: [...speakers.slice(start), ...speakers.slice(0, start)],
    speakerIndex: 0,
    timer: freshTimer(g.settings.timerSeconds),
    voting: null,
    results: null,
  };
}

function startVoting(g: GameState, candidates: string[], revote: boolean): GameState {
  const voters = g.players.filter((p) => !p.eliminated || g.settings.eliminatedCanVote).map((p) => p.id);
  return {
    ...g,
    phase: 'voting',
    // the round timer stops for the vote; the next round starts a fresh one
    timer: { ...g.timer, endsAt: null },
    voting: { method: g.settings.votingMethod, revote, candidates, voters, index: 0, step: 'pass', ballots: [] },
    results: null,
  };
}

function record(g: GameState, outcome: VoteRecord['outcome'], eliminatedId: string | null): VoteRecord {
  const v = g.voting!;
  return {
    vote: g.voteNumber + 1,
    method: v.method,
    revote: v.revote,
    candidates: v.candidates,
    ballots: v.ballots,
    tally: g.results?.counts ?? {},
    eliminatedId,
    outcome,
  };
}

function eliminate(g: GameState, targetId: string): GameState {
  const vote = g.voteNumber + 1;
  return {
    ...g,
    phase: 'elimination',
    players: g.players.map((p) => (p.id === targetId ? { ...p, eliminated: true, outInVote: vote } : p)),
    history: [...g.history, record(g, 'eliminated', targetId)],
    voteNumber: vote,
    lastEliminatedId: targetId,
    voting: null,
  };
}

function finish(g: GameState, winner: Role, reason: string): GameState {
  return { ...g, phase: 'over', winner, winReason: reason, voting: null, timer: { ...g.timer, endsAt: null } };
}

/** After a vote that put nobody out: maybe the imposters have now survived long enough. */
function noElimination(g: GameState, rng: Rng): GameState {
  const next = { ...g, history: [...g.history, record(g, 'no-elimination', null)], voteNumber: g.voteNumber + 1, lastEliminatedId: null };
  const w = checkWinner(next);
  return w ? finish(next, w.winner, w.reason) : startRound(next, rng, true);
}

export function reduce(g: GameState, a: GameAction, rng: Rng = secureRandom): GameState {
  switch (a.type) {
    /* reveal */
    case 'reveal':
      return g.phase === 'pass' && currentRevealer(g) ? { ...g, phase: 'reveal' } : g;
    case 'conceal':
      return g.phase === 'reveal' ? { ...g, phase: 'pass' } : g;
    case 'pass-on': {
      // hiding the word goes straight to the next player's name; after the last one, to the host
      if (g.phase !== 'reveal') return g;
      const next = g.revealIndex + 1;
      return { ...g, phase: next < g.revealOrder.length ? 'pass' : 'handoff', revealIndex: next };
    }
    case 'ready':
      return g.phase === 'handoff' ? startRound(g, rng, true) : g;
    case 'privacy':
      if (g.phase === 'reveal') return { ...g, phase: 'pass' };
      if (g.phase === 'voting' && g.voting?.step === 'ballot') return { ...g, voting: { ...g.voting, step: 'pass' } };
      return g;

    /* discussion */
    case 'next-speaker':
      return g.phase === 'discussion' && g.speakerIndex < g.speakerOrder.length ? { ...g, speakerIndex: g.speakerIndex + 1 } : g;
    case 'next-round':
      return g.phase === 'discussion' ? startRound(g, rng, false) : g;
    case 'timer':
      return g.phase === 'discussion' ? { ...g, timer: timerStep(g.timer, a.op, a.now) } : g;
    case 'start-voting':
      return g.phase === 'discussion' ? startVoting(g, activePlayers(g).map((p) => p.id), false) : g;

    /* private voting */
    case 'voter-ready':
      return g.phase === 'voting' && g.voting?.method === 'private' && g.voting.step === 'pass'
        ? { ...g, voting: { ...g.voting, step: 'ballot' } } : g;
    case 'cast': {
      const v = g.voting;
      if (g.phase !== 'voting' || v?.method !== 'private' || v.step !== 'ballot') return g;
      const voterId = v.voters[v.index];
      if (ballotError(v, voterId, a.targetId)) return g;
      const ballots = [...v.ballots, { voterId, targetId: a.targetId }];
      // straight on to the next voter's name; after the last vote, a screen to gather everyone
      return v.index + 1 < v.voters.length
        ? { ...g, voting: { ...v, index: v.index + 1, step: 'pass', ballots } }
        : { ...g, voting: { ...v, step: 'handoff', ballots } };
    }
    case 'next-voter': {
      const v = g.voting;
      if (g.phase !== 'voting' || v?.method !== 'private' || v.step !== 'handoff') return g;
      return { ...g, phase: 'results', results: tally(v.ballots, v.candidates) };
    }

    /* group voting */
    case 'group-eliminate': {
      const v = g.voting;
      if (g.phase !== 'voting' || v?.method !== 'group') return g;
      if (a.targetId === null) return noElimination(g, rng);
      return v.candidates.includes(a.targetId) ? eliminate(g, a.targetId) : g;
    }

    /* results of a private vote */
    case 'resolve': {
      const r = g.results;
      if (g.phase !== 'results' || !r || !g.voting) return g;
      if (!r.tie) return eliminate(g, r.top[0]);
      switch (a.rule) {
        case 'revote': {
          const withRecord = { ...g, history: [...g.history, record(g, 'revote', null)] };
          return startVoting(withRecord, r.top, true);
        }
        case 'discuss':
          return startRound({ ...g, history: [...g.history, record(g, 'discuss', null)] }, rng, true);
        case 'none':
          return noElimination(g, rng);
        case 'host':
          return a.targetId && r.top.includes(a.targetId) ? eliminate(g, a.targetId) : g;
        default:
          return g;
      }
    }

    case 'continue': {
      if (g.phase !== 'elimination') return g;
      const w = checkWinner(g);
      if (!w) return startRound(g, rng, true);
      if (w.winner === 'crew' && g.settings.finalGuess) return { ...g, phase: 'guess', winner: null, winReason: w.reason };
      return finish(g, w.winner, w.reason);
    }

    case 'guess':
      if (g.phase !== 'guess') return g;
      return a.correct
        ? { ...finish(g, 'imposter', "The imposters guessed the crew's word at the last moment."), guessCorrect: true }
        : { ...finish(g, 'crew', `${g.winReason ?? 'Every imposter was caught.'} Their last guess missed.`), guessCorrect: false };

    case 'notes':
      return { ...g, notes: a.text.slice(0, 2000) };
    case 'dismiss-notice':
      return g.notice ? { ...g, notice: null } : g;
  }
}
