import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Flag, Home as HomeIcon } from 'lucide-react';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { useSound } from '../../hooks/useSound';
import { createGame, GameAction, reduce } from './engine/engine';
import { newId } from './engine/random';
import { DEFAULT_SETTINGS, validateSetup } from './engine/setup';
import { applyGame, EMPTY_BOARD } from './engine/scoring';
import { normalizeSettings, readStorage, restoreGame, restoreScores, STORAGE, writeStorage } from './engine/persistence';
import { categoryList, DECK, makeCustomPair, poolFor, validateCustomPair } from './engine/words';
import { CustomPairDraft, GameState, Settings, WordPair } from './engine/types';
import { defaultNames } from '../../constants/players';
import { MaskLogo, useConfirm } from './ui';
import { Home } from './screens/Home';
import { HowTo } from './screens/HowTo';
import { RosterState, Setup } from './screens/Setup';
import { Reveal } from './screens/Reveal';
import { Discussion } from './screens/Discussion';
import { Elimination, LastGuess, Results, Voting } from './screens/Voting';
import { GameOver } from './screens/GameOver';
import { Leaderboard } from './screens/Leaderboard';
import { WordManager } from './screens/WordManager';

type View = 'home' | 'howto' | 'setup' | 'leaderboard' | 'words' | 'game';

/** A ready-to-play roster from the shared default names; the first player hosts. */
function defaultRoster(): RosterState {
  const players = defaultNames().map((name) => ({ id: newId(), name }));
  return { players, hostId: players[0].id, hostPlays: true };
}
const EMPTY_DRAFT: CustomPairDraft = { category: '', wordA: '', wordB: '', crewWord: 'random' };

/** Storage written by an older version, or edited by hand, shouldn't crash the game. */
function cleanRoster(r: RosterState): RosterState {
  const players = Array.isArray(r?.players)
    ? r.players.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
    : [];
  const hostId = players.some((p) => p.id === r?.hostId) ? r.hostId : players[0]?.id ?? null;
  return { players, hostId, hostPlays: r?.hostPlays !== false };
}

const ImposterGame: React.FC<{ soundEnabled: boolean }> = ({ soundEnabled }) => {
  const { playStart, playWin, playWrong, playCorrect } = useSound(soundEnabled);
  const sound = useMemo(() => ({ playStart, playWin, playWrong, playCorrect }), [playStart, playWin, playWrong, playCorrect]);

  const [rawRoster, setRawRoster] = useLocalStorage<RosterState>(STORAGE.roster, defaultRoster());
  const roster = useMemo(() => cleanRoster(rawRoster), [rawRoster]);
  const setRoster = useCallback((fn: (r: RosterState) => RosterState) => setRawRoster((r) => fn(cleanRoster(r))), [setRawRoster]);
  // A roster saved empty (before default names existed) gets filled in once.
  useEffect(() => {
    if (!roster.players.length) setRawRoster(defaultRoster());
  }, []);

  const [rawSettings, setRawSettings] = useLocalStorage<Settings>(STORAGE.settings, DEFAULT_SETTINGS);
  const settings = useMemo(() => normalizeSettings(rawSettings), [rawSettings]);
  const setSettings = useCallback((fn: (s: Settings) => Settings) => setRawSettings((s) => fn(normalizeSettings(s))), [setRawSettings]);

  const [rawCustom, setCustomPairs] = useLocalStorage<WordPair[]>(STORAGE.custom, []);
  const customPairs = useMemo(() => (Array.isArray(rawCustom) ? rawCustom.filter((p) => p && typeof p.wordA === 'string' && typeof p.wordB === 'string') : []), [rawCustom]);
  const [recent, setRecent] = useLocalStorage<string[]>(STORAGE.recent, []);

  // Typed custom words live only in memory, so they don't sit in storage between games.
  const [draft, setDraftState] = useState<CustomPairDraft>(EMPTY_DRAFT);
  const setDraft = useCallback((fn: (d: CustomPairDraft) => CustomPairDraft) => setDraftState(fn), []);

  const [board, setBoard] = useState(() => restoreScores(readStorage(STORAGE.scores)));
  const [game, setGame] = useState<GameState | null>(() => restoreGame(readStorage(STORAGE.game)));
  const [view, setView] = useState<View>(() => (game && game.phase !== 'over' ? 'game' : 'home'));
  const [returnTo, setReturnTo] = useState<View>('home');
  const { ask, dialog } = useConfirm();

  useEffect(() => writeStorage(STORAGE.game, game), [game]);
  useEffect(() => writeStorage(STORAGE.scores, board), [board]);

  // Count a finished game once (applyGame ignores a game it has already counted).
  useEffect(() => {
    if (game?.phase === 'over' && game.settings.scoring) setBoard((b) => applyGame(b, game));
  }, [game]);

  const act = useCallback((a: GameAction) => setGame((g) => (g ? reduce(g, a) : g)), []);

  // Switching apps or locking the phone hides whatever secret was on screen.
  useEffect(() => {
    const onHide = () => { if (document.hidden) act({ type: 'privacy' }); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [act]);

  const pool = useMemo(() => [...DECK, ...customPairs], [customPairs]);
  const categories = useMemo(() => categoryList(pool), [pool]);
  const availablePairs = useMemo(() => poolFor(pool, settings.categoryIds).length, [pool, settings.categoryIds]);
  const issues = useMemo(
    () => validateSetup({
      roster: roster.players, hostId: roster.hostId, hostPlays: roster.hostPlays, settings, availablePairs,
      custom: settings.wordSource === 'custom' ? draft : null,
    }),
    [roster, settings, availablePairs, draft]
  );

  const go = (v: View) => {
    if (view === 'game' && v !== 'game') act({ type: 'privacy' });
    setView(v);
    window.scrollTo({ top: 0 });
  };

  const start = () => {
    if (issues.some((i) => i.level === 'error')) return go('setup');
    try {
      const { game: g, recent: r } = createGame({
        roster: roster.players, hostId: roster.hostId, hostPlays: roster.hostPlays, settings, pool, recent,
        custom: settings.wordSource === 'custom' ? draft : null,
      });
      setGame(g);
      setRecent(r);
      playStart();
      go('game');
    } catch (e) {
      ask({ title: "Couldn't start the game", message: e instanceof Error ? e.message : 'Something went wrong.', confirmLabel: 'OK', alertOnly: true });
    }
  };

  const newGame = async () => {
    if (game && game.phase !== 'over' && !(await ask({
      title: 'Start a new game?', message: 'The game in progress will end. Nobody wins and nothing is scored.',
      confirmLabel: 'End it and start new', cancelLabel: 'Keep playing', danger: true,
    }))) return;
    // a fresh start can also mean a fresh leaderboard; "Play again" never asks
    if (board.games > 0) {
      const keep = await ask({
        title: 'Keep the old scores?',
        message: `The leaderboard has ${board.games} game${board.games === 1 ? '' : 's'} from before. Keep adding to them, or clear them for a fresh start?`,
        confirmLabel: 'Keep the scores',
        altLabel: 'Clear old scores',
        cancelLabel: 'Back',
      });
      if (!keep) return;
      if (keep === 'alt') setBoard(EMPTY_BOARD);
    }
    setGame(null);
    go('setup');
  };

  /** End now and settle it (points so far count), or throw the game away. */
  const endGame = async () => {
    if (!game) return;
    const scoring = game.settings.scoring;
    const choice = await ask({
      title: 'End this game?',
      message: scoring
        ? 'End it here and the points so far count. Imposters who haven\'t been caught win, and the words are shown.'
        : 'End it here. Imposters who haven\'t been caught win, and the words are shown.',
      confirmLabel: scoring ? 'End and count points' : 'End and show results',
      altLabel: 'End without points',
      cancelLabel: 'Keep playing',
    });
    if (choice === 'alt') {
      setGame(null);
      go('home');
    } else if (choice) {
      act({ type: 'end' });
    }
  };

  const saveDraft = (): string | null => {
    const err = validateCustomPair(draft.wordA, draft.wordB, customPairs);
    if (err) return err;
    setCustomPairs((ps) => [...ps, { ...makeCustomPair(draft.wordA, draft.wordB, '', newId()), category: draft.category.trim() || 'My words' }]);
    return null;
  };

  const openFrom = (v: View) => { setReturnTo(view); go(v); };
  const privateVote = game?.phase === 'voting' && game.voting?.method === 'private';

  let body: React.ReactNode;
  if (view === 'howto') body = <HowTo onBack={() => go('home')} />;
  else if (view === 'leaderboard') body = <Leaderboard
      board={board}
      inProgress={!!game && game.phase !== 'over'}
      scoringOff={!settings.scoring}
      onReset={async () => {
        if (await ask({ title: 'Reset the leaderboard?', message: 'Every score, win and past game is wiped. This cannot be undone.', confirmLabel: 'Reset scores', danger: true })) setBoard(EMPTY_BOARD);
      }}
      onBack={() => go(returnTo)}
    />;
  else if (view === 'words') body = <WordManager pairs={customPairs} setPairs={setCustomPairs} makeId={() => newId()} onBack={() => go(returnTo)} />;
  else if (view === 'setup') {
    body = (
      <Setup
        roster={roster} setRoster={setRoster} settings={settings} setSettings={setSettings}
        draft={draft} setDraft={setDraft} categories={categories} availablePairs={availablePairs} issues={issues}
        makeId={() => newId()} onSaveDraft={saveDraft} onStart={start} onExit={() => go('home')}
        onManageWords={() => openFrom('words')}
      />
    );
  } else if (view === 'game' && game) {
    const narrow = 'max-w-xl mx-auto';
    switch (game.phase) {
      case 'pass': case 'reveal': case 'handoff':
        body = <div className={narrow}><Reveal game={game} act={act} /></div>; break;
      case 'discussion':
        body = <Discussion game={game} act={act} />; break;
      case 'voting':
        body = <div className={privateVote ? narrow : ''}><Voting game={game} act={act} sound={sound} /></div>; break;
      case 'results':
        body = <Results game={game} act={act} sound={sound} ask={ask} />; break;
      case 'elimination':
        body = <div className={narrow}><Elimination game={game} act={act} sound={sound} /></div>; break;
      case 'guess':
        body = <div className={narrow}><LastGuess game={game} act={act} sound={sound} /></div>; break;
      case 'over':
        body = (
          <GameOver
            game={game} onPlayAgain={start} onSettings={() => go('setup')} onHome={() => go('home')}
            onLeaderboard={() => openFrom('leaderboard')} playWin={playWin}
          />
        );
        break;
    }
  } else {
    body = (
      <Home
        game={game} onResume={() => go('game')} onNew={newGame} onHowTo={() => go('howto')}
        onLeaderboard={() => openFrom('leaderboard')} onWords={() => openFrom('words')}
      />
    );
  }

  return (
    <div>
      {view !== 'home' && (
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5">
          <button className="flex items-center gap-2 rounded-lg" onClick={() => go('home')} aria-label="Imposter home">
            <MaskLogo size={34} />
            <span className="font-display text-xl sm:text-2xl tracking-[0.06em] pt-1 text-stone-900 dark:text-stone-50">IMPOSTER</span>
          </button>
          {view === 'game' && game && game.phase !== 'over' && (
            <div className="flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
              <button className="btn-ghost !min-h-[40px] !px-2 sm:!px-2.5 !text-sm" onClick={() => go('home')} title="The game is saved. Resume it from the Imposter home screen.">
                <HomeIcon size={15} /> <span className="hidden sm:inline">Leave for now</span><span className="sm:hidden">Leave</span>
              </button>
              <button className="btn-ghost !min-h-[40px] !px-2 sm:!px-2.5 !text-sm text-red-600 dark:text-red-400" onClick={endGame}>
                <Flag size={15} /> End game
              </button>
            </div>
          )}
        </div>
      )}
      {body}
      {dialog}
    </div>
  );
};

export default ImposterGame;
