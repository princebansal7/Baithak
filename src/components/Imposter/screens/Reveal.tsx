import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Eye, EyeOff, MessageCircle, Users, VenetianMask } from 'lucide-react';
import { currentRevealer, GameAction, playerById, secretFor } from '../engine/engine';
import { GameState } from '../engine/types';
import { Avatar, MaskLogo, Stage } from '../ui';

interface Props {
  game: GameState;
  act: (a: GameAction) => void;
}

const Progress: React.FC<{ done: number; total: number }> = ({ done, total }) => (
  <div className="w-full max-w-xs mx-auto">
    <div className="flex justify-between text-sm text-stone-400 mb-1.5">
      <span>Player {Math.min(done + 1, total)} of {total}</span>
      <span>{done} seen</span>
    </div>
    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Players who have seen their word">
      <div className="h-full rounded-full bg-mustard-500 transition-[width] duration-300" style={{ width: `${(done / total) * 100}%` }} />
    </div>
  </div>
);

/** A small label over a big value: the category or hint a player plays from. */
const Clue: React.FC<{ label: string; value: string; size: 'md' | 'lg' }> = ({ label, value, size }) => (
  <div className="flex flex-col items-center max-w-full">
    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-stone-400">{label}</span>
    <span className={`font-display leading-tight text-mustard-400 break-words max-w-full ${size === 'lg' ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'}`}>{value}</span>
  </div>
);

/** Pass → reveal → next player's name. Only one player's secret can ever be on screen. */
export const Reveal: React.FC<Props> = ({ game, act }) => {
  const reduce = useReducedMotion();
  const total = game.revealOrder.length;
  const player = currentRevealer(game);
  const seatIndex = player ? game.players.findIndex((p) => p.id === player.id) : 0;

  /* ── Pass the device ─────────────────────────────────────────────────── */
  if (game.phase === 'pass' && player) {
    return (
      <Stage className="min-h-[min(640px,calc(100svh-8rem))] flex flex-col items-center justify-between gap-8 px-5 py-8 text-center">
        <Progress done={game.revealIndex} total={total} />
        {/* keyed by player, so each new name fades in fresh after the last word is gone */}
        <motion.div key={player.id} initial={reduce ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-3">
          <Avatar name={player.name} index={seatIndex} size={72} />
          <p className="text-stone-300 text-lg">Pass the device to</p>
          <h2 className="font-display text-5xl sm:text-6xl leading-tight text-white break-words max-w-full">{player.name}</h2>
          <p className="text-stone-400 max-w-xs">Make sure nobody else can see the screen.</p>
        </motion.div>
        <div className="w-full max-w-sm flex flex-col gap-2">
          <button className="btn-primary w-full !min-h-[64px] !text-xl" onClick={() => act({ type: 'reveal' })}>
            <Eye size={22} /> Reveal my word
          </button>
          <p className="text-sm text-stone-500">Only tap if you are {player.name}.</p>
        </div>
      </Stage>
    );
  }

  /* ── The secret ──────────────────────────────────────────────────────── */
  if (game.phase === 'reveal' && player) {
    const card = secretFor(game, player.id);
    const imp = card.role === 'imposter';
    const unknownRole = card.role === null;
    return (
      <Stage tone={imp ? 'danger' : 'neutral'} className="min-h-[min(640px,calc(100svh-8rem))] flex flex-col items-center justify-between gap-6 px-5 py-8 text-center">
        <p className="text-stone-300">
          <span className="font-semibold text-white">{player.name}</span>, this is for you only.
        </p>

        <div className="w-full max-w-sm" style={{ perspective: 1000 }}>
          <motion.div
            initial={reduce ? false : { rotateY: -180, opacity: 0.4 }}
            animate={{ rotateY: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.3, 1] }}
            style={{ transformStyle: 'preserve-3d', backfaceVisibility: 'hidden' }}
            className={`rounded-[1.5rem] px-5 py-7 flex flex-col items-center gap-3 border-2
              ${imp ? 'bg-crimson-700/30 border-crimson-400' : 'bg-white/[0.06] border-white/15'}`}
          >
            {card.role && (
              <div className="flex flex-col items-center gap-1">
                {imp ? <VenetianMask size={44} className="text-crimson-300" /> : <Users size={36} className="text-mor-400" />}
                <div className={`font-display text-3xl sm:text-4xl leading-tight ${imp ? 'text-crimson-200' : 'text-mor-400'}`}>
                  {imp ? 'You are an IMPOSTER' : 'You are crew'}
                </div>
                <div className="text-sm text-stone-400">{imp ? 'Blend in. Avoid getting caught.' : 'Find the imposters.'}</div>
              </div>
            )}

            {card.word ? (
              <>
                {card.category && <Clue label="Category" value={card.category} size="md" />}
                <div className="font-display text-[2.8rem] sm:text-6xl leading-tight text-white break-words max-w-full">{card.word}</div>
              </>
            ) : (
              <>
                <div className="font-display text-2xl text-white">You have no word</div>
                {/* with no word, the category or hint is all they have, so it's the biggest thing here */}
                {card.category && <Clue label="Category" value={card.category} size="lg" />}
                {!card.category && !card.hint && <div className="text-sm text-stone-400">Listen to the clues, work out the word, and blend in.</div>}
              </>
            )}

            {card.hint && <Clue label="Hint" value={card.hint} size={card.word ? 'md' : 'lg'} />}
            {card.teammates.length > 0 && (
              <div className="flex flex-col items-center">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-crimson-200/80">Fellow imposter{card.teammates.length > 1 ? 's' : ''}</span>
                <b className="text-xl text-white">{card.teammates.join(', ')}</b>
              </div>
            )}
          </motion.div>
        </div>

        {unknownRole && (
          <p className="text-sm text-stone-400 max-w-xs">
            You aren't told your role. If the clues don't fit your word, you might be the imposter.
          </p>
        )}

        <div className="w-full max-w-sm flex flex-col gap-2.5">
          <button className="btn-primary w-full !min-h-[64px] !text-lg" onClick={() => act({ type: 'pass-on' })}>
            <EyeOff size={20} /> Hide my word and pass on
          </button>
          <button className="btn-ghost w-full !text-stone-300" onClick={() => act({ type: 'conceal' })}>
            Hide for now (I'll look again)
          </button>
        </div>
      </Stage>
    );
  }

  /* ── Everyone has seen their word: back to the host ──────────────────── */
  const host = playerById(game, game.hostId);
  return (
    <motion.div initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
      <Stage tone="black" className="min-h-[min(640px,calc(100svh-8rem))] flex flex-col items-center justify-between gap-8 px-5 py-8 text-center">
        <Progress done={game.revealIndex} total={total} />
        <div className="flex flex-col items-center gap-3">
          <MessageCircle size={46} className="text-mustard-400" />
          <h2 className="font-display text-4xl sm:text-5xl text-white">Everyone has a word</h2>
          <p className="text-stone-300 text-lg max-w-xs">
            Hand the device back{host ? ` to ${host.name}` : ' to the host'} to start the clues.
          </p>
        </div>
        <div className="w-full max-w-sm flex flex-col gap-2">
          <MaskLogo size={56} className="mx-auto mb-2 opacity-80" />
          <button className="btn-primary w-full !min-h-[64px] !text-lg" onClick={() => act({ type: 'ready' })}>
            Start the clues
          </button>
        </div>
      </Stage>
    </motion.div>
  );
};
