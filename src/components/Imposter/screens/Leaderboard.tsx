import React from 'react';
import { ArrowLeft, ChevronDown, Crown, Info, RotateCcw } from 'lucide-react';
import { GameRecord, leaderboard, Scoreboard } from '../engine/scoring';
import { PointsRules, Scorecard } from './Points';
import { RoleBadge } from '../ui';

interface Props {
  board: Scoreboard;
  /** a game is still being played: its points aren't on the board yet */
  inProgress: boolean;
  /** "Keep score" is off in the settings */
  scoringOff: boolean;
  onReset: () => void;
  onBack: () => void;
}

/** A <details> summary without the browser's own marker; pair with the chevron below. */
const SUMMARY = 'list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none';
const Chevron = () => <ChevronDown size={20} className="flex-shrink-0 text-stone-400 transition-transform group-open:rotate-180" aria-hidden />;

const when = (at: number) =>
  at ? new Date(at).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

/** One past game, closed to its words and winner; open for every player's role and points. */
const GameCard: React.FC<{ game: GameRecord }> = ({ game: h }) => {
  const meta = [h.category, when(h.at)].filter(Boolean).join(' · ');
  return (
    <li>
      <details className="group rounded-2xl bg-[var(--raised)]">
        <summary className={`${SUMMARY} block p-4`}>
          <div className="flex items-center gap-3">
            <span className="flex-1 font-display text-xl text-stone-900 dark:text-stone-50">Game {h.number}</span>
            <span className={`text-sm font-bold ${h.winner === 'imposter' ? 'text-crimson-600 dark:text-crimson-400' : 'text-mor-600 dark:text-mor-400'}`}>
              {h.winner === 'imposter' ? 'Imposters won' : 'The crew won'}
            </span>
            <Chevron />
          </div>
          {h.crewWord && (
            <div className="mt-0.5 text-stone-700 dark:text-stone-200">
              Crew: <b>{h.crewWord}</b> · Imposters: <b>{h.imposterWord ?? 'no word'}</b>
            </div>
          )}
          {meta && <div className="text-sm text-stone-500 dark:text-stone-400">{meta}</div>}
        </summary>
        <div className="px-4 pb-4">
          <ul className="flex flex-col divide-y divide-[var(--border-color)]">
            {h.rows.map((r) => (
              <li key={r.name.toLowerCase()} className="flex items-center gap-2.5 py-1.5">
                <span className="font-semibold text-stone-900 dark:text-stone-50 truncate">{r.name}</span>
                <RoleBadge role={r.role} />
                <span className={`ml-auto font-display text-lg tabular-nums ${r.points ? 'text-stone-900 dark:text-stone-50' : 'text-stone-400'}`}>+{r.points}</span>
              </li>
            ))}
          </ul>
          <details className="mt-1.5">
            <summary className="cursor-pointer text-sm font-semibold text-crimson-600 dark:text-crimson-400">Where the points came from</summary>
            <Scorecard rows={h.rows.map((r, i) => ({ ...r, key: r.name.toLowerCase(), seat: i }))} />
          </details>
        </div>
      </details>
    </li>
  );
};

export const Leaderboard: React.FC<Props> = ({ board, inProgress, scoringOff, onReset, onBack }) => {
  const rows = leaderboard(board);
  const notes = [
    scoringOff && 'Keep score is off (Setup → Rules), so new games aren\'t being added. Turn it on to score them.',
    inProgress && 'A game is in progress. Its points are added here when it ends, or when the host taps End game → End and count points. Until then they stay hidden, so they can\'t give the imposters away.',
  ].filter(Boolean) as string[];
  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-4">
      <button className="btn-ghost self-start !px-2" onClick={onBack}><ArrowLeft size={17} /> Back</button>
      {notes.map((n) => (
        <div key={n} className="flex items-start gap-2.5 rounded-xl p-3 bg-mustard-50 text-mustard-900 dark:bg-mustard-500/10 dark:text-mustard-200">
          <Info size={18} className="flex-shrink-0 mt-0.5" /> <span>{n}</span>
        </div>
      ))}
      <div className="glass-card p-5 sm:p-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="panel-title !text-3xl">Leaderboard</h2>
          <span className="text-stone-500 dark:text-stone-400">{board.games} game{board.games === 1 ? '' : 's'} played</span>
        </div>
        {rows.length === 0 ? (
          <p className="hint py-10 text-center">No scores yet. Finish a game (or end it with End and count points) and the points show up here.</p>
        ) : (
          <div className="mt-4 overflow-x-auto -mx-2">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-stone-500 dark:text-stone-400">
                  <th className="px-2 py-2 font-semibold w-8">#</th>
                  <th className="px-2 py-2 font-semibold">Player</th>
                  <th className="px-2 py-2 font-semibold text-right">Total points</th>
                  <th className="px-2 py-2 font-semibold text-right">Games</th>
                  <th className="px-2 py-2 font-semibold text-right">Won as crew</th>
                  <th className="px-2 py-2 font-semibold text-right">Won as imposter</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {rows.map((p, i) => (
                  <tr key={p.name.toLowerCase()} className="text-stone-800 dark:text-stone-100">
                    <td className="px-2 py-2.5 tabular-nums text-stone-400">{i === 0 && p.points > 0 ? <Crown size={16} className="text-mustard-500" aria-label="Leader" /> : i + 1}</td>
                    <td className="px-2 py-2.5 font-semibold">{p.name}</td>
                    <td className="px-2 py-2.5 text-right font-display text-xl tabular-nums">{p.points}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.games}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.crewWins}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{p.imposterWins}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint mt-4">Total points add up across every game, matched by player name and saved in this browser only.</p>
      </div>
      {board.history.length > 0 && (
        <div className="glass-card p-5 sm:p-7">
          <h3 className="panel-title !text-2xl">Game by game</h3>
          <p className="hint mt-1">
            Newest first. Tap a game to see who was crew, who was an imposter, and what each scored.
            {board.games > board.history.length && ` Showing the last ${board.history.length} games; the totals above count all ${board.games}.`}
          </p>
          <ol className="mt-3 flex flex-col gap-3">
            {[...board.history].reverse().map((h) => <GameCard key={`${h.number}-${h.id}`} game={h} />)}
          </ol>
        </div>
      )}
      <details className="group glass-card p-5 sm:p-7">
        <summary className={`${SUMMARY} flex items-center justify-between gap-3`}>
          <h3 className="panel-title !text-2xl">How points work</h3>
          <Chevron />
        </summary>
        <div className="mt-3"><PointsRules /></div>
      </details>
      {rows.length > 0 && (
        <button
          className="btn-ghost self-center text-red-600 dark:text-red-400"
          onClick={onReset}
        >
          <RotateCcw size={16} /> Reset scores
        </button>
      )}
    </div>
  );
};
