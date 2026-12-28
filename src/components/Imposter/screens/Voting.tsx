import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Eye, Gavel, UserX, Vote as VoteIcon, VenetianMask, Users, ArrowRight } from 'lucide-react';
import { activePlayers, checkWinner, currentVoter, GameAction, playerById } from '../engine/engine';
import { POINTS } from '../engine/scoring';
import { GameState, TieRule } from '../engine/types';
import { TIE_RULES } from '../copy';
import { Ask, Avatar, RoleBadge, Stage, buzz } from '../ui';

interface Props {
  game: GameState;
  act: (a: GameAction) => void;
  sound: { playStart: () => void; playWin: () => void; playWrong: () => void; playCorrect: () => void };
  ask?: Ask;
}

const seatOf = (g: GameState, id: string) => g.players.findIndex((p) => p.id === id);
const minH = 'min-h-[min(640px,calc(100svh-8rem))]';

/* ─── Voting ───────────────────────────────────────────────────────────────── */

export const Voting: React.FC<Props> = ({ game, act }) => {
  const v = game.voting!;
  const [picked, setPicked] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null | undefined>(undefined);
  const voter = currentVoter(game);

  // a fresh ballot for every voter
  useEffect(() => setPicked(null), [v.index, v.step]);

  /* Group vote: the host taps whoever the room agreed on */
  if (v.method === 'group') {
    const candidates = v.candidates.map((id) => playerById(game, id)!);
    return (
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-40">
        <div className="glass-card p-5 sm:p-7">
          <div className="text-sm font-semibold uppercase tracking-wider text-crimson-600 dark:text-crimson-400">Vote {game.voteNumber + 1}</div>
          <h2 className="font-display text-3xl sm:text-4xl text-stone-900 dark:text-stone-50 mt-1">Who is the group voting out?</h2>
          <p className="text-stone-600 dark:text-stone-300 mt-1">Count hands or agree out loud, then tap that player.</p>
          <ul className="mt-5 grid sm:grid-cols-2 gap-2">
            {candidates.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => setConfirming(p.id)}
                  aria-pressed={confirming === p.id}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 min-h-[60px] border-2 text-left transition-colors
                    ${confirming === p.id ? 'border-crimson-600 bg-crimson-50 dark:bg-crimson-500/15 dark:border-crimson-400' : 'border-transparent bg-[var(--raised)] hover:border-[var(--border-color)]'}`}
                >
                  <Avatar name={p.name} index={seatOf(game, p.id)} />
                  <span className="font-semibold text-lg text-stone-900 dark:text-stone-50">{p.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <button className="btn-ghost w-full mt-3" onClick={() => setConfirming(null)}>
            Nobody this time
          </button>
        </div>

        {confirming !== undefined && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="fixed inset-x-3 bottom-3 z-30 max-w-2xl mx-auto glass-card p-5 flex flex-col gap-3 !shadow-[0_10px_40px_rgba(5,4,20,0.35)]" role="alertdialog" aria-label="Confirm the vote">
            <p className="text-lg text-stone-800 dark:text-stone-100">
              {confirming ? <>Vote <b>{playerById(game, confirming)?.name}</b> out?</> : <>Keep everyone in and carry on?</>}
            </p>
            <div className="flex gap-2.5">
              <button className="btn-secondary flex-1 !min-h-[52px]" onClick={() => setConfirming(undefined)}>Cancel</button>
              <button className="btn-primary flex-1 !min-h-[52px]" onClick={() => { act({ type: 'group-eliminate', targetId: confirming }); buzz(80); }}>
                {confirming ? <><Gavel size={17} /> Vote them out</> : 'Carry on'}
              </button>
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  /* Private vote: pass → ballot → handoff for each voter */
  const total = v.voters.length;
  const progress = (
    <div className="text-sm text-stone-400">
      {v.revote ? 'Revote · ' : ''}Vote {Math.min(v.index + 1, total)} of {total}
    </div>
  );

  if (v.step === 'pass' && voter) {
    return (
      <Stage className={`${minH} flex flex-col items-center justify-between gap-8 px-5 py-8 text-center`}>
        {progress}
        <div className="flex flex-col items-center gap-3">
          <Avatar name={voter.name} index={seatOf(game, voter.id)} size={72} />
          <p className="text-stone-300 text-lg">Pass the device to</p>
          <h2 className="font-display text-5xl sm:text-6xl text-white break-words max-w-full">{voter.name}</h2>
          <p className="text-stone-400 max-w-xs">Vote in private. Nobody sees your vote until everyone has voted.</p>
          {v.ballots.length > 0 && (
            <p className="text-sm text-mor-400 flex items-center gap-1.5"><Check size={15} /> {v.ballots.length} vote{v.ballots.length > 1 ? 's' : ''} saved so far</p>
          )}
        </div>
        <button className="btn-primary w-full max-w-sm !min-h-[64px] !text-xl" onClick={() => act({ type: 'voter-ready' })}>
          <VoteIcon size={21} /> I'm {voter.name}, let me vote
        </button>
      </Stage>
    );
  }

  if (v.step === 'ballot' && voter) {
    const options = v.candidates.filter((id) => id !== voter.id).map((id) => playerById(game, id)!);
    return (
      <Stage className={`${minH} flex flex-col gap-6 px-5 py-8`}>
        <div className="text-center">
          {progress}
          <h2 className="font-display text-3xl sm:text-4xl text-white mt-2">{voter.name}, who's the imposter?</h2>
        </div>
        <ul className="w-full max-w-md mx-auto flex flex-col gap-2" role="radiogroup" aria-label="Your vote">
          {options.map((p) => (
            <li key={p.id}>
              <button
                role="radio"
                aria-checked={picked === p.id}
                onClick={() => setPicked(p.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3 min-h-[60px] border-2 text-left transition-colors
                  ${picked === p.id ? 'border-crimson-400 bg-crimson-500/20' : 'border-white/10 bg-white/[0.05] hover:border-white/25'}`}
              >
                <Avatar name={p.name} index={seatOf(game, p.id)} />
                <span className="flex-1 font-semibold text-lg text-white">{p.name}</span>
                {picked === p.id && <Check size={20} className="text-crimson-300" />}
              </button>
            </li>
          ))}
        </ul>
        <button
          className="btn-primary w-full max-w-md mx-auto !min-h-[64px] !text-lg mt-auto"
          disabled={!picked}
          onClick={() => { if (picked) { act({ type: 'cast', targetId: picked }); buzz(40); } }}
        >
          {picked ? `Vote for ${playerById(game, picked)?.name}` : 'Pick someone'}
        </button>
      </Stage>
    );
  }

  // everyone has voted: the last ballot is already gone from the screen
  return (
    <Stage tone="black" className={`${minH} flex flex-col items-center justify-between gap-8 px-5 py-8 text-center`}>
      {progress}
      <div className="flex flex-col items-center gap-3">
        <Check size={46} className="text-mustard-400" />
        <h2 className="font-display text-4xl sm:text-5xl text-white">All votes are in</h2>
        <p className="text-stone-300 text-lg max-w-xs">Gather round for the count.</p>
      </div>
      <button className="btn-primary w-full max-w-sm !min-h-[64px] !text-lg" onClick={() => act({ type: 'next-voter' })}>
        Count the votes
      </button>
    </Stage>
  );
};

/* ─── Results of a private vote ────────────────────────────────────────────── */

export const Results: React.FC<Props> = ({ game, act, sound, ask }) => {
  const reduce = useReducedMotion();
  const r = game.results!;
  const v = game.voting!;
  const [counting, setCounting] = useState(!reduce);
  const [hostPick, setHostPick] = useState(false);

  useEffect(() => {
    if (!counting) return;
    sound.playStart();
    const id = window.setTimeout(() => setCounting(false), 1400);
    return () => window.clearTimeout(id);
  }, [counting, sound]);

  if (counting) {
    return (
      <Stage tone="danger" className={`${minH} flex flex-col items-center justify-center gap-4 px-5 text-center`}>
        <motion.div animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.06, 1] }} transition={{ duration: 0.7, repeat: Infinity }}>
          <VoteIcon size={56} className="text-mustard-400" />
        </motion.div>
        <h2 className="font-display text-4xl text-white">Counting the votes…</h2>
      </Stage>
    );
  }

  const rows = [...v.candidates].sort((a, b) => r.counts[b] - r.counts[a]);
  const name = (id: string) => playerById(game, id)?.name ?? '?';
  const rules: TieRule[] = [game.settings.tieRule, ...TIE_RULES.map((t) => t.id).filter((id) => id !== game.settings.tieRule)];

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-4">
      <div className="glass-card p-5 sm:p-7">
        <div className="text-sm font-semibold uppercase tracking-wider text-crimson-600 dark:text-crimson-400">{v.revote ? 'Revote results' : 'Vote results'}</div>
        <h2 className="font-display text-3xl sm:text-4xl text-stone-900 dark:text-stone-50 mt-1">
          {r.tie ? `A tie: ${r.top.map(name).join(' and ')}` : `Most votes: ${name(r.top[0])}`}
        </h2>
        <ul className="mt-5 flex flex-col gap-3">
          {rows.map((id, i) => {
            const n = r.counts[id];
            const isTop = r.top.includes(id);
            return (
              <li key={id}>
                <div className="flex items-center gap-3">
                  <Avatar name={name(id)} index={seatOf(game, id)} size={32} />
                  <span className={`flex-1 font-semibold ${isTop ? 'text-stone-900 dark:text-stone-50' : 'text-stone-600 dark:text-stone-300'}`}>
                    {name(id)} {isTop && <span className="text-xs font-bold uppercase text-crimson-600 dark:text-crimson-400 ml-1">{r.tie ? 'tied' : 'most votes'}</span>}
                  </span>
                  <span className="font-display text-2xl tabular-nums text-stone-900 dark:text-stone-50">{n}</span>
                </div>
                <div className="mt-1.5 ml-11 h-2.5 rounded-full bg-[var(--raised)] overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${isTop ? 'bg-crimson-600' : 'bg-neel-400'}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${r.max ? (n / r.max) * 100 : 0}%` }}
                    transition={{ delay: 0.1 + i * 0.08, duration: 0.6, ease: 'easeOut' }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        {game.settings.showVotes && (
          <details className="mt-5">
            <summary className="cursor-pointer font-semibold text-stone-700 dark:text-stone-200">Who voted for whom</summary>
            <ul className="mt-2 grid sm:grid-cols-2 gap-x-6 gap-y-1 text-stone-600 dark:text-stone-300">
              {v.ballots.map((b) => (
                <li key={b.voterId}>{name(b.voterId)} → <b className="text-stone-900 dark:text-stone-50">{name(b.targetId)}</b></li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {!r.tie ? (
        <button className="btn-primary w-full !min-h-[60px] !text-lg" onClick={() => act({ type: 'resolve' })}>
          <UserX size={19} /> {name(r.top[0])} is out
        </button>
      ) : hostPick ? (
        <div className="glass-card p-5">
          <p className="font-semibold text-stone-900 dark:text-stone-50">Host, who goes out?</p>
          <div className="mt-3 grid sm:grid-cols-2 gap-2">
            {r.top.map((id) => (
              <button key={id} className="btn-secondary !min-h-[56px] !justify-start" onClick={async () => {
                if (await ask?.({ title: `Vote ${name(id)} out?`, message: 'The host breaks the tie.', confirmLabel: 'Vote them out' })) act({ type: 'resolve', rule: 'host', targetId: id });
              }}>
                <Avatar name={name(id)} index={seatOf(game, id)} size={30} /> {name(id)}
              </button>
            ))}
          </div>
          <button className="btn-ghost w-full mt-2" onClick={() => setHostPick(false)}>Back</button>
        </div>
      ) : (
        <div className="glass-card p-5">
          <p className="font-semibold text-stone-900 dark:text-stone-50">Break the tie</p>
          <div className="mt-3 flex flex-col gap-2">
            {rules.map((id, i) => {
              const t = TIE_RULES.find((x) => x.id === id)!;
              return (
                <button
                  key={id}
                  className={`${i === 0 ? 'btn-primary' : 'btn-secondary'} !min-h-[60px] !flex-col !items-start !gap-0 !py-2 text-left`}
                  onClick={() => (id === 'host' ? setHostPick(true) : act({ type: 'resolve', rule: id }))}
                >
                  <span>{t.name}{i === 0 && <span className="font-normal opacity-80"> · your rule</span>}</span>
                  <span className="text-sm font-normal opacity-80">{t.detail}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Someone is out ───────────────────────────────────────────────────────── */

export const Elimination: React.FC<Props> = ({ game, act, sound }) => {
  const reduce = useReducedMotion();
  const p = playerById(game, game.lastEliminatedId)!;
  const show = game.settings.revealOnElimination;
  const imp = p.role === 'imposter';
  const [revealed, setRevealed] = useState(false);
  const left = activePlayers(game);

  useEffect(() => {
    if (!revealed || !show) return;
    if (imp) sound.playCorrect();
    else sound.playWrong();
  }, [revealed, show, imp, sound]);

  return (
    <Stage tone={revealed && show && imp ? 'danger' : 'neutral'} className={`${minH} flex flex-col items-center justify-between gap-8 px-5 py-8 text-center`}>
      <div className="text-sm text-stone-400">Vote {game.voteNumber}</div>
      <motion.div initial={reduce ? false : { scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center gap-3">
        <Avatar name={p.name} index={seatOf(game, p.id)} size={80} muted={revealed} />
        <h2 className="font-display text-5xl sm:text-6xl text-white break-words max-w-full">{p.name}</h2>
        <p className="text-xl text-stone-300">is out of the game.</p>

        {show ? (
          revealed ? (
            <motion.div initial={reduce ? false : { rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ duration: 0.45 }} className="mt-3 flex flex-col items-center gap-2">
              {imp ? <VenetianMask size={44} className="text-crimson-300" /> : <Users size={40} className="text-mor-400" />}
              <div className={`font-display text-3xl ${imp ? 'text-crimson-200' : 'text-mor-400'}`}>
                {imp ? 'They were an imposter!' : 'They were crew.'}
              </div>
              <RoleBadge role={p.role} size="md" />
              {game.settings.scoring && (
                <div className={`mt-2 rounded-full px-4 py-1.5 font-semibold ${imp ? 'bg-mor-600/25 text-mor-400' : 'bg-crimson-600/30 text-crimson-100'}`}>
                  {imp ? `Round to the crew: +${POINTS.crewRound} each` : `Round to the imposters: +${POINTS.imposterRound} each`}
                </div>
              )}
              {game.settings.scoring && (
                <p className="text-sm text-stone-400 max-w-xs">Everyone's points are shown at the end, so they can't give the imposters away.</p>
              )}
            </motion.div>
          ) : (
            <button className="btn-secondary mt-3 !min-h-[56px] !px-6 !text-lg" onClick={() => setRevealed(true)}>
              <Eye size={19} /> Reveal their role
            </button>
          )
        ) : (
          <p className="mt-2 text-stone-400 max-w-xs">Their role stays secret until the game ends.</p>
        )}
      </motion.div>

      <div className="w-full max-w-sm flex flex-col gap-2">
        <p className="text-stone-400 text-sm">{left.length} players still in</p>
        <button className="btn-primary w-full !min-h-[60px] !text-lg" disabled={show && !revealed} onClick={() => act({ type: 'continue' })}>
          {checkWinner(game) ? 'See who won' : 'Continue'} <ArrowRight size={18} />
        </button>
      </div>
    </Stage>
  );
};

/* ─── The imposters' last guess ────────────────────────────────────────────── */

export const LastGuess: React.FC<Props> = ({ game, act }) => {
  const [shown, setShown] = useState(false);
  const imps = game.players.filter((p) => p.role === 'imposter').map((p) => p.name);
  return (
    <Stage tone="danger" className={`${minH} flex flex-col items-center justify-between gap-8 px-5 py-8 text-center`}>
      <div className="text-sm uppercase tracking-widest text-mustard-400 font-semibold">Last chance</div>
      <div className="flex flex-col items-center gap-3 max-w-md">
        <VenetianMask size={50} className="text-crimson-300" />
        <h2 className="font-display text-4xl sm:text-5xl text-white">Every imposter is caught</h2>
        <p className="text-lg text-stone-300">
          <b className="text-white">{imps.join(', ')}</b>, you get one guess at the crew's word. Say it out loud.
        </p>
        {shown && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-2 rounded-2xl bg-white/[0.07] border border-white/15 px-6 py-4">
            <div className="text-sm text-stone-400">The crew's word was</div>
            <div className="font-display text-4xl text-white">{game.pair.crewWord}</div>
          </motion.div>
        )}
      </div>
      <div className="w-full max-w-sm flex flex-col gap-2.5">
        {!shown ? (
          <button className="btn-primary w-full !min-h-[60px] !text-lg" onClick={() => setShown(true)}>
            <Eye size={19} /> They've guessed, show the word
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <button className="btn !min-h-[60px] bg-red-600 hover:bg-red-700 text-white" onClick={() => act({ type: 'guess', correct: true })}>
              They got it
            </button>
            <button className="btn !min-h-[60px] bg-mor-600 hover:bg-mor-700 text-white" onClick={() => act({ type: 'guess', correct: false })}>
              They missed
            </button>
          </div>
        )}
      </div>
    </Stage>
  );
};
