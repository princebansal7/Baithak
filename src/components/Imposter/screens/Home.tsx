import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { BookOpen, Play, RotateCcw, Trophy, PenLine } from 'lucide-react';
import { MaskLogo, Stage } from '../ui';
import { GameState } from '../engine/types';

const PHASE_LABEL: Record<GameState['phase'], string> = {
  pass: 'handing out words', reveal: 'handing out words', handoff: 'handing out words',
  discussion: 'discussion', voting: 'voting', results: 'vote results', elimination: 'elimination',
  guess: 'last guess', over: 'finished',
};

export const Home: React.FC<{
  game: GameState | null;
  onResume: () => void;
  onNew: () => void;
  onHowTo: () => void;
  onLeaderboard: () => void;
  onWords: () => void;
}> = ({ game, onResume, onNew, onHowTo, onLeaderboard, onWords }) => {
  const reduce = useReducedMotion();
  const unfinished = game && game.phase !== 'over' ? game : null;

  return (
    <Stage className="px-5 py-10 sm:px-10 sm:py-14" tone="danger">
      {/* drifting suspicion: faint masks in the background */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {[[8, 18, -14, 0.07], [82, 12, 12, 0.06], [70, 72, -8, 0.05], [14, 78, 18, 0.05]].map(([x, y, r, o], i) => (
          <motion.span
            key={i}
            className="absolute"
            style={{ left: `${x}%`, top: `${y}%`, opacity: o, rotate: r }}
            animate={reduce ? undefined : { y: [0, -8, 0] }}
            transition={{ duration: 5 + i, repeat: Infinity, ease: 'easeInOut' }}
          >
            <MaskLogo size={90 + i * 14} />
          </motion.span>
        ))}
      </div>

      <div className="relative max-w-xl mx-auto flex flex-col items-center text-center">
        <motion.div
          initial={reduce ? false : { scale: 0.6, rotate: -12, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 14 }}
        >
          <MaskLogo size={112} />
        </motion.div>
        <h2 className="mt-4 font-display text-[3.3rem] sm:text-7xl leading-none tracking-[0.08em] text-white">IMPOSTER</h2>
        <p className="mt-3 font-display text-2xl text-mustard-400">Trust no clue.</p>
        <p className="mt-3 text-lg text-stone-300 max-w-md">
          Same category. Different secret. Can you spot the imposters?
        </p>

        <div className="mt-8 w-full max-w-sm flex flex-col gap-3">
          {unfinished && (
            <button className="btn-primary w-full !min-h-[58px] !text-lg" onClick={onResume}>
              <RotateCcw size={19} /> Resume game
              <span className="font-medium text-white/75 text-base">· {PHASE_LABEL[unfinished.phase]}</span>
            </button>
          )}
          <button className={`${unfinished ? 'btn-secondary' : 'btn-primary'} w-full !min-h-[58px] !text-lg`} onClick={onNew}>
            <Play size={19} fill="currentColor" /> Start new game
          </button>
          <div className="grid grid-cols-3 gap-2">
            <button className="btn-secondary !min-h-[64px] flex-col !gap-0.5 !text-sm !px-1" onClick={onHowTo}>
              <BookOpen size={19} /> How to play
            </button>
            <button className="btn-secondary !min-h-[64px] flex-col !gap-0.5 !text-sm !px-1" onClick={onLeaderboard}>
              <Trophy size={19} /> Leaderboard
            </button>
            <button className="btn-secondary !min-h-[64px] flex-col !gap-0.5 !text-sm !px-1" onClick={onWords}>
              <PenLine size={19} /> My words
            </button>
          </div>
        </div>

        <p className="mt-7 text-sm text-stone-400">3 to 20 players · one phone passed around · 10 to 20 minutes</p>
      </div>
    </Stage>
  );
};
