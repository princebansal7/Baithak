import { describe, expect, it } from 'vitest';
import { seededRandom, shuffle, Rng } from './random';
import {
  DEFAULT_SETTINGS, maxImposters, parseNames, participants, recommendedImposters, validateName, validateSetup,
} from './setup';
import {
  activePlayers, ballotError, checkWinner, createGame, currentRevealer, currentVoter, GameAction, reduce, secretFor,
  tally, wordFor,
} from './engine';
import { DECK, categoryList, importCustomPairs, poolFor, RANDOM_MIX, selectPair, validateCustomPair, makeCustomPair } from './words';
import { applyGame, EMPTY_BOARD, HISTORY_LIMIT, POINTS, pointsForGame } from './scoring';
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
  it('gives every player the same chance of being the imposter', () => {
    const rng = seededRandom(99);
    const hits: Record<string, number> = {};
    const runs = 6000;
    for (let i = 0; i < runs; i++) {
      const g = createGame({ roster: roster(6), hostId: 'p1', hostPlays: true, settings: settings({ autoImposters: false, imposters: 1, categoryIds: ['vegetables'], avoidRepeats: false }), pool: POOL, recent: [], custom: null, rng }).game;
      const imp = g.players.find((p) => p.role === 'imposter')!.id;
      hits[imp] = (hits[imp] ?? 0) + 1;
    }
    expect(Object.keys(hits)).toHaveLength(6);
    for (const n of Object.values(hits)) expect(Math.abs(n - runs / 6)).toBeLessThan(runs / 6 * 0.12);
  });

  it('works for every imposter count the host can pick, 3 to 20 players', () => {
    for (let n = 3; n <= 20; n++) {
      for (let k = 1; k <= maxImposters(n); k++) {
        let g = revealAll(deal(n, { autoImposters: false, imposters: k, votingMethod: 'group' }, n * 31 + k));
        const imps = g.players.filter((p) => p.role === 'imposter');
        expect(imps).toHaveLength(k);
        expect(g.settings.imposters).toBe(k);
        expect(k).toBeLessThan(n - k); // imposters always start outnumbered
        expect(checkWinner(g)).toBeNull(); // nobody has won before the first clue
        // catching every imposter is a crew win
        let caught = g;
        for (const p of imps) {
          caught = run(caught, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: p.id }, { type: 'continue' }]);
        }
        expect(caught).toMatchObject({ phase: 'over', winner: 'crew' });
        // voting out crew until the imposters draw level is an imposter win
        for (const p of g.players.filter((x) => x.role === 'crew')) {
          if (g.phase !== 'discussion') break;
          g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: p.id }, { type: 'continue' }]);
        }
        expect(g).toMatchObject({ phase: 'over', winner: 'imposter' });
        expect(activePlayers(g).length).toBe(2 * k);
      }
    }
  });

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
    let g = deal(8, { votingMethod: 'group', clueRounds: 2 });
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

/* ─── Discussion ───────────────────────────────────────────────────────────── */

describe('discussion', () => {
  it('shuffles the clue order afresh every round, not just from a new starting seat', () => {
    const rng = seededRandom(11);
    let g = revealAll(deal(8, { clueRounds: 13 }));
    const seats = g.players.map((p) => p.id);
    const rotations = new Set(seats.map((_, i) => [...seats.slice(i), ...seats.slice(0, i)].join()));
    const orders: string[] = [];
    for (let i = 0; i < 12; i++) {
      expect([...g.speakerOrder].sort()).toEqual([...seats].sort());
      orders.push(g.speakerOrder.join());
      g = run(g, [{ type: 'next-round' }], rng);
    }
    expect(new Set(orders).size).toBeGreaterThan(6);
    expect(orders.some((o) => !rotations.has(o))).toBe(true);
    expect(g.round).toBe(13);
  });

  it('allows extra clue rounds only up to the set number, counting again after each vote', () => {
    let g = revealAll(deal(8, { votingMethod: 'group', clueRounds: 2 }));
    expect(g.roundInCycle).toBe(1);
    g = run(g, [{ type: 'next-round' }]);
    expect(g.roundInCycle).toBe(2);
    expect(reduce(g, { type: 'next-round' })).toBe(g); // the cap
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: null }]);
    expect(g.phase).toBe('discussion');
    expect(g.roundInCycle).toBe(1);
    expect(run(g, [{ type: 'next-round' }]).roundInCycle).toBe(2);
    expect(reduce(revealAll(deal(5)), { type: 'next-round' }).roundInCycle).toBe(1); // 1 clue round = no extras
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
});

/* ─── Voting ───────────────────────────────────────────────────────────────── */

describe('voting', () => {
  it('shuffles who votes when and the order on the ballot', () => {
    const seats = deal(8).players.map((p) => p.id);
    const voterOrders = new Set<string>();
    const ballotOrders = new Set<string>();
    const rng = seededRandom(5);
    for (let seed = 1; seed <= 10; seed++) {
      const v = run(revealAll(deal(8, { votingMethod: 'private' }, seed)), [{ type: 'start-voting' }], rng).voting!;
      expect([...v.voters].sort()).toEqual([...seats].sort());
      expect([...v.candidates].sort()).toEqual([...seats].sort());
      voterOrders.add(v.voters.join());
      ballotOrders.add(v.candidates.join());
    }
    expect(voterOrders.size).toBeGreaterThan(5);
    expect(ballotOrders.size).toBeGreaterThan(5);
    expect(voterOrders.has(seats.join())).toBe(false);
  });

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

  /** a and b vote for each other and everyone else splits evenly, so it's a tie */
  const splitBetween = (g: GameState, a: string, b: string) => {
    const others = g.players.map((p) => p.id).filter((id) => id !== a && id !== b);
    return (voter: string) => (voter === a ? b : voter === b ? a : [a, b][others.indexOf(voter) % 2]);
  };

  it('revotes among the tied players only', () => {
    let g = ready();
    const [a, b] = g.voting!.candidates;
    g = privateVote(g, splitBetween(g, a, b));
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
    g = privateVote(g, splitBetween(g, a, b));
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

  it('can end after a single vote: imposters not all caught by then win', () => {
    const g = groupGame({ surviveVotes: 1 });
    const [impA] = g.players.filter((p) => p.role === 'imposter');
    const done = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: impA.id }, { type: 'continue' }]);
    expect(done).toMatchObject({ phase: 'over', winner: 'imposter', voteNumber: 1 });
    // one imposter, caught in the only vote: the crew wins
    const solo = revealAll(deal(6, { votingMethod: 'group', autoImposters: false, imposters: 1, surviveVotes: 1 }));
    const imp = solo.players.find((p) => p.role === 'imposter')!;
    expect(run(solo, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: imp.id }, { type: 'continue' }])).toMatchObject({ phase: 'over', winner: 'crew' });
  });

  it('the host can end the game at any point; imposters not caught win', () => {
    const g = groupGame();
    expect(run(g, [{ type: 'end' }])).toMatchObject({ phase: 'over', winner: 'imposter' });
    // mid-vote: the unfinished vote is dropped
    const mid = run(g, [{ type: 'start-voting' }, { type: 'end' }]);
    expect(mid).toMatchObject({ phase: 'over', winner: 'imposter', voteNumber: 0, voting: null });
    // right after the last imposter is voted out, ending gives the crew the win
    let h = g;
    for (const p of g.players.filter((x) => x.role === 'imposter')) {
      h = run(h, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: p.id }]);
      if (h.phase === 'elimination' && h.players.some((x) => x.role === 'imposter' && !x.eliminated)) h = run(h, [{ type: 'continue' }]);
    }
    expect(h.phase).toBe('elimination');
    expect(run(h, [{ type: 'end' }])).toMatchObject({ phase: 'over', winner: 'crew' });
    // already over: nothing happens
    const over = run(g, [{ type: 'end' }]);
    expect(reduce(over, { type: 'end' })).toBe(over);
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
  const role = (g: GameState, id: string) => g.players.find((p) => p.id === id)!.role;
  const pointsOf = (g: GameState, id: string) => pointsForGame(g).find((p) => p.playerId === id)!.points;

  it('crew: a round point, a spotted point and the win; counted on the board once', () => {
    let g = run(revealAll(deal(6, { votingMethod: 'private', autoImposters: false, imposters: 1 })), [{ type: 'start-voting' }]);
    const imp = g.players.find((p) => p.role === 'imposter')!.id;
    // everyone but the imposter votes for the imposter; the imposter votes for someone else
    g = privateVote(g, (voter, c) => (voter === imp ? c.find((x) => x !== imp)! : imp));
    g = run(g, [{ type: 'resolve' }, { type: 'continue' }]);
    expect(g).toMatchObject({ phase: 'over', winner: 'crew' });
    expect(pointsOf(g, imp)).toBe(0);
    const crewPts = POINTS.crewRound + POINTS.spotted + POINTS.crewWin;
    for (const p of pointsForGame(g).filter((x) => x.playerId !== imp)) expect(p.points).toBe(crewPts);
    const crewItems = pointsForGame(g).find((x) => x.playerId !== imp)!.items.map((i) => i.label);
    const impName = g.players.find((p) => p.id === imp)!.name;
    expect(crewItems).toEqual([`Vote 1: imposter ${impName} caught`, 'Vote 1: voted for an imposter in secret', 'The crew won the game']);

    const board = applyGame(EMPTY_BOARD, g);
    expect(board.games).toBe(1);
    expect(applyGame(board, g)).toBe(board); // the same game never counts twice
    const someone = board.players[g.players.find((p) => p.role === 'crew')!.name.toLowerCase()];
    expect(someone).toMatchObject({ points: crewPts, games: 1, crewWins: 1, imposterWins: 0 });
  });

  it('imposters earn double: 2 a round they survive and 4 for the win', () => {
    expect(POINTS.imposterRound).toBe(2 * POINTS.crewRound);
    expect(POINTS.imposterWin).toBe(2 * POINTS.crewWin);
    const g = revealAll(deal(6, { votingMethod: 'group', autoImposters: false, imposters: 2 }));
    let h = g;
    for (const id of g.players.filter((p) => p.role === 'crew').slice(0, 2).map((p) => p.id)) {
      h = run(h, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: id }, { type: 'continue' }]);
    }
    expect(h.winner).toBe('imposter');
    for (const p of h.players) expect(pointsOf(h, p.id)).toBe(p.role === 'imposter' ? 2 * POINTS.imposterRound + POINTS.imposterWin : 0);
    expect(applyGame(EMPTY_BOARD, h).players[h.players.find((p) => p.role === 'imposter')!.name.toLowerCase()]).toMatchObject({ imposterWins: 1 });
  });

  it('a vote that puts nobody out goes to the imposters', () => {
    let g = revealAll(deal(6, { votingMethod: 'group', autoImposters: false, imposters: 1 }));
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: null }]);
    expect(g.phase).toBe('discussion');
    for (const p of g.players) expect(pointsOf(g, p.id)).toBe(p.role === 'imposter' ? POINTS.imposterRound : 0);
  });

  it('points add up round by round during the game, and ending early banks them', () => {
    let g = revealAll(deal(8, { votingMethod: 'group', autoImposters: false, imposters: 2 }));
    const [impA, impB] = g.players.filter((p) => p.role === 'imposter').map((p) => p.id);
    const crewA = g.players.find((p) => p.role === 'crew')!.id;
    // vote 1: a crew member out → imposters' round
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: crewA }, { type: 'continue' }]);
    expect(pointsOf(g, impA)).toBe(POINTS.imposterRound);
    // vote 2: an imposter out → crew's round, but not for the crew member already out
    g = run(g, [{ type: 'start-voting' }, { type: 'group-eliminate', targetId: impA }]);
    const crewIn = g.players.find((p) => p.role === 'crew' && !p.eliminated)!.id;
    expect(pointsOf(g, crewIn)).toBe(POINTS.crewRound);
    expect(pointsOf(g, crewA)).toBe(0);
    expect(applyGame(EMPTY_BOARD, g)).toBe(EMPTY_BOARD); // nothing on the board until the game ends
    // the host ends it here: impB is still hidden, so the imposters win
    const ended = run(g, [{ type: 'continue' }, { type: 'end' }]);
    expect(ended).toMatchObject({ phase: 'over', winner: 'imposter' });
    expect(pointsOf(ended, impB)).toBe(POINTS.imposterRound + POINTS.imposterWin);
    expect(pointsOf(ended, impA)).toBe(POINTS.imposterRound + POINTS.imposterWin);
    expect(pointsOf(ended, crewIn)).toBe(POINTS.crewRound);
    // every point says what it was for, and the items add up to the total
    const labels = (id: string) => pointsForGame(ended).find((p) => p.playerId === id)!.items.map((i) => `${i.label} +${i.points}`);
    const nameOf = (id: string) => ended.players.find((p) => p.id === id)!.name;
    expect(labels(impB)).toEqual([`Vote 1: survived, ${nameOf(crewA)} (crew) voted out +2`, 'The imposters won the game +4']);
    expect(labels(crewIn)).toEqual([`Vote 2: imposter ${nameOf(impA)} caught +1`]);
    for (const p of pointsForGame(ended)) expect(p.items.reduce((n, i) => n + i.points, 0)).toBe(p.points);
    const board = applyGame(EMPTY_BOARD, ended);
    expect(board.players[g.players.find((p) => p.id === crewIn)!.name.toLowerCase()].points).toBe(POINTS.crewRound);
    // the board keeps each game's scorecard, most points first, with its words
    const [rec] = board.history;
    expect(board.history).toHaveLength(1);
    expect(rec).toMatchObject({ id: ended.id, number: 1, winner: 'imposter', category: ended.pair.category, crewWord: ended.pair.crewWord, imposterWord: ended.pair.imposterWord });
    expect(rec.rows[0]).toMatchObject({ role: 'imposter', points: POINTS.imposterRound + POINTS.imposterWin });
    expect(rec.rows.map((r) => r.points)).toEqual([...rec.rows.map((r) => r.points)].sort((x, y) => y - x));
    expect(restoreScores(JSON.stringify(board)).history).toEqual(board.history);
    expect(restoreScores(JSON.stringify({ ...board, history: [{ rows: 'junk' }, rec] })).history).toEqual([rec]);
    expect(role(ended, impB)).toBe('imposter');
  });

  it('keeps every game on the board game by game, numbered, up to the limit', () => {
    const finished = (seed: number) => run(revealAll(deal(6, { votingMethod: 'group' }, seed)), [{ type: 'end' }]);
    let board = EMPTY_BOARD;
    const games = [1, 2, 3].map(finished);
    for (const g of games) board = applyGame(board, g, 1000 + games.indexOf(g));
    board = applyGame(board, games[0]); // counting a game twice changes nothing
    expect(board.games).toBe(3);
    expect(board.history.map((h) => [h.number, h.id, h.at])).toEqual(games.map((g, i) => [i + 1, g.id, 1000 + i]));
    for (const h of board.history) expect(h.rows.every((r) => r.role === 'crew' || r.role === 'imposter')).toBe(true);
    for (let s = 4; s <= HISTORY_LIMIT + 5; s++) board = applyGame(board, finished(s));
    expect(board.games).toBe(HISTORY_LIMIT + 5);
    expect(board.history).toHaveLength(HISTORY_LIMIT);
    expect(board.history[board.history.length - 1].number).toBe(HISTORY_LIMIT + 5);
  });

  it('restores an older board that kept only the last scorecard', () => {
    const rows = [{ name: 'Mona', role: 'imposter', points: 6, items: [] }];
    const old = { games: 4, players: {}, counted: [], last: { winner: 'imposter', rows } };
    const b = restoreScores(JSON.stringify(old));
    expect(b).not.toHaveProperty('last');
    expect(b.history).toEqual([expect.objectContaining({ number: 4, winner: 'imposter', rows })]);
    expect(restoreScores(JSON.stringify({ games: 1, players: {}, counted: [] })).history).toEqual([]);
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
    const s = normalizeSettings({ mode: 'roles', clueRounds: 'oops', timerSeconds: 60, categoryIds: ['fruits'] });
    expect(s.mode).toBe('roles');
    expect(s.clueRounds).toBe(DEFAULT_SETTINGS.clueRounds);
    expect(s).not.toHaveProperty('timerSeconds'); // the timer was removed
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

  it('ships a deck of 25 categories with 8+ related, distinct pairs at every level', () => {
    const cats = categoryList(DECK);
    expect(cats).toHaveLength(25);
    for (const c of cats) {
      for (const level of ['easy', 'medium', 'hard']) {
        const n = DECK.filter((p) => p.categoryId === c.id && p.difficulty === level).length;
        expect(n, `${c.id} ${level}`).toBeGreaterThanOrEqual(8);
      }
    }
    const keys = new Set<string>();
    for (const p of DECK) {
      expect(p.wordA.trim().toLowerCase()).not.toBe(p.wordB.trim().toLowerCase());
      expect(['easy', 'medium', 'hard']).toContain(p.difficulty);
      expect(p.hint.split(' ').length, p.hint).toBeLessThanOrEqual(8);
      const hintWords = p.hint.toLowerCase().split(/[^a-z0-9+#]+/);
      for (const w of [p.wordA, p.wordB]) if (!w.includes(' ')) expect(hintWords, `${w} in "${p.hint}"`).not.toContain(w.toLowerCase());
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
