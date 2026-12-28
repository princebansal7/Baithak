import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Crown, Pencil, Play, Plus, Save, Trash2, VenetianMask, X,
} from 'lucide-react';
import {
  imposterCount, maxImposters, MAX_NAME, MAX_PLAYERS, MIN_PLAYERS, parseNames, participants, recommendedImposters,
  SetupIssue, validateName,
} from '../engine/setup';
import { CategoryInfo, RANDOM_MIX } from '../engine/words';
import { categoryIcon } from '../categoryIcons';
import { CustomPairDraft, RosterPlayer, Settings } from '../engine/types';
import { resizeNames } from '../../../constants/players';
import PlayerCount from '../../PlayerCount';
import EditableName from '../../EditableName';
import { MODES, TIE_RULES, modeName } from '../copy';
import { Avatar, Seg, Stepper, Toggle } from '../ui';

export interface RosterState {
  players: RosterPlayer[];
  hostId: string | null;
  hostPlays: boolean;
}

type Step = 'players' | 'words' | 'rules' | 'review';
const STEPS: { id: Step; label: string }[] = [
  { id: 'players', label: 'Players' },
  { id: 'words', label: 'Words' },
  { id: 'rules', label: 'Rules' },
  { id: 'review', label: 'Start' },
];


interface SetupProps {
  roster: RosterState;
  setRoster: (fn: (r: RosterState) => RosterState) => void;
  settings: Settings;
  setSettings: (fn: (s: Settings) => Settings) => void;
  draft: CustomPairDraft;
  setDraft: (fn: (d: CustomPairDraft) => CustomPairDraft) => void;
  categories: CategoryInfo[];
  availablePairs: number;
  issues: SetupIssue[];
  makeId: () => string;
  onSaveDraft: () => string | null;
  onStart: () => void;
  onExit: () => void;
  onManageWords: () => void;
}

/**
 * How many imposters: recommended for the player count until the host picks a number.
 * Never more than maxImposters, so the imposters always start outnumbered.
 */
const ImposterPicker: React.FC<{ n: number; settings: Settings; setSettings: SetupProps['setSettings']; withIcon?: boolean }> = ({ n, settings, setSettings, withIcon }) => {
  const players = Math.max(n, MIN_PLAYERS);
  const rec = recommendedImposters(players);
  const max = maxImposters(players);
  const k = imposterCount(settings, players);
  return (
    <div>
      <Stepper
        label="Imposters"
        icon={withIcon ? <VenetianMask size={19} /> : undefined}
        hint={`${settings.autoImposters ? 'Recommended' : `Your pick (recommended: ${rec})`}. ${max === 1 ? `Only 1 with ${players} players.` : `1 to ${max} with ${players} players.`}`}
        value={k}
        min={1}
        max={max}
        onChange={(v) => setSettings((s) => ({ ...s, autoImposters: false, imposters: v }))}
      />
      {!settings.autoImposters && (
        <button className={`text-sm font-semibold text-crimson-600 dark:text-crimson-400 hover:underline ${withIcon ? 'ml-[52px]' : ''}`} onClick={() => setSettings((s) => ({ ...s, autoImposters: true }))}>
          Use the recommended number ({rec})
        </button>
      )}
    </div>
  );
};

export const Setup: React.FC<SetupProps> = (props) => {
  const { roster, settings, setSettings, issues, onStart, onExit } = props;
  const [step, setStep] = useState<Step>('players');
  const idx = STEPS.findIndex((s) => s.id === step);
  const n = participants(roster.players, roster.hostId, roster.hostPlays).length;

  // Fewer players can mean fewer imposters allowed: bring the host's pick down with them.
  useEffect(() => {
    if (!settings.autoImposters && n >= MIN_PLAYERS && settings.imposters > maxImposters(n)) {
      setSettings((s) => ({ ...s, imposters: maxImposters(n) }));
    }
  }, [n, settings.autoImposters, settings.imposters, setSettings]);
  const errors = issues.filter((i) => i.level === 'error');

  const canLeave: Record<Step, string | null> = {
    players: n < MIN_PLAYERS ? `Add at least ${MIN_PLAYERS} players${!roster.hostPlays ? ' besides the host' : ''}.` : null,
    words: settings.wordSource === 'deck'
      ? !settings.categoryIds.length ? 'Pick at least one category.' : props.availablePairs === 0 ? 'No word pairs in that selection.' : null
      : errors.find((e) => /custom/.test(e.message))?.message ?? null,
    rules: null,
    review: errors[0]?.message ?? null,
  };
  const blocker = canLeave[step];

  const go = (to: Step) => {
    setStep(to);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="max-w-3xl mx-auto pb-28">
      {/* step indicator */}
      <nav aria-label="Setup steps" className="flex items-center gap-1.5 sm:gap-2 mb-5">
        {STEPS.map((s, i) => {
          const done = i < idx;
          const here = i === idx;
          return (
            <React.Fragment key={s.id}>
              {i > 0 && <span className={`h-0.5 flex-1 rounded-full ${i <= idx ? 'bg-crimson-600 dark:bg-crimson-400' : 'bg-[var(--border-color)]'}`} />}
              <button
                onClick={() => (i <= idx || !STEPS.slice(0, i).some((x) => canLeave[x.id])) && go(s.id)}
                aria-current={here ? 'step' : undefined}
                className={`flex items-center gap-1.5 rounded-full pl-1 pr-3 h-9 text-sm font-semibold transition-colors
                  ${here ? 'bg-crimson-600 text-white' : done ? 'text-stone-800 dark:text-stone-100' : 'text-stone-500 dark:text-stone-400'}`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[0.8rem] ${here ? 'bg-white/20' : done ? 'bg-crimson-600 text-white' : 'bg-[var(--raised)]'}`}>
                  {done ? <Check size={14} /> : i + 1}
                </span>
                <span className={here ? '' : 'hidden sm:inline'}>{s.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
        {step === 'players' && <PlayersStep {...props} />}
        {step === 'words' && <WordsStep {...props} />}
        {step === 'rules' && <RulesStep {...props} />}
        {step === 'review' && <ReviewStep {...props} onEdit={go} />}
      </motion.div>

      {/* Back / Continue, pinned to the bottom for one-handed use */}
      <div className="fixed bottom-0 inset-x-0 z-20 app-header !border-b-0 border-t border-[var(--border-color)]">
        <div className="max-w-3xl mx-auto px-3 sm:px-6 py-3 flex items-center gap-2.5">
          <button className="btn-secondary !min-h-[52px]" onClick={() => (idx === 0 ? onExit() : go(STEPS[idx - 1].id))}>
            <ArrowLeft size={17} /> {idx === 0 ? 'Home' : 'Back'}
          </button>
          <div className="flex-1 min-w-0 text-sm text-right text-stone-500 dark:text-stone-400 truncate" aria-live="polite">
            {blocker ?? ''}
          </div>
          {step === 'review' ? (
            <button className="btn-primary !min-h-[52px] !px-6 !text-lg" disabled={!!errors.length} onClick={onStart}>
              <Play size={18} fill="currentColor" /> Start game
            </button>
          ) : (
            <button className="btn-primary !min-h-[52px] !px-6" disabled={!!blocker} onClick={() => go(STEPS[idx + 1].id)}>
              Continue <ArrowRight size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─── Step 1: players and host ─────────────────────────────────────────────── */

const PlayersStep: React.FC<SetupProps> = ({ roster, setRoster, settings, setSettings, makeId }) => {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { players, hostId, hostPlays } = roster;
  const n = participants(players, hostId, hostPlays).length;

  const add = () => {
    if (draft.includes(',') || draft.includes('\n')) {
      const { names, skipped } = parseNames(draft, players);
      if (!names.length) return setMessage({ text: skipped.length ? `Already on the list or too long: ${skipped.join(', ')}` : 'Type some names first.', error: true });
      setRoster((r) => {
        const added = names.map((name) => ({ id: makeId(), name }));
        return { ...r, players: [...r.players, ...added], hostId: r.hostId ?? added[0].id };
      });
      setMessage({ text: `Added ${names.length}.${skipped.length ? ` Skipped ${skipped.join(', ')}.` : ''}`, error: !!skipped.length });
      setDraft('');
      return;
    }
    if (players.length >= MAX_PLAYERS) return setMessage({ text: `${MAX_PLAYERS} players is the most.`, error: true });
    const err = validateName(draft, players);
    if (err) return setMessage({ text: err, error: true });
    const p = { id: makeId(), name: draft.trim().replace(/\s+/g, ' ') };
    setRoster((r) => ({ ...r, players: [...r.players, p], hostId: r.hostId ?? p.id }));
    setMessage(null);
    setDraft('');
  };

  const remove = (id: string) =>
    setRoster((r) => {
      const left = r.players.filter((p) => p.id !== id);
      return { ...r, players: left, hostId: r.hostId === id ? left[0]?.id ?? null : r.hostId };
    });

  const move = (i: number, d: -1 | 1) =>
    setRoster((r) => {
      const ps = r.players.slice();
      const j = i + d;
      if (j < 0 || j >= ps.length) return r;
      [ps[i], ps[j]] = [ps[j], ps[i]];
      return { ...r, players: ps };
    });

  const rename = (id: string, name: string) =>
    setRoster((r) => ({ ...r, players: r.players.map((p) => (p.id === id ? { ...p, name } : p)) }));

  // Keeps everyone already listed (and their renames); adds the next default names or drops from the end.
  const setCount = (count: number) => {
    setMessage(null);
    setRoster((r) => {
      const names = resizeNames(r.players.map((p) => p.name), count);
      const next = names.map((name, i) => r.players[i] ?? { id: makeId(), name });
      return { ...r, players: next, hostId: next.some((p) => p.id === r.hostId) ? r.hostId : next[0]?.id ?? null };
    });
  };

  const k = n >= MIN_PLAYERS ? imposterCount(settings, n) : 0;
  // the next three default names nobody is using yet
  const suggestions = resizeNames(players.map((p) => p.name), players.length + 3).slice(players.length).join(', ');

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-card p-4 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="panel-title !text-2xl">Who's playing?</h2>
          <span className="text-stone-500 dark:text-stone-400 font-semibold tabular-nums">{players.length} / {MAX_PLAYERS}</span>
        </div>
        <div className="mt-4">
          <PlayerCount
            value={players.length}
            min={MIN_PLAYERS}
            max={MAX_PLAYERS}
            onChange={setCount}
            hint="5 to 12 is best. Names fill in for you; double-click one to rename."
          />
          <div className="mt-2 border-t border-[var(--border-color)] pt-1">
            <ImposterPicker n={n} settings={settings} setSettings={setSettings} withIcon />
          </div>
        </div>
        <p className="hint mt-4">Or add your own names (optional). Paste several separated by commas.</p>
        <div className="flex gap-2 mt-2">
          <input
            className="field !min-h-[52px] !text-base"
            placeholder={`Name, or ${suggestions}`}
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setMessage(null); }}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            maxLength={600}
            aria-label="Player name"
            autoComplete="off"
            enterKeyHint="done"
          />
          <button className="btn-primary !min-h-[52px] !w-[52px] !px-0 flex-shrink-0" onClick={add} disabled={!draft.trim()} aria-label="Add player">
            <Plus size={22} />
          </button>
        </div>
        <p className={`text-sm mt-2 min-h-[1.25rem] ${message?.error ? 'text-red-600 dark:text-red-400' : 'text-mor-600 dark:text-mor-400'}`} role="status">
          {message?.text}
        </p>

        {players.length > 0 ? (
          <ul className="mt-1 flex flex-col divide-y divide-[var(--border-color)]">
            {players.map((p, i) => {
              const isHost = p.id === hostId;
              return (
                <li key={p.id} className="flex items-center gap-2 py-2" onDoubleClick={() => setEditingId(p.id)}>
                  <span className="w-5 text-right text-sm text-stone-400 tabular-nums flex-shrink-0">{i + 1}</span>
                  <Avatar name={p.name} index={i} />
                  <span className="flex-1 min-w-0 flex items-center gap-2">
                        <EditableName
                          value={p.name}
                          onRename={(name) => rename(p.id, name)}
                          validate={(name) => validateName(name, players, p.id)}
                          onError={(err) => setMessage(err ? { text: err, error: true } : null)}
                          maxLength={MAX_NAME}
                          editing={editingId === p.id}
                          onEditingChange={(on) => setEditingId(on ? p.id : null)}
                          className="font-semibold text-stone-900 dark:text-stone-50 truncate"
                          inputClassName="!min-h-[42px]"
                        />
                        {isHost && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-mustard-700 dark:text-mustard-400 flex-shrink-0">
                            <Crown size={13} /> Host{!hostPlays && ' · not playing'}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center flex-shrink-0">
                        {!isHost && (
                          <button className="icon-btn !w-10 !h-10" onClick={() => setRoster((r) => ({ ...r, hostId: p.id }))} aria-label={`Make ${p.name} the host`} title="Make host">
                            <Crown size={16} />
                          </button>
                        )}
                        <button className="icon-btn !w-10 !h-10 hidden sm:inline-flex" onClick={() => setEditingId(p.id)} aria-label={`Rename ${p.name}`} title="Rename">
                          <Pencil size={15} />
                        </button>
                        <button className="icon-btn !w-10 !h-10" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.name} up`} title="Move up">
                          <ArrowUp size={16} />
                        </button>
                        <button className="icon-btn !w-10 !h-10 hidden sm:inline-flex" onClick={() => move(i, 1)} disabled={i === players.length - 1} aria-label={`Move ${p.name} down`} title="Move down">
                          <ArrowDown size={16} />
                        </button>
                        <button className="icon-btn !w-10 !h-10 hover:!text-red-600" onClick={() => remove(p.id)} aria-label={`Remove ${p.name}`} title="Remove">
                          <Trash2 size={16} />
                        </button>
                      </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hint py-6 text-center">No players yet.</p>
        )}
        {players.length > 0 && <p className="hint mt-2">Double-tap a name to rename. The order is the seating order for clues.</p>}
      </div>

      <div className="glass-card p-4 sm:px-6 sm:py-2">
        <Toggle
          label="The host plays too"
          hint={hostPlays ? 'The host gets a word like everyone else.' : 'The host only runs the game and gets no word.'}
          checked={hostPlays}
          onChange={(v) => setRoster((r) => ({ ...r, hostPlays: v }))}
        />
      </div>

      {n >= MIN_PLAYERS && (
        <p className="text-center text-stone-600 dark:text-stone-300">
          <b>{n}</b> players → <b>{k}</b> imposter{k > 1 ? 's' : ''} and <b>{n - k}</b> crew.
        </p>
      )}
    </div>
  );
};

/* ─── Step 2: words ────────────────────────────────────────────────────────── */

const WordsStep: React.FC<SetupProps> = ({ settings, setSettings, categories, availablePairs, draft, setDraft, onSaveDraft, onManageWords }) => {
  const [saved, setSaved] = useState<string | null>(null);
  const mix = settings.categoryIds.includes(RANDOM_MIX);
  const toggleCat = (id: string) =>
    setSettings((s) => {
      if (id === RANDOM_MIX) return { ...s, categoryIds: [RANDOM_MIX] };
      const rest = s.categoryIds.filter((c) => c !== RANDOM_MIX);
      return { ...s, categoryIds: rest.includes(id) ? rest.filter((c) => c !== id) : [...rest, id] };
    });
  const total = categories.filter((c) => c.id !== 'my-words').reduce((a, c) => a + c.count, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-card p-4 sm:p-6">
        <h2 className="panel-title !text-2xl">Where do the words come from?</h2>
        <div className="mt-4">
          <Seg
            label="Word source"
            value={settings.wordSource}
            onChange={(v) => setSettings((s) => ({ ...s, wordSource: v }))}
            options={[{ id: 'deck', label: 'Word deck' }, { id: 'custom', label: 'Our own words' }]}
          />
        </div>
      </div>

      {settings.wordSource === 'deck' ? (
        <div className="glass-card p-4 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="panel-title !text-xl">Categories</h3>
            <span className="hint tabular-nums">{availablePairs} pairs</span>
          </div>
          <p className="hint mt-1">Pick one or several. Each game draws a random category from your picks.</p>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label="Categories">
            {[{ id: RANDOM_MIX, name: 'Random Mix', count: total }, ...categories].map((c) => {
              const on = c.id === RANDOM_MIX ? mix : !mix && settings.categoryIds.includes(c.id);
              const Icon = categoryIcon(c.id);
              return (
                <button
                  key={c.id}
                  aria-pressed={on}
                  onClick={() => toggleCat(c.id)}
                  className={`relative flex items-center gap-2 rounded-xl px-3 min-h-[52px] text-left border-2 transition-colors
                    ${on ? 'border-crimson-600 bg-crimson-50 dark:bg-crimson-500/15 dark:border-crimson-400' : 'border-transparent bg-[var(--raised)] hover:border-[var(--border-color)]'}
                    ${c.id === RANDOM_MIX ? 'col-span-2 sm:col-span-3' : ''}`}
                >
                  <Icon size={20} strokeWidth={1.75} aria-hidden className={`flex-shrink-0 ${on ? 'text-crimson-600 dark:text-crimson-400' : 'text-stone-500 dark:text-stone-400'}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold leading-tight text-stone-900 dark:text-stone-50 truncate">
                      {c.name}{c.id === RANDOM_MIX && <span className="font-normal text-stone-500 dark:text-stone-400"> · any category</span>}
                    </span>
                    <span className="block text-xs text-stone-500 dark:text-stone-400">{c.count} pairs</span>
                  </span>
                  {on && <Check size={16} className="text-crimson-600 dark:text-crimson-400 flex-shrink-0" />}
                </button>
              );
            })}
          </div>
          <button className="btn-ghost mt-3 !min-h-[40px] !px-2" onClick={onManageWords}>
            Add or import your own pairs
          </button>

          <div className="mt-4 pt-4 border-t border-[var(--border-color)]">
            <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-2">Difficulty</span>
            <Seg
              label="Difficulty"
              value={settings.difficulty}
              onChange={(v) => setSettings((s) => ({ ...s, difficulty: v }))}
              options={[{ id: 'any', label: 'Any' }, { id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }]}
            />
            <Toggle
              label="Avoid repeats"
              hint="Skip pairs you've played recently. When a category runs out, it starts over."
              checked={settings.avoidRepeats}
              onChange={(v) => setSettings((s) => ({ ...s, avoidRepeats: v }))}
            />
          </div>
        </div>
      ) : (
        <div className="glass-card p-4 sm:p-6 flex flex-col gap-3">
          <div className="flex gap-3 rounded-xl bg-mustard-50 dark:bg-mustard-500/10 p-3 text-mustard-900 dark:text-mustard-200">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <p className="text-sm leading-snug">
              Whoever types these will know both words. Have someone who isn't playing type them, or turn off "The host plays too",
              and keep the screen away from the others.
            </p>
          </div>
          <label className="block">
            <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-1">Category (optional)</span>
            <input className="field" value={draft.category} maxLength={30} placeholder="e.g. Office" onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))} />
          </label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-1">Word A</span>
              <input className="field" type="password" autoComplete="off" value={draft.wordA} maxLength={40} placeholder="e.g. Stapler" onChange={(e) => { setDraft((d) => ({ ...d, wordA: e.target.value })); setSaved(null); }} />
            </label>
            <label className="block">
              <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-1">
                Word B {settings.mode === 'blank' && <span className="font-normal text-stone-500">(not needed in No Word mode)</span>}
              </span>
              <input className="field" type="password" autoComplete="off" value={draft.wordB} maxLength={40} placeholder="e.g. Paper Clip" onChange={(e) => { setDraft((d) => ({ ...d, wordB: e.target.value })); setSaved(null); }} />
            </label>
          </div>
          <p className="hint -mt-1">The words are masked as you type, so nobody reads them over your shoulder.</p>
          <div>
            <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-2">The crew gets</span>
            <Seg
              label="Which word the crew gets"
              value={draft.crewWord}
              onChange={(v) => setDraft((d) => ({ ...d, crewWord: v }))}
              options={[{ id: 'random', label: 'Random' }, { id: 'a', label: 'Word A' }, { id: 'b', label: 'Word B' }]}
            />
          </div>
          <div className="flex items-center gap-3">
            <button className="btn-secondary" onClick={() => setSaved(onSaveDraft() ?? 'Saved to My words.')} disabled={!draft.wordA.trim() || !draft.wordB.trim()}>
              <Save size={16} /> Save to My words
            </button>
            <span className="text-sm text-stone-500 dark:text-stone-400" role="status">{saved}</span>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Step 3: rules ────────────────────────────────────────────────────────── */

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="glass-card p-4 sm:p-6">
    <h3 className="panel-title !text-xl mb-1">{title}</h3>
    <div className="divide-y divide-[var(--border-color)]">{children}</div>
  </div>
);

const RulesStep: React.FC<SetupProps> = ({ roster, settings, setSettings }) => {
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setSettings((s) => ({ ...s, [k]: v }));
  const n = participants(roster.players, roster.hostId, roster.hostPlays).length;
  // with one imposter there's nobody to see
  const solo = imposterCount(settings, Math.max(n, MIN_PLAYERS)) === 1;
  const knows = settings.mode === 'informed' || settings.mode === 'roles';
  const isPrivate = settings.votingMethod === 'private';

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-card p-4 sm:p-6">
        <h2 className="panel-title !text-2xl">Game mode</h2>
        <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Game mode">
          {MODES.map((m) => {
            const on = settings.mode === m.id;
            return (
              <button
                key={m.id}
                role="radio"
                aria-checked={on}
                onClick={() => setSettings((s) => ({ ...s, mode: m.id }))}
                className={`flex items-start gap-3 rounded-xl p-3.5 text-left border-2 transition-colors
                  ${on ? 'border-crimson-600 bg-crimson-50 dark:bg-crimson-500/15 dark:border-crimson-400' : 'border-transparent bg-[var(--raised)] hover:border-[var(--border-color)]'}`}
              >
                <span className={`mt-1 w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${on ? 'border-crimson-600 dark:border-crimson-400' : 'border-stone-400'}`}>
                  {on && <span className="w-2.5 h-2.5 rounded-full bg-crimson-600 dark:bg-crimson-400" />}
                </span>
                <span>
                  <span className="block font-display text-lg pt-0.5 leading-tight text-stone-900 dark:text-stone-50">
                    {m.name}{m.id === 'classic' && <span className="font-sans text-sm font-semibold text-stone-500"> · default</span>}
                  </span>
                  <span className="block text-[0.95rem] text-stone-600 dark:text-stone-300 leading-snug">{on ? m.detail : m.short}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Section title="Imposters">
        <ImposterPicker n={n} settings={settings} setSettings={setSettings} />
        {knows && (
          <>
            <Toggle label="Imposters see each other" hint={solo ? 'Needs 2 or more imposters.' : 'Each imposter is told who the other imposters are.'} checked={!solo && settings.imposterTeammates} disabled={solo} onChange={set('imposterTeammates')} />
            <Toggle label="Hint for imposters" hint="Imposters also see a line about how the two words are linked." checked={settings.imposterHint} onChange={set('imposterHint')} />
          </>
        )}
        {settings.mode === 'blank' && (
          <>
            <div className="py-3">
              <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-2">Imposters get</span>
              <Seg label="What imposters get" value={settings.blankClue} onChange={set('blankClue')}
                options={[{ id: 'nothing', label: 'Nothing' }, { id: 'category', label: 'The category' }, { id: 'hint', label: 'A hint' }]} />
            </div>
            <Toggle label="Imposters see each other" hint={solo ? 'Needs 2 or more imposters.' : undefined} checked={!solo && settings.imposterTeammates} disabled={solo} onChange={set('imposterTeammates')} />
          </>
        )}
      </Section>

      <Section title="Words and clues">
        <Toggle
          label="Show the category"
          hint={settings.mode === 'mystery' ? 'Mystery mode always hides it.' : 'Players see the category with their word.'}
          checked={settings.mode !== 'mystery' && settings.showCategory}
          disabled={settings.mode === 'mystery'}
          onChange={set('showCategory')}
        />
        <Toggle label="Shuffle who goes first" hint="Pass the phone in a random order, not seating order." checked={settings.randomRevealOrder} onChange={set('randomRevealOrder')} />
        <Stepper
          label="Clue rounds before voting"
          hint={settings.clueRounds === 1
            ? 'Everyone gives one clue, then you vote. Raise this to allow extra clue rounds when the group is unsure.'
            : `Up to ${settings.clueRounds} rounds of clues before each vote, for when the group is unsure. You can always vote sooner.`}
          value={settings.clueRounds}
          min={1}
          max={5}
          onChange={set('clueRounds')}
        />
      </Section>

      <Section title="Voting">
        <Stepper
          label="Voting rounds"
          hint={settings.surviveVotes === 0 ? 'No limit (∞): keep voting until every imposter is caught.' : `The game ends after ${settings.surviveVotes === 1 ? 'one vote' : `${settings.surviveVotes} votes`}. Imposters not caught by then win.`}
          value={settings.surviveVotes} min={0} max={10}
          format={(v) => (v === 0 ? '∞' : String(v))}
          onChange={set('surviveVotes')}
        />
        <div className="py-3">
          <Seg label="Voting method" value={settings.votingMethod} onChange={set('votingMethod')}
            options={[{ id: 'group', label: 'Out loud' }, { id: 'private', label: 'Secret, on the phone' }]} />
          <p className="hint mt-2">
            {isPrivate ? 'Everyone votes in private by passing the phone. Votes are counted at the end.' : 'The group agrees out loud and the host taps who is out.'}
          </p>
        </div>
        {isPrivate && (
          <>
            <div className="py-3">
              <span className="block font-semibold text-stone-800 dark:text-stone-100 mb-2">If there's a tie</span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tie rule">
                {TIE_RULES.map((t) => (
                  <button
                    key={t.id}
                    role="radio"
                    aria-checked={settings.tieRule === t.id}
                    onClick={() => set('tieRule')(t.id)}
                    className={`rounded-xl p-2.5 text-left border-2 ${settings.tieRule === t.id ? 'border-crimson-600 dark:border-crimson-400 bg-crimson-50 dark:bg-crimson-500/15' : 'border-transparent bg-[var(--raised)]'}`}
                  >
                    <span className="block font-semibold text-stone-900 dark:text-stone-50 leading-tight">{t.name}</span>
                    <span className="block text-xs text-stone-500 dark:text-stone-400 leading-snug">{t.detail}</span>
                  </button>
                ))}
              </div>
            </div>
            <Toggle label="Eliminated players still vote" checked={settings.eliminatedCanVote} onChange={set('eliminatedCanVote')} />
            <Toggle label="Show who voted for whom" hint="On the results screen and at the end." checked={settings.showVotes} onChange={set('showVotes')} />
          </>
        )}
      </Section>

      <Section title="Elimination and winning">
        <Toggle label="Reveal roles when someone is out" hint="Otherwise roles stay hidden until the end." checked={settings.revealOnElimination} onChange={set('revealOnElimination')} />
        <Toggle label="Eliminated players still give clues" checked={settings.eliminatedCanClue} onChange={set('eliminatedCanClue')} />
        <Toggle label="Imposters' last guess" hint="When the last imposter is caught, the imposters get one guess at the crew's word. Right, and they win." checked={settings.finalGuess} onChange={set('finalGuess')} />
        <Toggle label="Keep score" hint="Points go on the leaderboard in this browser." checked={settings.scoring} onChange={set('scoring')} />
      </Section>
    </div>
  );
};

/* ─── Step 4: review ───────────────────────────────────────────────────────── */

const ReviewStep: React.FC<SetupProps & { onEdit: (s: Step) => void }> = ({ roster, settings, categories, issues, onEdit }) => {
  const people = participants(roster.players, roster.hostId, roster.hostPlays);
  const n = people.length;
  const k = n >= MIN_PLAYERS ? imposterCount(settings, n) : 0;
  const host = roster.players.find((p) => p.id === roster.hostId);
  const catNames = useMemo(() => {
    if (settings.categoryIds.includes(RANDOM_MIX)) return 'Random Mix';
    return settings.categoryIds.map((id) => categories.find((c) => c.id === id)?.name).filter(Boolean).join(', ');
  }, [settings.categoryIds, categories]);

  const rows: { label: string; value: React.ReactNode; step: Step }[] = [
    { label: 'Players', value: `${n} (${people.map((p) => p.name).join(', ')})`, step: 'players' },
    { label: 'Host', value: host ? `${host.name}${roster.hostPlays ? ', playing' : ', not playing'}` : 'None', step: 'players' },
    { label: 'Imposters', value: `${k}${settings.autoImposters ? ' (recommended)' : ''}`, step: 'rules' },
    { label: 'Mode', value: modeName(settings.mode), step: 'rules' },
    {
      label: 'Words',
      value: settings.wordSource === 'custom' ? 'Your own pair' : `${catNames}${settings.difficulty !== 'any' ? `, ${settings.difficulty}` : ''}`,
      step: 'words',
    },
    { label: 'Clues', value: settings.clueRounds > 1 ? `Up to ${settings.clueRounds} rounds before each vote` : '1 round before each vote', step: 'rules' },
    {
      label: 'Voting',
      value: `${settings.surviveVotes === 0 ? 'Until every imposter is caught' : `${settings.surviveVotes} round${settings.surviveVotes > 1 ? 's' : ''}`}; ${settings.votingMethod === 'group' ? 'out loud, host taps' : `secret on the phone, ties: ${TIE_RULES.find((t) => t.id === settings.tieRule)?.name.toLowerCase()}`}`,
      step: 'rules',
    },
    {
      label: 'Extras',
      value: [
        settings.randomRevealOrder && 'shuffled order',
        settings.mode !== 'mystery' && settings.showCategory && 'category shown',
        settings.revealOnElimination ? 'roles shown when out' : 'roles hidden till the end',
        settings.finalGuess && "imposters' last guess",
        settings.scoring && 'scoring on',
      ].filter(Boolean).join(', '),
      step: 'rules',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-card p-4 sm:p-6">
        <h2 className="panel-title !text-2xl">Ready?</h2>
        <dl className="mt-3 divide-y divide-[var(--border-color)]">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start gap-3 py-2.5">
              <dt className="w-24 flex-shrink-0 text-stone-500 dark:text-stone-400">{r.label}</dt>
              <dd className="flex-1 min-w-0 font-semibold text-stone-900 dark:text-stone-50 break-words">{r.value}</dd>
              <button className="text-sm font-semibold text-crimson-600 dark:text-crimson-400 hover:underline flex-shrink-0" onClick={() => onEdit(r.step)}>
                Edit
              </button>
            </div>
          ))}
        </dl>
      </div>
      {issues.length > 0 && (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {issues.map((i) => (
            <li key={i.message} className={`flex gap-2.5 rounded-xl p-3 ${i.level === 'error' ? 'bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-300' : 'bg-mustard-50 text-mustard-900 dark:bg-mustard-500/10 dark:text-mustard-200'}`}>
              <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" /> {i.message}
            </li>
          ))}
        </ul>
      )}
      <p className="hint text-center">Next, the phone goes round so each player can see their word in private.</p>
    </div>
  );
};
