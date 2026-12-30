import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Home, RotateCcw, Settings2, Trophy, Users, VenetianMask } from 'lucide-react';
import { playerById } from '../engine/engine';
import { POINTS, pointsForGame, roundWinners, sortScorecard } from '../engine/scoring';
import { GamePlayer, GameState } from '../engine/types';
import { PointsRules, Scorecard } from './Points';
import Confetti from '../../Confetti';
import { Avatar, RoleBadge, Stage } from '../ui';

interface Props {
  game: GameState;
  onPlayAgain: () => void;
  onSettings: () => void;
  onHome: () => void;
  onLeaderboard: () => void;
  playWin: () => void;
}

/** Games already celebrated, so coming back to this screen (e.g. from the leaderboard) stays quiet. */
const celebrated = new Set<string>();

export const GameOver: React.FC<Props> = ({ game, onPlayAgain, onSettings, onHome, onLeaderboard, playWin }) => {
  const reduce = useReducedMotion();
  const impsWon = game.winner === 'imposter';
  const points = game.settings.scoring ? pointsForGame(game) : [];
  const name = (id: string | null) => (id ? playerById(game, id)?.name ?? '?' : 'nobody');
  const seat = (id: string) => game.players.findIndex((p) => p.id === id);
  const sorted = [...game.players].sort((a, b) => (a.role === b.role ? 0 : a.role === 'imposter' ? -1 : 1));
  const votes = game.history;
  const status = (p: GamePlayer) => (p.eliminated ? `Out in vote ${p.outInVote}` : 'Made it to the end');
  const rounds = roundWinners(game);

  // the sound and confetti happen once per game, the first time this screen shows
  const [firstShow] = useState(() => !celebrated.has(game.id));
  useEffect(() => {
    if (celebrated.has(game.id)) return;
    celebrated.add(game.id);
    playWin();
  }, [game.id, playWin]);

  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-4">
      {firstShow && !reduce && <Confetti />}
      <motion.div initial={reduce ? false : { scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 18 }}>
        <Stage tone={impsWon ? 'danger' : 'neutral'} className="px-5 py-9 sm:py-12 text-center">
          <div className="flex justify-center">
            {impsWon ? <VenetianMask size={58} className="text-crimson-300" /> : <Users size={52} className="text-mor-400" />}
          </div>
          <h2 className="mt-3 font-display text-5xl sm:text-6xl text-white">{impsWon ? 'Imposters win!' : 'The crew wins!'}</h2>
          <p className="mt-2 text-lg text-stone-300">{game.winReason}</p>

          <div className="mt-7 grid grid-cols-2 gap-3 max-w-md mx-auto">
            <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-4">
              <div className="text-xs uppercase tracking-widest text-mor-400 font-semibold">Crew's word</div>
              <div className="font-display text-[clamp(1.25rem,5.5vw,1.9rem)] leading-tight text-white [overflow-wrap:anywhere] mt-1">{game.pair.crewWord}</div>
            </div>
            <div className="rounded-2xl bg-crimson-600/25 border border-crimson-400/40 p-4">
              <div className="text-xs uppercase tracking-widest text-crimson-200 font-semibold">Imposters' word</div>
              <div className="font-display text-[clamp(1.25rem,5.5vw,1.9rem)] leading-tight text-white [overflow-wrap:anywhere] mt-1">{game.pair.imposterWord ?? <span className="text-stone-400 text-xl">No word</span>}</div>
            </div>
          </div>
          <p className="mt-4 text-stone-400">
            Category <b className="text-stone-200">{game.pair.category}</b> · {game.round} round{game.round === 1 ? '' : 's'} · {game.voteNumber} vote{game.voteNumber === 1 ? '' : 's'}
          </p>
        </Stage>
      </motion.div>

      <div className="glass-card p-5 sm:p-6">
        {game.settings.scoring ? (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="panel-title !text-xl">Scorecard</h3>
              <span className="text-sm text-stone-500 dark:text-stone-400">Added to the leaderboard</span>
            </div>
            <div className="mt-1">
              <Scorecard rows={sortScorecard(game.players.map((p) => {
                const pts = points.find((x) => x.playerId === p.id)!;
                return { key: p.id, name: p.name, role: p.role, points: pts.points, items: pts.items, seat: seat(p.id), note: status(p) };
              }))} />
            </div>
            <details className="mt-3 rounded-xl bg-[var(--raised)] px-4 py-3">
              <summary className="cursor-pointer font-semibold text-stone-800 dark:text-stone-100">How points work</summary>
              <div className="mt-2"><PointsRules /></div>
            </details>
          </>
        ) : (
          <>
            <h3 className="panel-title !text-xl">Who was who</h3>
            <p className="hint mt-1">Keep score was off for this game, so it wasn't added to the leaderboard.</p>
            <ul className="mt-3 flex flex-col divide-y divide-[var(--border-color)]">
              {sorted.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5">
                  <Avatar name={p.name} index={seat(p.id)} size={34} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold text-stone-900 dark:text-stone-50 truncate">{p.name}</span>
                    <span className="block text-sm text-stone-500 dark:text-stone-400">{status(p)}</span>
                  </span>
                  <RoleBadge role={p.role} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {votes.length > 0 && (
        <div className="glass-card p-5 sm:p-6">
          <h3 className="panel-title !text-xl">How the votes went</h3>
          <ol className="mt-3 flex flex-col gap-3">
            {votes.map((r, i) => (
              <li key={i} className="rounded-xl bg-[var(--raised)] p-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-stone-900 dark:text-stone-50">
                  <span className="flex-1 min-w-0">
                    Vote {r.vote}{r.revote ? ' (revote)' : ''}:{' '}
                    {r.outcome === 'eliminated' ? `${name(r.eliminatedId)} out` : r.outcome === 'revote' ? 'tie, so a revote' : r.outcome === 'discuss' ? 'tie, so another round' : 'nobody out'}
                  </span>
                  {game.settings.scoring && (r.outcome === 'eliminated' || r.outcome === 'no-elimination') && (() => {
                    const crew = rounds.find((x) => x.vote === r.vote)?.winner === 'crew';
                    return (
                      <span className={`text-xs font-bold uppercase tracking-wide rounded-full px-2.5 py-1 text-white ${crew ? 'bg-mor-600' : 'bg-crimson-600'}`}>
                        {crew ? `Crew +${POINTS.crewRound} each` : `Imposters +${POINTS.imposterRound} each`}
                      </span>
                    );
                  })()}
                </div>
                {game.settings.showVotes && r.ballots.length > 0 && (
                  <div className="text-sm text-stone-600 dark:text-stone-300 mt-1">
                    {r.ballots.map((b) => `${name(b.voterId)} → ${name(b.targetId)}`).join(' · ')}
                  </div>
                )}
                {r.method === 'group' && <div className="text-sm text-stone-500 dark:text-stone-400">Decided out loud</div>}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-2.5">
        <button className="btn-primary !min-h-[58px] !text-lg sm:col-span-2" onClick={onPlayAgain}>
          <RotateCcw size={18} /> Play again, same players
        </button>
        <button className="btn-secondary !min-h-[52px]" onClick={onSettings}><Settings2 size={17} /> Change settings</button>
        <button className="btn-secondary !min-h-[52px]" onClick={onLeaderboard}><Trophy size={17} /> Leaderboard</button>
        <button className="btn-ghost sm:col-span-2" onClick={onHome}><Home size={17} /> Back to Imposter home</button>
      </div>
    </div>
  );
};
