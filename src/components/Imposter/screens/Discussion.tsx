import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Info, Mic, Pause, Play, RotateCcw, SkipForward, TimerOff, Vote, X } from 'lucide-react';
import { activePlayers, GameAction, playerById, timerRemaining } from '../engine/engine';
import { GameState } from '../engine/types';
import { modeName } from '../copy';
import { Avatar, buzz, fmtTime } from '../ui';

interface Props {
  game: GameState;
  act: (a: GameAction) => void;
  sound: { playTick: () => void; playTimeUp: () => void };
}

/** Re-renders while the timer runs. The time itself comes from the stored end time. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    const onVisible = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [active]);
  return active ? now : Date.now();
}

/** Plays the last-five-seconds ticks and the buzzer, and stops the timer at zero. */
function useTimerAlarm({ game, act, sound }: Props) {
  const t = game.timer;
  const running = t.endsAt !== null;
  const now = useNow(running);
  const left = timerRemaining(t, now);
  const lastSecond = useRef<number | null>(null);
  useEffect(() => {
    if (!running) { lastSecond.current = null; return; }
    const s = Math.ceil(left / 1000);
    if (s !== lastSecond.current) {
      if (s > 0 && s <= 5 && lastSecond.current !== null) sound.playTick();
      lastSecond.current = s;
    }
    if (left <= 0) {
      sound.playTimeUp();
      buzz([200, 80, 200]);
      act({ type: 'timer', op: 'end', now: Date.now() });
    }
  }, [left, running, sound, act]);
}

const TimerCard: React.FC<Props & { className?: string }> = ({ game, act, className = '' }) => {
  const t = game.timer;
  const now = useNow(t.endsAt !== null);
  const left = timerRemaining(t, now);
  const running = t.endsAt !== null;
  const low = left <= 10000 && left > 0;

  if (t.durationMs <= 0) return null;
  const frac = left / t.durationMs;
  const r = 52;
  const c = 2 * Math.PI * r;
  const finished = left <= 0;

  return (
    <div className={`glass-card p-5 flex-col items-center gap-4 ${className}`}>
      <div className="relative w-40 h-40">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={r} fill="none" stroke="var(--raised)" strokeWidth="9" />
          <circle cx="60" cy="60" r={r} fill="none" strokeWidth="9" strokeLinecap="round"
            stroke={low || finished ? '#dc2626' : '#f2a516'} strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
            style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.2s' }} />
        </svg>
        <span role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}
          className={`absolute inset-0 flex flex-col items-center justify-center pt-2 font-display text-5xl tabular-nums ${low || finished ? 'text-red-600 dark:text-red-400' : 'text-stone-900 dark:text-stone-50'}`}>
          {finished ? <span className="text-3xl">Time!</span> : fmtTime(left)}
        </span>
      </div>
      <div className="flex gap-2 w-full">
        {running ? (
          <button className="btn-secondary flex-1" onClick={() => act({ type: 'timer', op: 'pause', now: Date.now() })}>
            <Pause size={16} /> Pause
          </button>
        ) : (
          <button className="btn-primary flex-1" onClick={() => act({ type: 'timer', op: 'start', now: Date.now() })}>
            <Play size={16} fill="currentColor" /> {finished ? 'Restart' : t.remainingMs < t.durationMs ? 'Resume' : 'Start timer'}
          </button>
        )}
        <button className="btn-secondary !px-3" onClick={() => act({ type: 'timer', op: 'reset', now: Date.now() })} aria-label="Reset timer" title="Reset">
          <RotateCcw size={16} />
        </button>
        <button className="btn-secondary !px-3" onClick={() => act({ type: 'timer', op: 'end', now: Date.now() })} disabled={finished} aria-label="End timer now" title="End now">
          <TimerOff size={16} />
        </button>
      </div>
    </div>
  );
};

export const Discussion: React.FC<Props & { onAbandon: () => void }> = ({ game, act, sound, onAbandon }) => {
  useTimerAlarm({ game, act, sound });
  const order = game.speakerOrder.map((id) => playerById(game, id)!).filter(Boolean);
  const current = order[game.speakerIndex];
  const next = order[game.speakerIndex + 1];
  const allSpoke = game.speakerIndex >= order.length;
  const active = activePlayers(game);
  const impsLeft = game.settings.revealOnElimination ? active.filter((p) => p.role === 'imposter').length : null;
  const readyToVote = allSpoke && game.roundInCycle >= game.settings.clueRounds;
  const seat = (id: string) => game.players.findIndex((p) => p.id === id);
  const showCategory = game.settings.mode !== 'mystery' && game.settings.showCategory && game.settings.wordSource !== 'custom';

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
      <div className="flex flex-col gap-4 min-w-0">
        {game.notice && (
          <div className="flex items-start gap-2.5 rounded-xl p-3 bg-mustard-50 text-mustard-900 dark:bg-mustard-500/10 dark:text-mustard-200">
            <Info size={18} className="flex-shrink-0 mt-0.5" />
            <span className="flex-1">{game.notice}</span>
            <button className="icon-btn !w-8 !h-8" onClick={() => act({ type: 'dismiss-notice' })} aria-label="Dismiss"><X size={16} /></button>
          </div>
        )}

        <div className="glass-card p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-stone-500 dark:text-stone-400">
            <span className="text-crimson-600 dark:text-crimson-400 uppercase tracking-wider">
              Round {game.roundInCycle}{game.settings.clueRounds > 1 ? ` of ${game.settings.clueRounds}` : ''}
            </span>
            {game.voteNumber > 0 && <span>· {game.voteNumber} vote{game.voteNumber > 1 ? 's' : ''} held</span>}
            <span>· {modeName(game.settings.mode)}</span>
            {showCategory && <span>· {game.pair.category}</span>}
          </div>

          {!allSpoke && current ? (
            <motion.div key={`${game.round}-${game.speakerIndex}`} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="mt-5 flex items-center gap-4">
              <Avatar name={current.name} index={seat(current.id)} size={64} />
              <div className="min-w-0">
                <div className="text-stone-500 dark:text-stone-400 flex items-center gap-1.5"><Mic size={15} /> Clue from</div>
                <div className="font-display text-4xl sm:text-5xl leading-tight text-stone-900 dark:text-stone-50 break-words">{current.name}</div>
                <div className="text-stone-500 dark:text-stone-400">{next ? <>Next up: <b className="text-stone-700 dark:text-stone-200">{next.name}</b></> : 'Last clue of the round'}</div>
              </div>
            </motion.div>
          ) : (
            <div className="mt-5">
              <div className="font-display text-3xl sm:text-4xl text-stone-900 dark:text-stone-50">Open discussion</div>
              <p className="text-stone-600 dark:text-stone-300 mt-1">Everyone has given a clue. Question each other, defend your clue, then vote or go round again.</p>
            </div>
          )}

          <p className="hint mt-4">One short clue each, out loud. Don't say the word.</p>

          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            {!allSpoke && (
              <button className="btn-primary flex-1 !min-h-[56px] !text-lg" onClick={() => act({ type: 'next-speaker' })}>
                {next ? <>Next: {next.name} <ChevronRight size={19} /></> : <>Done, open discussion <ChevronRight size={19} /></>}
              </button>
            )}
            <button className={`${readyToVote ? 'btn-primary' : 'btn-secondary'} flex-1 !min-h-[56px] !text-lg`} onClick={() => act({ type: 'start-voting' })}>
              <Vote size={19} /> Start voting
            </button>
            {allSpoke && (
              <button className={`${readyToVote ? 'btn-secondary' : 'btn-primary'} flex-1 !min-h-[56px] !text-lg`} onClick={() => act({ type: 'next-round' })}>
                <SkipForward size={18} /> Another round
              </button>
            )}
          </div>
        </div>

        <TimerCard game={game} act={act} sound={sound} className="flex lg:hidden" />

        <div className="glass-card p-5">
          <h3 className="panel-title !text-xl">Clue order</h3>
          <ol className="mt-3 flex flex-col gap-1">
            {order.map((p, i) => {
              const isNow = i === game.speakerIndex;
              const spoke = i < game.speakerIndex;
              return (
                <li key={p.id} className={`flex items-center gap-3 rounded-xl px-2.5 py-1.5 ${isNow ? 'bg-crimson-50 dark:bg-crimson-500/15' : ''}`} aria-current={isNow ? 'step' : undefined}>
                  <span className="w-5 text-right text-sm tabular-nums text-stone-400">{i + 1}</span>
                  <Avatar name={p.name} index={seat(p.id)} size={30} muted={p.eliminated} />
                  <span className={`flex-1 font-semibold ${spoke ? 'text-stone-400 dark:text-stone-500' : 'text-stone-900 dark:text-stone-50'}`}>{p.name}</span>
                  {p.eliminated && <span className="text-xs font-bold uppercase text-stone-400">out</span>}
                  {isNow && <span className="text-xs font-bold uppercase text-crimson-600 dark:text-crimson-400">speaking</span>}
                  {spoke && <span className="text-xs text-stone-400">done</span>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
        <TimerCard game={game} act={act} sound={sound} className="hidden lg:flex" />

        <div className="glass-card p-5">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-[var(--raised)] py-3">
              <div className="font-display text-3xl tabular-nums text-stone-900 dark:text-stone-50">{active.length}</div>
              <div className="text-sm text-stone-500 dark:text-stone-400">still in</div>
            </div>
            <div className="rounded-xl bg-[var(--raised)] py-3">
              <div className="font-display text-3xl tabular-nums text-crimson-600 dark:text-crimson-400">{impsLeft ?? game.settings.imposters}</div>
              <div className="text-sm text-stone-500 dark:text-stone-400">{impsLeft === null ? 'imposters at start' : 'imposters left'}</div>
            </div>
          </div>
          {game.players.some((p) => p.eliminated) && (
            <div className="mt-3 text-sm text-stone-500 dark:text-stone-400">
              Out: {game.players.filter((p) => p.eliminated).map((p) => p.name).join(', ')}
            </div>
          )}
          <label className="block mt-4">
            <span className="block text-sm font-semibold text-stone-700 dark:text-stone-200 mb-1">Host notes</span>
            <textarea
              className="field !min-h-[88px] py-2.5 resize-y"
              placeholder="Who said what. No secrets here: everyone can see it."
              value={game.notes}
              onChange={(e) => act({ type: 'notes', text: e.target.value })}
            />
          </label>
        </div>

        <button className="btn-ghost text-red-600 dark:text-red-400" onClick={onAbandon}>
          <X size={16} /> End this game
        </button>
      </aside>
    </div>
  );
};
