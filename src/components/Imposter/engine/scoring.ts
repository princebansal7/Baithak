import { GameState } from './types';

/**
 * Points, all stored in this browser only:
 *   +2  every member of the winning team (eliminated or not)
 *   +1  an imposter still in the game at the end
 *   +1  a crew member's private vote for an imposter (once per vote, revotes included)
 *   +2  each imposter, when their last-chance guess at the crew's word is right
 */
export const POINTS = { win: 2, survive: 1, spotted: 1, guess: 2 } as const;

export interface PlayerScore {
  name: string;
  points: number;
  games: number;
  crewWins: number;
  imposterWins: number;
}

export interface Scoreboard {
  games: number;
  players: Record<string, PlayerScore>;
  /** recent game ids, so the same game can never be counted twice */
  counted: string[];
}

export const EMPTY_BOARD: Scoreboard = { games: 0, players: {}, counted: [] };

export const scoreKey = (name: string) => name.trim().toLocaleLowerCase();

export interface GamePoints {
  playerId: string;
  name: string;
  points: number;
  reasons: string[];
}

export function pointsForGame(g: GameState): GamePoints[] {
  if (g.phase !== 'over' || !g.winner) return [];
  return g.players.map((p) => {
    let points = 0;
    const reasons: string[] = [];
    if (p.role === g.winner) {
      points += POINTS.win;
      reasons.push(`+${POINTS.win} win`);
    }
    if (p.role === 'imposter' && !p.eliminated) {
      points += POINTS.survive;
      reasons.push(`+${POINTS.survive} survived`);
    }
    if (p.role === 'crew') {
      const spottedIn = new Set<number>();
      for (const r of g.history) {
        const b = r.ballots.find((x) => x.voterId === p.id);
        const target = b && g.players.find((x) => x.id === b.targetId);
        if (target?.role === 'imposter') spottedIn.add(r.vote);
      }
      if (spottedIn.size) {
        points += spottedIn.size * POINTS.spotted;
        reasons.push(`+${spottedIn.size * POINTS.spotted} spotted an imposter`);
      }
    }
    if (p.role === 'imposter' && g.guessCorrect) {
      points += POINTS.guess;
      reasons.push(`+${POINTS.guess} guessed the word`);
    }
    return { playerId: p.id, name: p.name, points, reasons };
  });
}

/** Adds a finished game to the board. Safe to call twice with the same game. */
export function applyGame(board: Scoreboard, g: GameState): Scoreboard {
  if (g.phase !== 'over' || !g.winner || board.counted.includes(g.id)) return board;
  const players = { ...board.players };
  for (const gp of pointsForGame(g)) {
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
  return { games: board.games + 1, players, counted: [...board.counted, g.id].slice(-100) };
}

export function leaderboard(board: Scoreboard): PlayerScore[] {
  return Object.values(board.players).sort(
    (a, b) => b.points - a.points || b.crewWins + b.imposterWins - (a.crewWins + a.imposterWins) || a.name.localeCompare(b.name)
  );
}
