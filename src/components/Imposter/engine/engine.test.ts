import { describe, expect, it } from 'vitest';
import { seededRandom, shuffle, Rng } from './random';
import {
  DEFAULT_SETTINGS, maxImposters, parseNames, participants, recommendedImposters, validateName, validateSetup,
} from './setup';
import {
  activePlayers, ballotError, checkWinner, createGame, currentRevealer, currentVoter, GameAction, reduce, secretFor,
  tally, timerRemaining, timerStep, freshTimer, wordFor,
} from './engine';
import { DECK, categoryList, importCustomPairs, poolFor, RANDOM_MIX, selectPair, validateCustomPair, makeCustomPair } from './words';
import { applyGame, EMPTY_BOARD, pointsForGame } from './scoring';
import { normalizeSettings, restoreGame, restoreScores } from './persistence';
import { GameState, RosterPlayer, Settings, WordPair } from './types';

const roster = (n: number): RosterPlayer[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: ['Prince', 'Orro', 'Geeky', 'Divya', 'Esha', 'Farhan', 'Gauri', 'Harsh', 'Isha', 'Jay', 'Kabir', 'Leela'][i] ?? `P${i + 1}` }));

const POOL: WordPair[] = [
  { id: 'veg-1', categoryId: 'vegetables', category: 'Vegetables', wordA: 'Cucumber', wordB: 'Zucchini', difficulty: 'medium', hint: 'Long green vegetables', directional: false },
  { id: 'veg-2', categoryId: 'vegetables', category: 'Vegetables', wordA: 'Potato', wordB: 'Sweet Potato', difficulty: 'easy', hint: 'Starchy roots', directional: false },
  { id: 'tech-1', categoryId: 'technology', category: 'Technology', wordA: 'Laptop', wordB: 'Tablet', difficulty: 'easy', hint: 'Portable screens', directional: false },
  { id: 'tech-2', categoryId: 'technology', category: 'Technology', wordA: 'Router', wordB: 'Modem', difficulty: 'hard', hint: 'Internet boxes', directional: false },
  { id: 'fruit-1', categoryId: 'fruits', category: 'Fruits', wordA: 'Orange', wordB: 'Tangerine', difficulty: 'medium', hint: 'Citrus', directional: false },
];

const settings = (over: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...over });

function deal(n: number, over: Partial<Settings> = {}, seed = 1, hostPlays = true) {
  return createGame({
    roster: roster(n), hostId: 'p1', hostPlays, settings: settings({ categoryIds: ['vegetables', 'technology'], ...over }),
    pool: POOL, recent: [], custom: null, rng: seededRandom(seed), now: 1000,
  }).game;
}

/** Applies actions in order and fails loudly if one of them is ignored. */
function run(g: GameState, actions: GameAction[], rng: Rng = seededRandom(7)): GameState {
  for (const a of actions) {
    const next = reduce(g, a, rng);
    if (next === g) throw new Error(`Action ${JSON.stringify(a)} was ignored in phase ${g.phase}`);
    g = next;
  }
  return g;
}

function revealAll(g: GameState): GameState {
  while (g.phase === 'pass') g = run(g, [{ type: 'reveal' }, { type: 'pass-on' }]);
  return run(g, [{ type: 'ready' }]);
}

/** Private voting: everyone votes for whoever `choose` says. */
function privateVote(g: GameState, choose: (voterId: string, candidates: string[]) => string): GameState {
  while (g.phase === 'voting') {
    const v = g.voting!;
    const voter = v.voters[v.index];
    g = run(g, [{ type: 'voter-ready' }, { type: 'cast', targetId: choose(voter, v.candidates) }]);
    if (g.voting?.step === 'handoff') g = run(g, [{ type: 'next-voter' }]);
  }
  return g;
}

/* ─── Randomness ───────────────────────────────────────────────────────────── */

describe('randomness', () => {
  it('shuffles into a permutation without changing the input', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, seededRandom(3));
    expect(out.slice().sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is repeatable with the same seed', () => {
    expect(shuffle([1, 2, 3, 4, 5], seededRandom(42))).toEqual(shuffle([1, 2, 3, 4, 5], seededRandom(42)));
  });

  it('gives every ordering about the same chance (Fisher–Yates, no sort bias)', () => {
    const rng = seededRandom(99);
    const counts: Record<string, number> = {};
    const trials = 60000;
    for (let i = 0; i < trials; i++) {
      const k = shuffle(['a', 'b', 'c'], rng).join('');
      counts[k] = (counts[k] ?? 0) + 1;
    }
    expect(Object.keys(counts)).toHaveLength(6);
    for (const c of Object.values(counts)) expect(Math.abs(c - trials / 6)).toBeLessThan(trials / 6 * 0.05);
  });
});

/* ─── Setup validation ─────────────────────────────────────────────────────── */

describe('player and imposter validation', () => {
  const list = roster(3);

  it('rejects empty and duplicate names, ignoring case and spaces', () => {
    expect(validateName('   ', list)).toMatch(/name/i);
    const first = list[0].name;
    expect(validateName(first.toLowerCase(), list)).toMatch(/already/);
    expect(validateName(`  ${first.toUpperCase()} `, list)).toMatch(/already/);
    expect(validateName(first, list, 'p1')).toBeNull(); // renaming yourself
    expect(validateName("D'Souza & <Co>", list)).toBeNull(); // special characters are fine
    expect(validateName('x'.repeat(30), list)).toMatch(/under/);
  });

  it('adds comma-separated names and reports duplicates', () => {
    const second = list[1].name.toLowerCase();
    const r = parseNames(`Divya, ${second} ,, Esha\nDivya, `, list);
    expect(r.names).toEqual(['Divya', 'Esha']);
    expect(r.skipped).toEqual([second, 'Divya']);
  });

  it('recommends 1 imposter for 3–5 players, 2 for 6–9, 3 for 10+', () => {
    expect([3, 4, 5].map(recommendedImposters)).toEqual([1, 1, 1]);
    expect([6, 8, 9].map(recommendedImposters)).toEqual([2, 2, 2]);
    expect([10, 15, 20].map(recommendedImposters)).toEqual([3, 3, 3]);
  });

  it('never lets imposters start level with the crew', () => {
    for (let n = 3; n <= 20; n++) {
      const max = maxImposters(n);
      expect(max).toBeGreaterThanOrEqual(1);
      expect(max).toBeLessThan(n - max);
    }
  });

  it('reports the setup problems that block a game', () => {
    const base = { hostId: 'p1', hostPlays: true, settings: settings(), availablePairs: 10, custom: null };
    expect(validateSetup({ ...base, roster: roster(2) }).some((i) => i.level === 'error')).toBe(true);
    expect(validateSetup({ ...base, roster: roster(3) }).filter((i) => i.level === 'error')).toEqual([]);
    // a host who only runs the game doesn't count as a player
    expect(participants(roster(3), 'p1', false)).toHaveLength(2);
    expect(validateSetup({ ...base, roster: roster(3), hostPlays: false }).some((i) => i.level === 'error')).toBe(true);
    expect(validateSetup({ ...base, roster: roster(5), settings: settings({ categoryIds: [] }) })[0].message).toMatch(/category/);
    expect(validateSetup({ ...base, roster: roster(5), availablePairs: 0 })[0].message).toMatch(/no word pairs/);
    expect(validateSetup({ ...base, roster: roster(5), settings: settings({ wordSource: 'custom' }), custom: { wordA: 'Tea', wordB: 'tea' } })[0].message).toMatch(/different/);
    expect(validateSetup({ ...base, roster: roster(5), settings: settings({ autoImposters: false, imposters: 4 }) })[0].level).toBe('warning');
  });
});

/* ─── Dealing ──────────────────────────────────────────────────────────────── */

describe('role and word assignment', () => {
  it('assigns exactly the configured number of imposters', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const g = deal(8, { autoImposters: false, imposters: 2 }, seed);
      expect(g.players.filter((p) => p.role === 'imposter')).toHaveLength(2);
    }
  });

  it('caps a too-high imposter count and uses the recommendation in auto mode', () => {
    expect(deal(5, { autoImposters: false, imposters: 9 }).players.filter((p) => p.role === 'imposter')).toHaveLength(2);
    expect(deal(10).players.filter((p) => p.role === 'imposter')).toHaveLength(3);
  });

  it('gives the crew one shared word and the imposters another, from the same pair', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const g = deal(8, { autoImposters: false, imposters: 2 }, seed);
      const crewWords = new Set(g.players.filter((p) => p.role === 'crew').map((p) => wordFor(g, p.id)));
      const impWords = new Set(g.players.filter((p) => p.role === 'imposter').map((p) => wordFor(g, p.id)));
      expect(crewWords.size).toBe(1);
      expect(impWords.size).toBe(1);
      const [crew] = crewWords;
      const [imp] = impWords;
      expect(crew).not.toBe(imp);
      const pair = POOL.find((p) => p.id === g.pair.id)!;
      expect([pair.wordA, pair.wordB].sort()).toEqual([crew, imp].sort());
      expect(['vegetables', 'technology']).toContain(pair.categoryId);
    }
  });

  it('gives the crew either word of a pair, not always the first', () => {
    const crewGotA = new Set<boolean>();
    for (let seed = 1; seed <= 30; seed++) {
      const g = deal(6, {}, seed);
      const pair = POOL.find((p) => p.id === g.pair.id)!;
      crewGotA.add(g.pair.crewWord === pair.wordA);
    }
    expect(crewGotA).toEqual(new Set([true, false]));
  });

  it('respects directional pairs', () => {
    const pool = [{ ...POOL[0], directional: true }];
    for (let seed = 1; seed <= 20; seed++) {
      const { game } = createGame({ roster: roster(4), hostId: null, hostPlays: true, settings: settings({ categoryIds: ['vegetables'] }), pool, recent: [], custom: null, rng: seededRandom(seed) });
      expect(game.pair.crewWord).toBe('Cucumber');
    }
  });

  it('leaves the host out when they only run the game', () => {
    const g = deal(6, {}, 1, false);
    expect(g.players.map((p) => p.id)).not.toContain('p1');
    expect(g.players).toHaveLength(5);
  });

  it('No Word mode gives imposters no word', () => {
    const g = deal(6, { mode: 'blank' });
    const imp = g.players.find((p) => p.role === 'imposter')!;
    expect(wordFor(g, imp.id)).toBeNull();
    expect(secretFor(g, imp.id)).toMatchObject({ word: null, role: 'imposter', category: g.pair.category });
  });

  it('uses custom words, with the chosen side going to the crew', () => {
    const { game } = createGame({
      roster: roster(5), hostId: 'p1', hostPlays: true, settings: settings({ wordSource: 'custom' }), pool: [], recent: [],
      custom: { category: 'Office', wordA: 'Stapler', wordB: 'Paper Clip', crewWord: 'b' }, rng: seededRandom(2),
    });
    expect(game.pair).toMatchObject({ category: 'Office', crewWord: 'Paper Clip', imposterWord: 'Stapler' });
  });

  it('keeps roles and words fixed for the whole game', () => {
    let g = deal(8, { votingMethod: 'group' });
    const before = JSON.stringify({ roles: g.players.map((p) => [p.id, p.role]), pair: g.pair });
    g = revealAll(g);
    g = run(g, [{ type: 'next-speaker' }, { type: 'next-round' }, { type: 'start-voting' }]);
    expect(JSON.stringify({ roles: g.players.map((p) => [p.id, p.role]), pair: g.pair })).toBe(before);
  });

  it('randomises the reveal order only when asked', () => {
    expect(deal(8, { randomRevealOrder: false }).revealOrder).toEqual(roster(8).map((p) => p.id));
    const orders = new Set(Array.from({ length: 10 }, (_, s) => deal(8, {}, s + 1).revealOrder.join()));
    expect(orders.size).toBeGreaterThan(1);
  });
});

/* ─── What each mode shows ─────────────────────────────────────────────────── */

describe('secret cards per mode', () => {
  const both = (mode: Settings['mode'], over: Partial<Settings> = {}) => {
    const g = deal(8, { mode, autoImposters: false, imposters: 2, ...over });
    const imp = g.players.find((p) => p.role === 'imposter')!;
    const crew = g.players.find((p) => p.role === 'crew')!;
    return { g, imp: secretFor(g, imp.id), crew: secretFor(g, crew.id) };
  };

  it('Classic tells nobody their role', () => {
    const { imp, crew } = both('classic');
    expect(imp.role).toBeNull();
    expect(crew.role).toBeNull();
    expect(imp.word).toBeTruthy();
    expect(imp.teammates).toEqual([]);
  });

  it('Informed tells imposters only, and teammates only when enabled', () => {
    expect(both('informed').imp).toMatchObject({ role: 'imposter', teammates: [] });
    expect(both('informed').crew.role).toBeNull();
    expect(both('informed', { imposterTeammates: true }).imp.teammates).toHaveLength(1);
  });

  it('Role Reveal tells everyone their own role', () => {
    const { imp, crew } = both('roles', { imposterHint: true });
    expect(imp.role).toBe('imposter');
    expect(crew.role).toBe('crew');
    expect(imp.hint).toBeTruthy();
    expect(crew.hint).toBeNull();
  });

  it('Mystery hides the category', () => {
    expect(both('mystery').crew.category).toBeNull();
  });

  it('hides the category when the host turns it off', () => {
    expect(both('classic', { showCategory: false }).crew.category).toBeNull();
    expect(both('classic').crew.category).toBeTruthy();
  });
});

/* ─── Reveal flow ──────────────────────────────────────────────────────────── */

describe('private reveal', () => {
  it('walks every player through pass → reveal, straight on to the next name, one at a time', () => {
    let g = deal(8);
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      expect(g.phase).toBe('pass');
      expect(g.revealIndex).toBe(i);
      g = run(g, [{ type: 'reveal' }]);
      seen.push(currentRevealer(g)!.id);
      g = run(g, [{ type: 'pass-on' }]);
      // hiding goes directly to the next player's privacy screen; only the last pass hands back to the host
      expect(g.phase).toBe(i < 7 ? 'pass' : 'handoff');
    }
    g = run(g, [{ type: 'ready' }]);
    expect(g.phase).toBe('discussion');
    expect(seen.sort()).toEqual(g.players.map((p) => p.id).sort());
  });

  it("lets a player peek again before passing, but never after", () => {
    let g = run(deal(5), [{ type: 'reveal' }, { type: 'conceal' }, { type: 'reveal' }]);
    const first = currentRevealer(g)!.id;
    g = run(g, [{ type: 'pass-on' }]);
    // the next player's privacy screen: nothing can bring the last secret back
    expect(currentRevealer(g)!.id).not.toBe(first);
    for (const a of [{ type: 'conceal' }, { type: 'pass-on' }, { type: 'ready' }] as GameAction[]) expect(reduce(g, a)).toBe(g);
    // revealing now shows the new player's card, never the previous one
    expect(currentRevealer(run(g, [{ type: 'reveal' }]))!.id).not.toBe(first);
  });

  it('hides the secret when the tab is hidden', () => {
    const g = run(deal(5), [{ type: 'reveal' }]);
    const hidden = reduce(g, { type: 'privacy' });
    expect(hidden.phase).toBe('pass');
    expect(hidden.revealIndex).toBe(g.revealIndex);
  });

  it("ignores discussion and voting actions until everyone has seen their word", () => {
    const g = deal(5);
    expect(reduce(g, { type: 'start-voting' })).toBe(g);
    expect(reduce(g, { type: 'next-round' })).toBe(g);
    expect(reduce(g, { type: 'continue' })).toBe(g);
  });
});

/* ─── Discussion and timer ─────────────────────────────────────────────────── */

describe('discussion', () => {
  it('starts from a random player and keeps seat order', () => {
    const g = revealAll(deal(6));
    const seats = g.players.map((p) => p.id);
    const start = seats.indexOf(g.speakerOrder[0]);
    expect(g.speakerOrder).toEqual([...seats.slice(start), ...seats.slice(0, start)]);
    expect(g.round).toBe(1);
  });

  it('skips eliminated players unless they may still give clues', () => {
    let g = revealAll(deal(8, { votingMethod: 'group' }));
    const target = g.players.find((p) => p.role === 'crew')!.id;
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: target }, { type: 'continue' }]);
    expect(g.speakerOrder).not.toContain(target);
    let h = revealAll(deal(8, { votingMethod: 'group', eliminatedCanClue: true }));
    h = run(h, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: target }, { type: 'continue' }]);
    expect(h.speakerOrder).toContain(target);
  });

  it('counts down from an absolute end time, pauses, resumes and never goes negative', () => {
    let t = freshTimer(60);
    t = timerStep(t, 'start', 0);
    expect(timerRemaining(t, 15000)).toBe(45000);
    t = timerStep(t, 'pause', 15000);
    expect(timerRemaining(t, 999999)).toBe(45000); // paused time doesn't move
    t = timerStep(t, 'start', 100000);
    expect(timerRemaining(t, 130000)).toBe(15000);
    expect(timerRemaining(t, 500000)).toBe(0);
    expect(timerRemaining(timerStep(t, 'reset', 0), 0)).toBe(60000);
    expect(timerRemaining(timerStep(t, 'end', 0), 0)).toBe(0);
    // a finished timer restarts from the full duration
    expect(timerRemaining(timerStep(timerStep(t, 'end', 0), 'start', 0), 0)).toBe(60000);
  });
});

/* ─── Voting ───────────────────────────────────────────────────────────────── */

describe('voting', () => {
  const ready = (over: Partial<Settings> = {}) => run(revealAll(deal(8, { votingMethod: 'private', autoImposters: false, imposters: 2, ...over })), [{ type: 'start-voting' }]);

  it("rejects self votes, double votes, and votes for players who aren't up", () => {
    const g = ready();
    const v = g.voting!;
    const voter = v.voters[0];
    expect(ballotError(v, voter, voter)).toMatch(/yourself/);
    expect(ballotError({ ...v, ballots: [{ voterId: voter, targetId: v.candidates[1] }] }, voter, v.candidates[2])).toMatch(/already/);
    expect(ballotError(v, voter, 'nobody')).toMatch(/can't be voted/);
    const ballot = run(g, [{ type: 'voter-ready' }]);
    expect(reduce(ballot, { type: 'cast', targetId: voter })).toBe(ballot);
  });

  it("keeps eliminated players from voting unless allowed", () => {
    let g = ready();
    const out = g.players.find((p) => p.role === 'crew')!.id;
    g = privateVote(g, (voter, c) => (voter === out ? c.find((x) => x !== out)! : out));
    g = run(g, [{ type: 'resolve' }, { type: 'continue' }, { type: 'start-voting' }]);
    expect(g.voting!.voters).not.toContain(out);
    expect(g.voting!.candidates).not.toContain(out);
  });

  it('tallies votes, including players with none', () => {
    const t = tally([{ targetId: 'a' }, { targetId: 'a' }, { targetId: 'b' }], ['a', 'b', 'c']);
    expect(t).toEqual({ counts: { a: 2, b: 1, c: 0 }, top: ['a'], max: 2, tie: false });
    expect(tally([{ targetId: 'a' }, { targetId: 'b' }], ['a', 'b', 'c']).tie).toBe(true);
  });

  it('revotes among the tied players only', () => {
    let g = ready();
    const [a, b] = g.voting!.candidates;
    g = privateVote(g, (voter) => (voter === a ? b : voter === b ? a : [a, b][Number(voter.slice(1)) % 2]));
    expect(g.phase).toBe('results');
    expect(g.results!.tie).toBe(true);
    expect(reduce(g, { type: 'resolve' })).toBe(g); // a tie needs an explicit rule
    g = run(g, [{ type: 'resolve', rule: 'revote' }]);
    expect(g.voting!.candidates.sort()).toEqual([a, b].sort());
    expect(g.voting!.revote).toBe(true);
    expect(g.history[g.history.length - 1].outcome).toBe('revote');
  });

  it('supports the other tie rules', () => {
    let g = ready();
    const [a, b] = g.voting!.candidates;
    g = privateVote(g, (voter) => (voter === a ? b : voter === b ? a : [a, b][Number(voter.slice(1)) % 2]));
    expect(run(g, [{ type: 'resolve', rule: 'discuss' }]).phase).toBe('discussion');
    const none = run(g, [{ type: 'resolve', rule: 'none' }]);
    expect(none.phase).toBe('discussion');
    expect(none.voteNumber).toBe(1);
    expect(activePlayers(none)).toHaveLength(8);
    expect(reduce(g, { type: 'resolve', rule: 'host', targetId: 'not-tied' })).toBe(g);
    const host = run(g, [{ type: 'resolve', rule: 'host', targetId: b }]);
    expect(host.players.find((p) => p.id === b)!.eliminated).toBe(true);
  });

  it('group voting eliminates whoever the host picks, or nobody', () => {
    const g = run(revealAll(deal(6, { votingMethod: 'group' })), [{ type: 'start-voting' }]);
    const target = g.voting!.candidates[0];
    const out = run(g, [{ type: 'group-eliminate', targetId: target }]);
    expect(out.phase).toBe('elimination');
    expect(out.lastEliminatedId).toBe(target);
    expect(run(g, [{ type: 'group-eliminate', targetId: null }]).phase).toBe('discussion');
  });

  it('a refresh mid-ballot starts that voter over and keeps earlier votes', () => {
    let g = ready();
    g = run(g, [{ type: 'voter-ready' }, { type: 'cast', targetId: g.voting!.candidates.find((c) => c !== g.voting!.voters[0])! }, { type: 'voter-ready' }]);
    const restored = restoreGame(JSON.stringify(g))!;
    expect(restored.voting!.step).toBe('pass');
    expect(restored.voting!.ballots).toHaveLength(1);
    expect(currentVoter(restored)!.id).toBe(g.voting!.voters[1]);
  });
});

/* ─── Win conditions ───────────────────────────────────────────────────────── */

describe('win conditions', () => {
  const groupGame = (over: Partial<Settings> = {}) => revealAll(deal(6, { votingMethod: 'group', autoImposters: false, imposters: 2, ...over }));
  const eliminateAll = (g: GameState, ids: string[]) => {
    for (const id of ids) {
      g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: id }]);
      if (g.phase === 'elimination') g = run(g, [{ type: 'continue' }]);
      if (g.phase !== 'discussion') break;
    }
    return g;
  };

  it('the crew wins when every imposter is out', () => {
    const g = groupGame();
    const done = eliminateAll(g, g.players.filter((p) => p.role === 'imposter').map((p) => p.id));
    expect(done.phase).toBe('over');
    expect(done.winner).toBe('crew');
  });

  it('the imposters win once they match the crew', () => {
    const g = groupGame();
    // 2 imposters, 4 crew: two crew out leaves 2 v 2
    const done = eliminateAll(g, g.players.filter((p) => p.role === 'crew').slice(0, 2).map((p) => p.id));
    expect(done.phase).toBe('over');
    expect(done.winner).toBe('imposter');
  });

  it('the imposters win by surviving the set number of votes', () => {
    let g = groupGame({ surviveVotes: 2 });
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: null }]);
    expect(g.phase).toBe('discussion');
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: null }]);
    expect(g).toMatchObject({ phase: 'over', winner: 'imposter' });
  });

  it('a right last-chance guess flips the result to the imposters', () => {
    const g = groupGame({ finalGuess: true });
    const caught = eliminateAll(g, g.players.filter((p) => p.role === 'imposter').map((p) => p.id));
    expect(caught.phase).toBe('guess');
    expect(run(caught, [{ type: 'guess', correct: true }])).toMatchObject({ phase: 'over', winner: 'imposter', guessCorrect: true });
    expect(run(caught, [{ type: 'guess', correct: false }])).toMatchObject({ phase: 'over', winner: 'crew', guessCorrect: false });
  });

  it('checkWinner returns nothing while the game is still open', () => {
    expect(checkWinner(groupGame())).toBeNull();
  });
});

/* ─── Scoring ──────────────────────────────────────────────────────────────── */

describe('scoring', () => {
  it('awards win, survival and spotting points once each', () => {
    let g = run(revealAll(deal(6, { votingMethod: 'private', autoImposters: false, imposters: 1 })), [{ type: 'start-voting' }]);
    const imp = g.players.find((p) => p.role === 'imposter')!.id;
    // everyone but the imposter votes for the imposter; the imposter votes for someone else
    g = privateVote(g, (voter, c) => (voter === imp ? c.find((x) => x !== imp)! : imp));
    g = run(g, [{ type: 'resolve' }, { type: 'continue' }]);
    expect(g).toMatchObject({ phase: 'over', winner: 'crew' });
    const pts = pointsForGame(g);
    expect(pts.find((p) => p.playerId === imp)!.points).toBe(0);
    for (const p of pts.filter((x) => x.playerId !== imp)) expect(p.points).toBe(3); // 2 win + 1 spotted

    const board = applyGame(EMPTY_BOARD, g);
    expect(board.games).toBe(1);
    expect(applyGame(board, g)).toBe(board); // the same game never counts twice
    const someone = board.players[g.players.find((p) => p.role === 'crew')!.name.toLowerCase()];
    expect(someone).toMatchObject({ points: 3, games: 1, crewWins: 1, imposterWins: 0 });
  });

  it('gives surviving imposters their bonus', () => {
    const g = revealAll(deal(6, { votingMethod: 'group', autoImposters: false, imposters: 2 }));
    let h = g;
    for (const id of g.players.filter((p) => p.role === 'crew').slice(0, 2).map((p) => p.id)) {
      h = run(h, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: id }, { type: 'continue' }]);
    }
    expect(h.winner).toBe('imposter');
    for (const p of pointsForGame(h).filter((x) => h.players.find((y) => y.id === x.playerId)!.role === 'imposter')) {
      expect(p.points).toBe(3);
    }
  });
});

/* ─── Saving and restoring ─────────────────────────────────────────────────── */

describe('persistence', () => {
  it('restores a game, but never straight onto a secret', () => {
    const g = run(deal(5), [{ type: 'reveal' }]);
    const restored = restoreGame(JSON.stringify(g))!;
    expect(restored.phase).toBe('pass');
    expect(restored.players).toEqual(g.players);
    expect(restored.pair).toEqual(g.pair);
  });

  it('moves an old-style save on a between-players screen to the next privacy screen', () => {
    const g = run(deal(5), [{ type: 'reveal' }]);
    const old = { ...g, phase: 'handoff', revealIndex: 1 };
    expect(restoreGame(JSON.stringify(old))).toMatchObject({ phase: 'pass', revealIndex: 1 });
  });

  it('discards damaged or foreign data instead of crashing', () => {
    expect(restoreGame('{not json')).toBeNull();
    expect(restoreGame(JSON.stringify({ v: 2 }))).toBeNull();
    expect(restoreGame(JSON.stringify({ ...deal(5), players: [] }))).toBeNull();
    expect(restoreGame(null)).toBeNull();
    expect(restoreScores('garbage')).toEqual(EMPTY_BOARD);
  });

  it('fills in settings that were added after the data was saved', () => {
    const s = normalizeSettings({ mode: 'roles', timerSeconds: 'oops', categoryIds: ['fruits'] });
    expect(s.mode).toBe('roles');
    expect(s.timerSeconds).toBe(DEFAULT_SETTINGS.timerSeconds);
    expect(s.categoryIds).toEqual(['fruits']);
    expect(s.tieRule).toBe(DEFAULT_SETTINGS.tieRule);
  });
});

/* ─── Word pairs ───────────────────────────────────────────────────────────── */

describe('word pairs', () => {
  it('avoids recent pairs, and reshuffles a used-up category instead of failing', () => {
    const args = { pool: POOL, categoryIds: ['vegetables'], difficulty: 'any' as const, mode: 'classic' as const, avoidRepeats: true, rng: seededRandom(5) };
    const first = selectPair({ ...args, recent: [] });
    const second = selectPair({ ...args, recent: first.recent });
    expect(second.pair.id).not.toBe(first.pair.id);
    expect(second.notice).toBeNull();
    const third = selectPair({ ...args, recent: second.recent });
    expect(third.notice).toMatch(/reshuffled/);
    expect(['veg-1', 'veg-2']).toContain(third.pair.id);
  });

  it('falls back to any difficulty when a level is empty', () => {
    const r = selectPair({ pool: POOL, categoryIds: ['fruits'], difficulty: 'hard', mode: 'classic', avoidRepeats: false, recent: [], rng: seededRandom(1) });
    expect(r.pair.id).toBe('fruit-1');
    expect(r.notice).toMatch(/No hard pairs/);
  });

  it('Random Mix draws from every built-in category', () => {
    expect(poolFor(POOL, [RANDOM_MIX])).toHaveLength(POOL.length);
    const seen = new Set<string>();
    for (let s = 1; s <= 60; s++) seen.add(selectPair({ pool: POOL, categoryIds: [RANDOM_MIX], difficulty: 'any', mode: 'classic', avoidRepeats: false, recent: [], rng: seededRandom(s) }).pair.categoryId);
    expect(seen.size).toBe(3);
  });

  it('validates and imports custom pairs from JSON', () => {
    expect(validateCustomPair('Tea', ' tea ')).toMatch(/different/);
    expect(validateCustomPair('', 'x')).toMatch(/both/);
    let n = 0;
    const existing = [makeCustomPair('Tea', 'Coffee', '', 'x')];
    const r = importCustomPairs(JSON.stringify({ pairs: [{ wordA: 'Pen', wordB: 'Pencil' }, { a: 'Coffee', b: 'Tea' }, { wordA: 'Same', wordB: 'same' }, 42] }), existing, () => String(n++));
    expect(r.added.map((p) => p.wordA)).toEqual(['Pen']);
    expect(r.skipped).toBe(3);
    expect(importCustomPairs('nope', [], () => 'x').error).toMatch(/JSON/);
  });

  it('ships a deck of 25 categories with 15+ related, distinct pairs each', () => {
    const cats = categoryList(DECK);
    expect(cats).toHaveLength(25);
    for (const c of cats) expect(c.count).toBeGreaterThanOrEqual(15);
    const keys = new Set<string>();
    for (const p of DECK) {
      expect(p.wordA.trim().toLowerCase()).not.toBe(p.wordB.trim().toLowerCase());
      expect(['easy', 'medium', 'hard']).toContain(p.difficulty);
      const k = [p.wordA.toLowerCase(), p.wordB.toLowerCase()].sort().join('|');
      expect(keys.has(k), `duplicate pair ${k}`).toBe(false);
      keys.add(k);
    }
    expect(new Set(DECK.map((p) => p.id)).size).toBe(DECK.length);
  });
});

/* ─── The acceptance scenario, end to end ─────────────────────────────────── */

describe('acceptance: 8 players, 2 imposters, Classic', () => {
  it('plays a whole game and a rematch', () => {
    const rng = seededRandom(2024);
    const players = roster(8);
    const s = settings({
      mode: 'classic', autoImposters: false, imposters: 2, categoryIds: ['vegetables', 'technology'],
      randomRevealOrder: true, votingMethod: 'private', tieRule: 'revote',
    });
    const { game, recent } = createGame({ roster: players, hostId: 'p1', hostPlays: true, settings: s, pool: DECK, recent: [], custom: null, rng });
    let g = game;

    // 8–10: two imposters, one crew word, one imposter word
    const imps = g.players.filter((p) => p.role === 'imposter');
    const crew = g.players.filter((p) => p.role === 'crew');
    expect(imps).toHaveLength(2);
    expect(crew).toHaveLength(6);
    expect(g.players.map((p) => p.id)).toContain('p1'); // the host plays
    expect(new Set(crew.map((p) => wordFor(g, p.id))).size).toBe(1);
    expect(new Set(imps.map((p) => wordFor(g, p.id))).size).toBe(1);
    expect(g.pair.crewWord).not.toBe(g.pair.imposterWord);
    expect(['Vegetables', 'Technology']).toContain(g.pair.category);

    // 11–12: one reveal at a time; after passing, nothing of it is left
    const revealed: string[] = [];
    while (g.phase === 'pass') {
      g = run(g, [{ type: 'reveal' }], rng);
      const who = currentRevealer(g)!;
      expect(secretFor(g, who.id).word).toBe(wordFor(g, who.id));
      revealed.push(who.id);
      g = run(g, [{ type: 'pass-on' }], rng);
      expect(reduce(g, { type: 'conceal' }, rng)).toBe(g);
      if (g.phase === 'pass') expect(currentRevealer(g)!.id).not.toBe(who.id);
    }
    expect(g.phase).toBe('handoff');
    expect(reduce(g, { type: 'reveal' }, rng)).toBe(g);
    g = run(g, [{ type: 'ready' }], rng);
    expect(new Set(revealed).size).toBe(8);

    // 13: a discussion round
    for (let i = 0; i < g.speakerOrder.length; i++) g = run(g, [{ type: 'next-speaker' }], rng);
    expect(g.speakerIndex).toBe(8);

    // 14–15: a vote that ties between an imposter and a crew member, then a revote
    const [impA, impB] = imps.map((p) => p.id);
    const decoy = crew[0].id;
    g = run(g, [{ type: 'start-voting' }], rng);
    let turn = 0;
    g = privateVote(g, (voter) => {
      if (voter === impA) return decoy;
      if (voter === decoy) return impA;
      return turn++ % 2 ? impA : decoy;
    });
    expect(g.results!.tie).toBe(true);
    expect(g.results!.top.sort()).toEqual([impA, decoy].sort());
    g = run(g, [{ type: 'resolve', rule: 'revote' }], rng);

    // 16: the revote catches an imposter
    g = privateVote(g, (voter) => (voter === impA ? decoy : impA));
    expect(g.results!.top).toEqual([impA]);
    g = run(g, [{ type: 'resolve' }], rng);
    expect(g.phase).toBe('elimination');
    expect(g.players.find((p) => p.id === impA)!.eliminated).toBe(true);

    // 17–18: continue, then catch the second imposter
    g = run(g, [{ type: 'continue' }, { type: 'start-voting' }], rng);
    expect(g.voting!.voters).not.toContain(impA);
    g = privateVote(g, (voter, c) => (voter === impB ? c.find((x) => x !== impB)! : impB));
    g = run(g, [{ type: 'resolve' }, { type: 'continue' }], rng);
    expect(g).toMatchObject({ phase: 'over', winner: 'crew' });

    // 19: the end screen has everything it needs
    expect(g.history.map((h) => h.outcome)).toEqual(['revote', 'eliminated', 'eliminated']);
    expect(g.players.filter((p) => p.eliminated).map((p) => p.id).sort()).toEqual([impA, impB].sort());

    // 20: a rematch with the same players deals afresh
    const rematch = createGame({ roster: players, hostId: 'p1', hostPlays: true, settings: s, pool: DECK, recent, custom: null, rng }).game;
    expect(rematch.id).not.toBe(g.id);
    expect(rematch.pair.id).not.toBe(g.pair.id); // repeats are avoided
    expect(rematch.phase).toBe('pass');
    const roles = (x: GameState) => x.players.filter((p) => p.role === 'imposter').map((p) => p.id).sort().join();
    const deals = Array.from({ length: 8 }, () => createGame({ roster: players, hostId: 'p1', hostPlays: true, settings: s, pool: DECK, recent, custom: null, rng }).game);
    expect(new Set(deals.map(roles)).size).toBeGreaterThan(1);
  });

  it('plays through in Informed and Role Reveal modes too', () => {
    for (const mode of ['informed', 'roles'] as const) {
      let g = revealAll(deal(6, { mode, votingMethod: 'group', autoImposters: false, imposters: 1 }));
      const imp = g.players.find((p) => p.role === 'imposter')!;
      expect(secretFor(g, imp.id).role).toBe('imposter');
      g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: imp.id }, { type: 'continue' }]);
      expect(g).toMatchObject({ phase: 'over', winner: 'crew' });
    }
  });
});
