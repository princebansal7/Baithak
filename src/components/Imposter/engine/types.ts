export type Difficulty = 'easy' | 'medium' | 'hard';
export type Role = 'crew' | 'imposter';

/**
 * classic  – everyone gets a word; nobody is told their role
 * informed – imposters are told they're imposters; crew just gets the word
 * roles    – everyone is told their own role
 * mystery  – word only, no category, harder pairs
 * blank    – crew gets the word, imposters get no word (maybe a clue) and know it
 */
export type Mode = 'classic' | 'informed' | 'roles' | 'mystery' | 'blank';
export type WordSource = 'deck' | 'custom';
export type VotingMethod = 'group' | 'private';
export type TieRule = 'revote' | 'discuss' | 'none' | 'host';
export type BlankClue = 'nothing' | 'category' | 'hint';

export interface WordPair {
  id: string;
  categoryId: string;
  category: string;
  wordA: string;
  wordB: string;
  difficulty: Difficulty;
  hint: string;
  /** wordA is always the crew's word */
  directional: boolean;
}

export interface CustomPairDraft {
  category: string;
  wordA: string;
  wordB: string;
  /** which word the crew gets */
  crewWord: 'a' | 'b' | 'random';
}

export interface Settings {
  mode: Mode;
  /** follow the recommended count for the number of players */
  autoImposters: boolean;
  imposters: number;
  wordSource: WordSource;
  /** selected category ids; RANDOM_MIX means every category */
  categoryIds: string[];
  difficulty: Difficulty | 'any';
  /** clue rounds before the game suggests a vote */
  clueRounds: number;
  /** discussion timer per round in seconds, 0 = no timer */
  timerSeconds: number;
  randomRevealOrder: boolean;
  showCategory: boolean;
  avoidRepeats: boolean;
  /** in Informed and Role Reveal, imposters also see the pair's hint */
  imposterHint: boolean;
  /** imposters who know their role also see who the other imposters are */
  imposterTeammates: boolean;
  /** what imposters get in No Word mode */
  blankClue: BlankClue;
  votingMethod: VotingMethod;
  tieRule: TieRule;
  revealOnElimination: boolean;
  eliminatedCanClue: boolean;
  eliminatedCanVote: boolean;
  /** show who voted for whom on the results and end screens */
  showVotes: boolean;
  /** imposters get one guess at the crew's word before the crew's win is confirmed */
  finalGuess: boolean;
  /** imposters win if they survive this many votes, 0 = off */
  surviveVotes: number;
  scoring: boolean;
}

export interface RosterPlayer {
  id: string;
  name: string;
}

export interface GamePlayer extends RosterPlayer {
  role: Role;
  eliminated: boolean;
  /** which vote put them out */
  outInVote?: number;
}

export interface Ballot {
  voterId: string;
  targetId: string;
}

export interface VoteRecord {
  vote: number;
  method: VotingMethod;
  revote: boolean;
  candidates: string[];
  ballots: Ballot[];
  tally: Record<string, number>;
  eliminatedId: string | null;
  outcome: 'eliminated' | 'revote' | 'discuss' | 'no-elimination';
}

export interface VotingState {
  method: VotingMethod;
  revote: boolean;
  candidates: string[];
  voters: string[];
  index: number;
  /** private voting only: pass the device, cast the ballot; 'handoff' once everyone has voted */
  step: 'pass' | 'ballot' | 'handoff';
  ballots: Ballot[];
}

export interface Tally {
  counts: Record<string, number>;
  top: string[];
  max: number;
  tie: boolean;
}

export interface TimerState {
  durationMs: number;
  /** set while running */
  endsAt: number | null;
  /** remaining time while paused */
  remainingMs: number;
}

export type Phase =
  | 'pass'        // privacy screen: pass the device to the next player
  | 'reveal'      // that player's secret is on screen
  | 'handoff'     // everyone has seen their word: hand the device to the host
  | 'discussion'
  | 'voting'
  | 'results'
  | 'elimination'
  | 'guess'       // imposters' last guess at the crew's word
  | 'over';

export interface GameState {
  v: 1;
  id: string;
  createdAt: number;
  phase: Phase;
  settings: Settings;
  players: GamePlayer[];
  hostId: string | null;
  hostPlays: boolean;
  pair: {
    id: string;
    category: string;
    crewWord: string;
    /** null in No Word mode */
    imposterWord: string | null;
    hint: string;
  };
  revealOrder: string[];
  revealIndex: number;
  /** clue rounds played so far, counting the current one */
  round: number;
  /** rounds since the last vote */
  roundInCycle: number;
  speakerOrder: string[];
  /** equals speakerOrder.length once everyone has given a clue */
  speakerIndex: number;
  timer: TimerState;
  /** completed votes */
  voteNumber: number;
  voting: VotingState | null;
  results: Tally | null;
  lastEliminatedId: string | null;
  history: VoteRecord[];
  winner: Role | null;
  winReason: string | null;
  guessCorrect: boolean | null;
  notes: string;
  /** a message for the host, e.g. the word pile was reshuffled */
  notice: string | null;
}

/** What one player sees on their secret card. */
export interface SecretCard {
  name: string;
  word: string | null;
  category: string | null;
  /** null when the mode doesn't tell players their role */
  role: Role | null;
  hint: string | null;
  teammates: string[];
}
