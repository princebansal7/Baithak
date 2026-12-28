import React from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Info, Mic, SkipForward, Vote, X } from 'lucide-react';
import { activePlayers, GameAction, playerById } from '../engine/engine';
import { GameState } from '../engine/types';
import { modeName } from '../copy';
import { Avatar } from '../ui';

interface Props {
  game: GameState;
  act: (a: GameAction) => void;
}

export const Discussion: React.FC<Props> = ({ game, act }) => {
  const order = game.speakerOrder.map((id) => playerById(game, id)!).filter(Boolean);
  const current = order[game.speakerIndex];
  const next = order[game.speakerIndex + 1];
  const allSpoke = game.speakerIndex >= order.length;
  const active = activePlayers(game);
  const impsLeft = game.settings.revealOnElimination ? active.filter((p) => p.role === 'imposter').length : null;
  // clueRounds is a maximum: once reached, the only way on is to vote
  const moreClues = game.roundInCycle < game.settings.clueRounds;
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
              Clue round {game.roundInCycle}{game.settings.clueRounds > 1 ? ` of ${game.settings.clueRounds}` : ''}
            </span>
            {game.settings.surviveVotes > 0
              ? <span>· Vote {game.voteNumber + 1} of {game.settings.surviveVotes} next</span>
              : game.voteNumber > 0 && <span>· {game.voteNumber} vote{game.voteNumber > 1 ? 's' : ''} held</span>}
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
              <p className="text-stone-600 dark:text-stone-300 mt-1">Everyone has given a clue. Question each other and defend your clues, then vote.{moreClues && ' Not sure yet? Go round for more clues.'}</p>
            </div>
          )}

          <p className="hint mt-4">One short clue each, out loud. Don't say the word.</p>

          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            {!allSpoke && (
              <button className="btn-primary flex-1 !min-h-[56px] !text-lg" onClick={() => act({ type: 'next-speaker' })}>
                {next ? <>Next: {next.name} <ChevronRight size={19} /></> : <>Done, open discussion <ChevronRight size={19} /></>}
              </button>
            )}
            <button className={`${allSpoke ? 'btn-primary' : 'btn-secondary'} flex-1 !min-h-[56px] !text-lg`} onClick={() => act({ type: 'start-voting' })}>
              <Vote size={19} /> Start voting
            </button>
            {allSpoke && moreClues && (
              <button className="btn-secondary flex-1 !min-h-[56px] !text-lg" onClick={() => act({ type: 'next-round' })}>
                <SkipForward size={18} /> Another clue round
              </button>
            )}
          </div>
          {allSpoke && (
            <p className="hint mt-3">
              {moreClues
                ? `Another clue round: everyone gives one more clue, in a new order. Up to ${game.settings.clueRounds} rounds before each vote.`
                : game.settings.clueRounds > 1
                  ? `That was the last of ${game.settings.clueRounds} clue rounds. Time to vote.`
                  : 'One clue round before each vote (set in Rules). Time to vote.'}
            </p>
          )}
        </div>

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
      </aside>
    </div>
  );
};
