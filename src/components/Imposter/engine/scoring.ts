import { GameState, Role } from './types';

/**
 * Points, all stored in this browser only. Imposters earn double what the crew does.
 *
 * Every vote (round):
 *   +1  each crew member still in, when an imposter is voted out
 *   +2  each imposter still in, when a crew member is voted out or nobody is
 *   +1  a crew member's secret vote for an imposter (once per vote, revotes included)
 * End of the game:
 *   +2  each crew member, when the crew wins
 *   +4  each imposter, when the imposters win
 *   +2  each imposter, when their last-chance guess at the crew's word is right
 */
export const POINTS = { crewRound: 1, imposterRound: 2, spotted: 1, crewWin: 2, imposterWin: 4, guess: 2 } as const;

export interface PlayerScore {
  name: string;
  points: number;
  games: number;
  crewWins: number;
  imposterWins: number;
}

/** One player's line on a game's scorecard. */
export interface ScorecardRow {
  name: string;
  role: Role;
  points: number;
  items: PointItem[];
}

/** One counted game, kept so the leaderboard can show the scores game by game. */
export interface GameRecord {
  id: string;
  /** 1 for the first game on this board */
  number: number;
  /** when it was counted (ms) */
  at: number;
  winner: Role;
  category: string;
  crewWord: string;
  /** null in No Word mode */
  imposterWord: string | null;
  rows: ScorecardRow[];
}

/** How many past games the leaderboard keeps. Totals always include every game. */
export const HISTORY_LIMIT = 50;

export interface Scoreboard {
  games: number;
  players: Record<string, PlayerScore>;
  /** recent game ids, so the same game can never be counted twice */
  counted: string[];
  /** the games counted, oldest first */
  history: GameRecord[];
}

export const EMPTY_BOARD: Scoreboard = { games: 0, players: {}, counted: [], history: [] };

export const scoreKey = (name: string) => name.trim().toLocaleLowerCase();

/** A single reason for points, e.g. "Vote 1: Geeky caught" +1. */
export interface PointItem {
  label: string;
  points: number;
}

export interface GamePoints {
  playerId: string;
  name: string;
  points: number;
  items: PointItem[];
}

/** Who took each finished vote: the crew when an imposter went out, the imposters otherwise. */
export function roundWinners(g: GameState): { vote: number; winner: Role }[] {
  return g.history
    .filter((r) => r.outcome === 'eliminated' || r.outcome === 'no-elimination')
    .map((r) => ({
      vote: r.vote,
      winner: g.players.find((p) => p.id === r.eliminatedId)?.role === 'imposter' ? 'crew' : 'imposter',
    }));
}

/**
 * Points so far, for any phase, each with the reason it was earned. The end-of-game
 * bonus is added once the game is over, including when the host ends it early.
 */
export function pointsForGame(g: GameState): GamePoints[] {
  const finished = g.history.filter((r) => r.outcome === 'eliminated' || r.outcome === 'no-elimination');
  const over = g.phase === 'over' && g.winner;
  return g.players.map((p) => {
    const items: PointItem[] = [];
    // still in the game during that vote (the player voted out in it counts as in)
    const inFor = (vote: number) => p.outInVote === undefined || p.outInVote >= vote;
    // a secret vote for an imposter, counted once per vote (revotes included)
    const spotted = new Set<number>();
    if (p.role === 'crew') {
      for (const r of g.history) {
        const b = r.ballots.find((x) => x.voterId === p.id);
        if (b && g.players.find((x) => x.id === b.targetId)?.role === 'imposter') spotted.add(r.vote);
      }
    }
    const votes = [...new Set([...finished.map((r) => r.vote), ...spotted])].sort((a, b) => a - b);
    for (const v of votes) {
      const r = finished.find((x) => x.vote === v);
      const out = r && g.players.find((x) => x.id === r.eliminatedId);
      if (r && inFor(v)) {
        if (p.role === 'crew' && out?.role === 'imposter') items.push({ label: `Vote ${v}: imposter ${out.name} caught`, points: POINTS.crewRound });
        if (p.role === 'imposter' && out?.role !== 'imposter') {
          items.push({ label: out ? `Vote ${v}: survived, ${out.name} (crew) voted out` : `Vote ${v}: survived, nobody voted out`, points: POINTS.imposterRound });
        }
      }
      if (spotted.has(v)) items.push({ label: `Vote ${v}: voted for an imposter in secret`, points: POINTS.spotted });
    }
    if (over && g.winner === p.role) {
      items.push(p.role === 'crew'
        ? { label: 'The crew won the game', points: POINTS.crewWin }
        : { label: 'The imposters won the game', points: POINTS.imposterWin });
    }
    if (p.role === 'imposter' && g.guessCorrect) items.push({ label: "Guessed the crew's word", points: POINTS.guess });
    return { playerId: p.id, name: p.name, points: items.reduce((n, i) => n + i.points, 0), items };
  });
}

/** Adds a finished game to the board. Safe to call twice with the same game. */
export function applyGame(board: Scoreboard, g: GameState, now = Date.now()): Scoreboard {
  if (g.phase !== 'over' || !g.winner || board.counted.includes(g.id)) return board;
  const players = { ...board.players };
  const game = pointsForGame(g);
  for (const gp of game) {
    const k = scoreKey(gp.name);
    const p = players[k] ?? { name: gp.name.trim(), points: 0, games: 0, crewWins: 0, imposterWins: 0 };
    const role = g.players.find((x) => x.id === gp.playerId)?.role;
    const won = role === g.winner;
    players[k] = {
      name: gp.name.trim(),
      points: p.points + gp.points,
      games: p.games + 1,
      crewWins: p.crewWins + (won && role === 'crew' ? 1 : 0),
      imposterWins: p.imposterWins + (won && role === 'imposter' ? 1 : 0),
    };
  }
  const rows = game.map((gp) => ({ name: gp.name.trim(), role: g.players.find((x) => x.id === gp.playerId)!.role, points: gp.points, items: gp.items }));
  const record: GameRecord = {
    id: g.id, number: board.games + 1, at: now, winner: g.winner,
    category: g.pair.category, crewWord: g.pair.crewWord, imposterWord: g.pair.imposterWord, rows: sortScorecard(rows),
  };
  return {
    games: board.games + 1,
    players,
    counted: [...board.counted, g.id].slice(-100),
    history: [...board.history, record].slice(-HISTORY_LIMIT),
  };
}

/** Most points first; imposters first on a tie, then by name. */
export function sortScorecard<T extends { name: string; role: Role; points: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => b.points - a.points || (a.role === b.role ? a.name.localeCompare(b.name) : a.role === 'imposter' ? -1 : 1));
}

export function leaderboard(board: Scoreboard): PlayerScore[] {
  return Object.values(board.players).sort(
    (a, b) => b.points - a.points || b.crewWins + b.imposterWins - (a.crewWins + a.imposterWins) || a.name.localeCompare(b.name)
  );
}
