import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Check, X, SkipForward, Play, Undo2, Plus, Minus, Trash2, Users, RotateCcw, Trophy, Crown, Star, Pencil } from 'lucide-react';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { useSound } from '../../hooks/useSound';
import { generateId } from '../../utils/id';
import Confetti from '../Confetti';
import { WORDS, DIFFICULTIES, Difficulty } from '../../constants/words';
import { DEFAULT_PLAYER_COUNT, resizeNames } from '../../constants/players';
import PlayerCount from '../PlayerCount';
import EditableName from '../EditableName';

interface DictPlayer { id: string; name: string; score: number }
interface DictTeam { id: string; name: string; players: DictPlayer[]; nextPlayer: number }
interface Settings { correct: number; wrong: number; skip: number; seconds: number }

type Phase = 'setup' | 'ready' | 'running' | 'done' | 'over';
type Action = 'correct' | 'wrong' | 'skip';

interface PictionaryGameProps {
  soundEnabled: boolean;
}

const DEFAULT_SETTINGS: Settings = { correct: 2, wrong: -1, skip: -1, seconds: 120 };

const newTeam = (name: string): DictTeam => ({ id: generateId(), name, players: [], nextPlayer: 0 });

const MIN_PLAYERS = 1;
const MAX_PLAYERS = 30;
const totalPlayers = (ts: DictTeam[]) => ts.reduce((n, t) => n + t.players.length, 0);

/**
 * Sets the total number of players. New players take the next default names and join the
 * smallest team; removing takes the last player from the biggest team. Everyone else stays put.
 */
function withPlayerCount(teams: DictTeam[], n: number): DictTeam[] {
  if (!teams.length) return teams;
  const ts = teams.map((t) => ({ ...t, players: t.players.slice() }));
  const current = ts.flatMap((t) => t.players.map((p) => p.name));
  for (const name of resizeNames(current, n).slice(current.length)) {
    const smallest = ts.reduce((a, b) => (b.players.length < a.players.length ? b : a));
    smallest.players.push({ id: generateId(), name, score: 0 });
  }
  while (totalPlayers(ts) > n) {
    const biggest = ts.reduce((a, b) => (b.players.length >= a.players.length ? b : a));
    biggest.players.pop();
  }
  return ts.map((t) => ({ ...t, nextPlayer: Math.min(t.nextPlayer, t.players.length) }));
}

const defaultTeams = () => withPlayerCount([newTeam('Team A'), newTeam('Team B')], DEFAULT_PLAYER_COUNT);

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const scoreColor = (n: number) =>
  n > 0 ? 'text-emerald-600 dark:text-emerald-400' : n < 0 ? 'text-red-600 dark:text-red-400' : 'text-stone-500 dark:text-stone-400';
const buzz = (ms: number | number[]) => {
  try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
};
const hasTurnLeft = (t: DictTeam) => t.nextPlayer < t.players.length;
const PLAYER_COLORS = ['#7c3aed', '#2563eb', '#db2777', '#0d9488', '#ea580c', '#0891b2', '#65a30d', '#c026d3'];
const teamTotal = (t: DictTeam) => t.players.reduce((sum, p) => sum + p.score, 0);

const Stepper: React.FC<{
  label: string; value: number; step: number; min: number; max: number;
  format?: (n: number) => string; onChange: (n: number) => void;
}> = ({ label, value, step, min, max, format, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-2">
    <span className="font-medium text-stone-700 dark:text-stone-200">{label}</span>
    <div className="flex items-center gap-1">
      <button
        className="icon-btn !w-10 !h-10 bg-[var(--raised)] disabled:opacity-40"
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        aria-label={`Decrease ${label}`}
      >
        <Minus size={15} />
      </button>
      <span className="w-14 text-center font-display text-xl pt-1 tabular-nums text-stone-900 dark:text-stone-100">
        {format ? format(value) : signed(value)}
      </span>
      <button
        className="icon-btn !w-10 !h-10 bg-[var(--raised)] disabled:opacity-40"
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
      >
        <Plus size={15} />
      </button>
    </div>
  </div>
);

/** Countdown ring: the arc empties as the turn runs down. */
const TimerRing: React.FC<{ seconds: number; total: number; low: boolean }> = ({ seconds, total, low }) => {
  const r = 52;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? seconds / total : 0;
  return (
    <div className="relative w-40 h-40 sm:w-44 sm:h-44">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--raised)" strokeWidth="9" />
        <circle
          cx="60" cy="60" r={r} fill="none" strokeWidth="9" strokeLinecap="round"
          stroke={low ? '#dc2626' : '#f2a516'}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 0.25s linear, stroke 0.2s' }}
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center pt-2 font-display text-5xl tabular-nums ${low ? 'text-red-600 dark:text-red-400' : 'text-stone-900 dark:text-stone-50'}`}
        role="timer"
        aria-live="off"
      >
        {fmt(seconds)}
      </span>
    </div>
  );
};

const PictionaryGame: React.FC<PictionaryGameProps> = ({ soundEnabled }) => {
  const { playTick, playWin, playStart, playCorrect, playWrong, playSkip, playTimeUp } = useSound(soundEnabled);

  const [teams, setTeams] = useLocalStorage<DictTeam[]>('stw-pictionary-teams', defaultTeams());
  const [teamIdx, setTeamIdx] = useLocalStorage<number>('stw-pictionary-turn', 0);
  const [settings, setSettings] = useLocalStorage<Settings>('stw-pictionary-settings', DEFAULT_SETTINGS);
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>('stw-pictionary-diff', 'easy');

  const [phase, setPhase] = useState<Phase>('setup');
  const [word, setWord] = useState('');
  const [timeLeft, setTimeLeft] = useState(settings.seconds);
  const [log, setLog] = useState<{ action: Action; delta: number }[]>([]);
  const [playerDrafts, setPlayerDrafts] = useState<Record<string, string>>({});

  // Teams saved before default names existed may have nobody in them: fill them in once.
  useEffect(() => {
    if (teams.length && totalPlayers(teams) === 0) setTeams((ts) => withPlayerCount(ts, DEFAULT_PLAYER_COUNT));
  }, []);

  const endAtRef = useRef(0);
  const usedRef = useRef<Set<string>>(new Set());

  const safeIdx = teams.length ? teamIdx % teams.length : 0;
  const activeTeam = teams[safeIdx];
  const drawer = activeTeam && hasTurnLeft(activeTeam) ? activeTeam.players[activeTeam.nextPlayer] : null;
  const isLastTurn = teams.filter(hasTurnLeft).length <= 1 && !!activeTeam && activeTeam.nextPlayer + 1 >= activeTeam.players.length;

  const canStart = teams.length > 0 && teams.every((t) => t.players.length > 0);
  // stable colour per player, by join order across all teams
  const colorOf = (id: string) => {
    const i = teams.flatMap((t) => t.players).findIndex((p) => p.id === id);
    return PLAYER_COLORS[Math.max(i, 0) % PLAYER_COLORS.length];
  };
  const turnScore = log.reduce((s, l) => s + l.delta, 0);

  // ── Teams / players ────────────────────────────────────────────────────
  const addTeam = () =>
    setTeams((ts) => [...ts, newTeam(`Team ${String.fromCharCode(65 + (ts.length % 26))}${ts.length >= 26 ? ts.length : ''}`)]);
  const removeTeam = (id: string) => setTeams((ts) => ts.filter((t) => t.id !== id));
  const renameTeam = (id: string, name: string) =>
    setTeams((ts) => ts.map((t) => (t.id === id ? { ...t, name } : t)));
  const addPlayer = (teamId: string) => {
    const name = (playerDrafts[teamId] || '').trim();
    if (!name) return;
    setTeams((ts) =>
      ts.map((t) => (t.id === teamId ? { ...t, players: [...t.players, { id: generateId(), name, score: 0 }] } : t))
    );
    setPlayerDrafts((d) => ({ ...d, [teamId]: '' }));
  };
  const renamePlayer = (playerId: string, name: string) =>
    setTeams((ts) => ts.map((t) => ({ ...t, players: t.players.map((p) => (p.id === playerId ? { ...p, name } : p)) })));
  const removePlayer = (teamId: string, playerId: string) =>
    setTeams((ts) => ts.map((t) => (t.id === teamId ? { ...t, players: t.players.filter((p) => p.id !== playerId) } : t)));

  const addPlayerRow = (t: DictTeam) => (
    <div className="flex gap-2 mt-3">
      <input
        className="field"
        placeholder="Add a name (optional)"
        value={playerDrafts[t.id] || ''}
        onChange={(e) => setPlayerDrafts((d) => ({ ...d, [t.id]: e.target.value }))}
        onKeyDown={(e) => e.key === 'Enter' && addPlayer(t.id)}
        maxLength={24}
        aria-label={`New player for ${t.name}`}
      />
      <button
        className="btn-secondary flex-shrink-0 !w-11 !px-0"
        onClick={() => addPlayer(t.id)}
        disabled={!(playerDrafts[t.id] || '').trim()}
        aria-label={`Add player to ${t.name}`}
      >
        <Plus size={18} />
      </button>
    </div>
  );

  // ── Words ──────────────────────────────────────────────────────────────
  const nextWord = useCallback(() => {
    const pool = WORDS[difficulty];
    let fresh = pool.filter((w) => !usedRef.current.has(w));
    if (!fresh.length) {
      usedRef.current.clear();
      fresh = pool;
    }
    const w = fresh[Math.floor(Math.random() * fresh.length)];
    usedRef.current.add(w);
    setWord(w);
  }, [difficulty]);

  // ── Turn flow ──────────────────────────────────────────────────────────
  const startTurn = () => {
    setLog([]);
    nextWord();
    playStart();
    buzz(30);
    endAtRef.current = Date.now() + settings.seconds * 1000;
    setTimeLeft(settings.seconds);
    setPhase('running');
  };

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setTimeLeft((prev) => {
        if (left !== prev && left > 0 && left <= 5) playTick();
        return left;
      });
      if (left <= 0) {
        window.clearInterval(id);
        playTimeUp();
        buzz([200, 80, 200]);
        setPhase('done');
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, playTick, playTimeUp]);

  const applyScore = (playerId: string, delta: number) =>
    setTeams((ts) =>
      ts.map((t) => ({ ...t, players: t.players.map((p) => (p.id === playerId ? { ...p, score: p.score + delta } : p)) }))
    );

  const act = (action: Action) => {
    if (phase !== 'running' || !drawer) return;
    const delta = settings[action];
    applyScore(drawer.id, delta);
    setLog((l) => [...l, { action, delta }]);
    if (action === 'correct') { playCorrect(); buzz([20, 40, 20]); }
    else if (action === 'wrong') { playWrong(); buzz(120); }
    else { playSkip(); buzz(15); }
    nextWord();
  };

  const undo = () => {
    if (phase !== 'running' || !drawer || !log.length) return;
    applyScore(drawer.id, -log[log.length - 1].delta);
    setLog((l) => l.slice(0, -1));
  };

  const endTurn = () => {
    const updated = teams.map((t, i) => (i === safeIdx ? { ...t, nextPlayer: t.nextPlayer + 1 } : t));
    setTeams(updated);
    setLog([]);
    // pass the turn to the next team that still has a player who hasn't drawn
    for (let step = 1; step <= updated.length; step++) {
      const idx = (safeIdx + step) % updated.length;
      if (hasTurnLeft(updated[idx])) {
        setTeamIdx(idx);
        setPhase('ready');
        return;
      }
    }
    playWin();
    buzz([60, 40, 60, 40, 200]);
    setPhase('over');
  };

  const restart = (next: Phase) => {
    setTeams((ts) => ts.map((t) => ({ ...t, nextPlayer: 0, players: t.players.map((p) => ({ ...p, score: 0 })) })));
    setTeamIdx(0);
    setLog([]);
    setPhase(next);
  };

  const resetScores = () => {
    if (window.confirm('Reset all scores and turn order?')) restart('ready');
  };

  // Starting from setup: if everyone has already drawn, begin a fresh game;
  // otherwise continue with the next team that still has a player to go.
  const startGame = () => {
    const idx = teams.findIndex((_, i) => hasTurnLeft(teams[(safeIdx + i) % teams.length]));
    if (idx === -1) return restart('ready');
    setTeamIdx((safeIdx + idx) % teams.length);
    setPhase('ready');
  };

  const maxTotal = Math.max(...teams.map(teamTotal));
  const leaderIds = teams.filter((t) => teamTotal(t) === maxTotal && maxTotal !== 0).map((t) => t.id);

  const scoreBtnCls = 'btn !min-h-[76px] flex-col !gap-0.5 text-white text-lg';
  const edge = (c: string) => ({ boxShadow: `inset 0 1px 0 rgba(255,255,255,0.25), 0 3px 0 ${c}` });

  // ── Setup screen ───────────────────────────────────────────────────────
  if (phase === 'setup') {
    return (
      <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <section aria-labelledby="teams-h">
          <div className="flex items-baseline justify-between gap-3 mb-3 px-1">
            <h2 id="teams-h" className="panel-title !text-2xl">Teams</h2>
            <span className="hint">Every player gets one turn to draw</span>
          </div>
          <div className="glass-card p-4 mb-4">
            <PlayerCount
              value={totalPlayers(teams)}
              min={MIN_PLAYERS}
              max={MAX_PLAYERS}
              onChange={(n) => setTeams((ts) => withPlayerCount(ts, n))}
              hint="Split evenly across teams. Double-click a name to rename."
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {teams.map((t) => (
              <div key={t.id} className="glass-card p-4">
                <div className="flex gap-2 items-center">
                  <input
                    className="field !bg-transparent !px-1 font-display !text-xl pt-1 focus:!bg-[var(--raised)] focus:!px-3"
                    value={t.name}
                    onChange={(e) => renameTeam(t.id, e.target.value)}
                    maxLength={24}
                    aria-label="Team name"
                  />
                  {teams.length > 1 && (
                    <button className="icon-btn flex-shrink-0 hover:!text-red-600" onClick={() => removeTeam(t.id)} aria-label={`Remove ${t.name}`} title="Remove team">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2 min-h-[34px]">
                  {t.players.map((p) => (
                    <span key={p.id} className="flex items-center gap-0.5 pl-3 pr-1 h-[34px] rounded-full font-semibold text-white" style={{ background: colorOf(p.id) }}>
                      <EditableName value={p.name} onRename={(name) => renamePlayer(p.id, name)} inputClassName="!w-32 !text-stone-900 dark:!text-stone-50" />
                      <button className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-black/20" onClick={() => removePlayer(t.id, p.id)} aria-label={`Remove ${p.name}`}>
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                  {!t.players.length && <span className="hint self-center">No players yet</span>}
                </div>
                {addPlayerRow(t)}
              </div>
            ))}
            <button
              className="rounded-[1.25rem] border-2 border-dashed border-[var(--border-color)] min-h-[120px] flex items-center justify-center gap-2 font-semibold text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:border-stone-400 transition-colors"
              onClick={addTeam}
            >
              <Users size={18} /> Add a team
            </button>
          </div>
        </section>

        <aside className="glass-card p-5 lg:sticky lg:top-20">
          <h2 className="panel-title !text-2xl mb-2">Rules</h2>
          <div className="divide-y divide-[var(--border-color)]">
            <Stepper label="Correct guess" value={settings.correct} step={1} min={0} max={20} onChange={(n) => setSettings((s) => ({ ...s, correct: n }))} />
            <Stepper label="Wrong guess" value={settings.wrong} step={1} min={-20} max={0} onChange={(n) => setSettings((s) => ({ ...s, wrong: n }))} />
            <Stepper label="Skip a word" value={settings.skip} step={1} min={-20} max={0} onChange={(n) => setSettings((s) => ({ ...s, skip: n }))} />
            <Stepper label="Time per turn" value={settings.seconds} step={30} min={30} max={600} format={fmt} onChange={(n) => setSettings((s) => ({ ...s, seconds: n }))} />
          </div>
          <div className="mt-3">
            <span className="block font-medium text-stone-700 dark:text-stone-200 mb-2">Words</span>
            <div className="seg w-full" role="radiogroup" aria-label="Word difficulty">
              {DIFFICULTIES.map((d) => (
                <button key={d.id} role="radio" aria-checked={difficulty === d.id} onClick={() => setDifficulty(d.id)} className="seg-item">
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary w-full mt-6 !min-h-[54px] !text-lg" disabled={!canStart} onClick={startGame}>
            <Play size={18} fill="currentColor" /> Start game
          </button>
          {!canStart && <p className="hint text-center mt-2">Every team needs at least one player.</p>}
        </aside>
      </div>
    );
  }

  // ── Final results ──────────────────────────────────────────────────────
  if (phase === 'over') {
    const ranked = [...teams].sort((a, b) => teamTotal(b) - teamTotal(a));
    const top = teamTotal(ranked[0]);
    const winners = ranked.filter((t) => teamTotal(t) === top);
    const bestScore = Math.max(...teams.flatMap((t) => t.players.map((p) => p.score)));
    return (
      <div className="flex flex-col gap-5 max-w-2xl mx-auto">
        <Confetti />
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="glass-card overflow-hidden text-center"
        >
          <div className="dhurrie h-4" />
          <div className="p-7 flex flex-col items-center gap-1">
            <span className="w-16 h-16 rounded-full bg-mustard-500 flex items-center justify-center mb-2" style={{ boxShadow: '0 3px 0 #a8680a' }}>
              <Crown size={30} className="text-stone-900" />
            </span>
            <div className="text-stone-500 dark:text-stone-400">{winners.length > 1 ? "It's a tie between" : 'And the winner is'}</div>
            <div className="font-display text-4xl sm:text-5xl text-stone-900 dark:text-stone-50">
              {winners.map((t) => t.name).join(' & ')}
            </div>
            <div className="text-lg text-stone-600 dark:text-stone-300">with <b className={`font-display text-2xl ${scoreColor(top)}`}>{top}</b> points</div>
          </div>
        </motion.div>

        <div className="glass-card p-5 flex flex-col gap-5">
          {ranked.map((t, i) => {
            const total = teamTotal(t);
            const isWinner = total === top;
            const pct = top > 0 ? Math.max(0, (total / top) * 100) : 0;
            return (
              <motion.div key={t.id} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.1 }}>
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl pt-1 text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    {isWinner ? <Trophy size={18} className="text-mustard-600" /> : <span className="w-[18px] text-center text-stone-400 font-sans text-base">{i + 1}</span>}
                    {t.name}
                  </span>
                  <span className={`font-display text-2xl tabular-nums ${scoreColor(total)}`}>{total}</span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-[var(--raised)] overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${total < 0 ? 'bg-red-500' : isWinner ? 'bg-mustard-500' : 'bg-neel-400'}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ delay: 0.3 + i * 0.1, duration: 0.8, ease: 'easeOut' }}
                  />
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  {[...t.players].sort((a, b) => b.score - a.score).map((p) => (
                    <li key={p.id} className="flex items-center gap-1.5">
                      <span className="font-semibold" style={{ color: colorOf(p.id) }}>{p.name}</span>
                      <span className={`tabular-nums font-bold ${scoreColor(p.score)}`}>{p.score}</span>
                      {p.score === bestScore && bestScore > 0 && <Star size={14} className="text-mustard-500" fill="currentColor" aria-label="Top scorer" />}
                    </li>
                  ))}
                </ul>
              </motion.div>
            );
          })}
        </div>

        <div className="flex gap-2.5">
          <button className="btn-primary flex-1 !min-h-[52px]" onClick={() => restart('ready')}>
            <RotateCcw size={17} /> Play again
          </button>
          <button className="btn-secondary flex-1 !min-h-[52px]" onClick={() => restart('setup')}>
            <Users size={17} /> Change teams
          </button>
        </div>
      </div>
    );
  }

  // ── Play screen ────────────────────────────────────────────────────────
  const running = phase === 'running';
  const lowTime = running && timeLeft <= 10;
  const drawerColor = drawer ? colorOf(drawer.id) : undefined;

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
      <div className="glass-card p-5 sm:p-8 flex flex-col items-center gap-5 text-center min-w-0">
        <div>
          <div className="text-stone-500 dark:text-stone-400">{activeTeam?.name} is up. Drawing:</div>
          <div className="font-display text-4xl sm:text-5xl leading-tight break-words" style={{ color: drawerColor }}>{drawer?.name ?? '—'}</div>
        </div>

        <TimerRing
          seconds={running ? timeLeft : phase === 'done' ? 0 : settings.seconds}
          total={settings.seconds}
          low={lowTime}
        />

        {phase === 'ready' && (
          <div className="w-full max-w-md flex flex-col gap-3">
            <p className="text-stone-600 dark:text-stone-300">
              Hand the phone to <b style={{ color: drawerColor }}>{drawer?.name}</b>. Only they should see the word.
            </p>
            <button className="btn-primary w-full !min-h-[58px] !text-lg" onClick={startTurn} disabled={!drawer}>
              <Play size={19} fill="currentColor" /> Start the {fmt(settings.seconds)} timer
            </button>
          </div>
        )}

        {running && (
          <div className="w-full max-w-xl flex flex-col gap-4">
            <div className="w-full rounded-2xl bg-[var(--raised)] px-4 py-6 sm:py-8">
              <div className="hint">Draw this</div>
              <motion.div
                key={word}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-display text-4xl sm:text-5xl text-stone-900 dark:text-stone-50 break-words pt-1"
              >
                {word}
              </motion.div>
            </div>
            <div className="grid grid-cols-3 gap-2.5 w-full">
              <button className={`${scoreBtnCls} bg-emerald-600 hover:bg-emerald-700`} style={edge('#065f46')} onClick={() => act('correct')}>
                <Check size={24} /> Got it <span className="text-sm font-medium opacity-85">{signed(settings.correct)}</span>
              </button>
              <button className={`${scoreBtnCls} bg-red-600 hover:bg-red-700`} style={edge('#991b1b')} onClick={() => act('wrong')}>
                <X size={24} /> Wrong <span className="text-sm font-medium opacity-85">{signed(settings.wrong)}</span>
              </button>
              <button className="btn-secondary !min-h-[76px] flex-col !gap-0.5 text-lg" onClick={() => act('skip')}>
                <SkipForward size={24} /> Skip <span className="text-sm font-medium opacity-70">{signed(settings.skip)}</span>
              </button>
            </div>
            <div className="flex items-center justify-between w-full text-stone-600 dark:text-stone-300">
              <span>This turn <motion.b key={log.length} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className={`inline-block font-display text-2xl ml-1 ${scoreColor(turnScore)}`}>{signed(turnScore)}</motion.b></span>
              <button className="btn-ghost !min-h-[40px]" onClick={undo} disabled={!log.length}>
                <Undo2 size={15} /> Undo last
              </button>
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className="w-full max-w-md flex flex-col gap-4">
            <div className="text-lg text-stone-700 dark:text-stone-200">
              Time's up. <b style={{ color: drawerColor }}>{drawer?.name}</b> scored <b className={`font-display text-2xl ${scoreColor(turnScore)}`}>{signed(turnScore)}</b> this turn
              <div className="text-base text-stone-500 dark:text-stone-400">{drawer?.name}'s total: <b className={scoreColor(drawer?.score ?? 0)}>{drawer?.score}</b></div>
            </div>
            <button className="btn-primary w-full !min-h-[58px] !text-lg" onClick={endTurn}>
              {isLastTurn ? <>See the results <Trophy size={18} /></> : <>Next turn <SkipForward size={18} /></>}
            </button>
          </div>
        )}
      </div>

      {/* ── Scoreboard ─────────────────────────────────────────────────── */}
      <aside className="flex flex-col gap-3 lg:sticky lg:top-20">
        <div className="glass-card p-5">
          <h2 className="panel-title !text-2xl mb-3">Scores</h2>
          <div className="flex flex-col gap-4">
            {teams.map((t) => {
              const isActive = t.id === activeTeam?.id;
              return (
                <div key={t.id} className={`pl-3 border-l-[3px] ${isActive ? 'border-crimson-600 dark:border-crimson-400' : 'border-transparent'}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      {leaderIds.includes(t.id) && <Trophy size={15} className="text-mustard-600" aria-label="Leading" />} {t.name}
                    </span>
                    <span className={`font-display text-2xl tabular-nums ${scoreColor(teamTotal(t))}`}>{teamTotal(t)}</span>
                  </div>
                  <ul className="mt-1">
                    {t.players.map((p, i) => {
                      const isDrawing = p.id === drawer?.id && isActive;
                      const hasDrawn = i < t.nextPlayer;
                      return (
                        <li key={p.id} className="flex justify-between py-0.5">
                          <span className={`flex items-center gap-1.5 ${isDrawing ? 'font-bold' : 'font-medium'} ${hasDrawn ? 'opacity-60' : ''}`} style={{ color: colorOf(p.id) }}>
                            <EditableName value={p.name} onRename={(name) => renamePlayer(p.id, name)} />
                            {isDrawing && <Pencil size={13} aria-label="Drawing now" />}
                          </span>
                          <span className={`tabular-nums font-semibold ${scoreColor(p.score)}`}>{p.score}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {!running && addPlayerRow(t)}
                </div>
              );
            })}
          </div>
        </div>

        {!running && (
          <div className="flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setPhase('setup')}>
              <Users size={16} /> Teams &amp; rules
            </button>
            <button className="btn-ghost flex-1" onClick={resetScores}>
              <RotateCcw size={16} /> Reset scores
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

export default PictionaryGame;
