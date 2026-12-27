import React from 'react';
import { ArrowLeft, Crown, RotateCcw } from 'lucide-react';
import { leaderboard, Scoreboard } from '../engine/scoring';

export const Leaderboard: React.FC<{ board: Scoreboard; onReset: () => void; onBack: () => void }> = ({ board, onReset, onBack }) => {
  const rows = leaderboard(board);
  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-4">
      <button className="btn-ghost self-start !px-2" onClick={onBack}><ArrowLeft size={17} /> Back</button>
      <div className="glass-card p-5 sm:p-7">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="panel-title !text-3xl">Leaderboard</h2>
          <span className="text-stone-500 dark:text-stone-400">{board.games} game{board.games === 1 ? '' : 's'} played</span>
        </div>
        {rows.length === 0 ? (
          <p className="hint py-10 text-center">No scores yet. Finish a game with scoring on and they'll show up here.</p>
        ) : (
          <div className="mt-4 overflow-x-auto -mx-2">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-stone-500 dark:text-stone-400">
                  <th className="px-2 py-2 font-semibold w-8">#</th>
                  <th className="px-2 py-2 font-semibold">Player</th>
                  <th className="px-2 py-2 font-semibold text-right">Points</th>
                  <th className="px-2 py-2 font-semibold text-right">Games</th>
                  <th className="px-2 py-2 font-semibold text-right" title="Wins as crew">Crew wins</th>
                  <th className="px-2 py-2 font-semibold text-right" title="Wins as imposter">Imposter wins</th>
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
        <p className="hint mt-4">Scores are saved in this browser only, matched by player name.</p>
      </div>
      {rows.length > 0 && (
        <button
          className="btn-ghost self-center text-red-600 dark:text-red-400"
          onClick={() => { if (window.confirm('Reset every score on the leaderboard? This cannot be undone.')) onReset(); }}
        >
          <RotateCcw size={16} /> Reset scores
        </button>
      )}
    </div>
  );
};
