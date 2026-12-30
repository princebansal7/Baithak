import React, { useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Choice, SpinResult } from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import { generateId } from './utils/id';
import { DEFAULT_PARTY_CHOICES, isOldDefaultWheel } from './constants/presets';
import Header from './components/Header';
import Landing from './components/Landing/Landing';
import { gameById } from './constants/games';
import { useRoute } from './hooks/useRoute';
import Footer from './components/Footer';
import SpinWheel from './components/SpinWheel';
import ChoicePanel from './components/ChoicePanel';
import ResultModal from './components/ResultModal';
import EdgeCaseModal from './components/EdgeCaseModal';
import SpinHistory from './components/SpinHistory';
import StatisticsPanel from './components/StatisticsPanel';
import SpinBottleGame from './components/SpinBottle/SpinBottleGame';
import FluidColorGame from './components/FluidColor/FluidColorGame';
import ComboGame from './components/Combo/ComboGame';
import PictionaryGame from './components/Pictionary/PictionaryGame';
import FireworksGame from './components/Fireworks/FireworksGame';
import ImposterGame from './components/Imposter/ImposterGame';

const App: React.FC = () => {
  const { theme, toggleTheme, isDark } = useTheme();
  const [soundEnabled, setSoundEnabled] = useLocalStorage('stw-sound', true);
  const { route, navigate } = useRoute();
  const [wheelTab, setWheelTab] = useState<'choices' | 'history' | 'stats'>('choices');

  // ── Wheel state ──────────────────────────────────────────────────────────
  const [choices, setChoices] = useLocalStorage<Choice[]>('stw-choices', DEFAULT_PARTY_CHOICES);
  const [history, setHistory] = useLocalStorage<SpinResult[]>('stw-history', []);
  // A wheel still on the old untouched defaults moves to the new ones; edited wheels are kept.
  useEffect(() => {
    if (isOldDefaultWheel(choices)) setChoices(DEFAULT_PARTY_CHOICES);
  }, []);
  const [winner, setWinner] = useState<Choice | null>(null);
  const [showEdgeCase, setShowEdgeCase] = useState(false);
  const [edgePrimary, setEdgePrimary] = useState<Choice | null>(null);
  const [edgeAdjacent, setEdgeAdjacent] = useState<Choice | null>(null);

  useEffect(() => {
    setWinner(null);
    setShowEdgeCase(false);
    setEdgePrimary(null);
    setEdgeAdjacent(null);
  }, [route]);

  const recordResult = useCallback(
    (choice: Choice) => {
      const result: SpinResult = { id: generateId(), choice, timestamp: Date.now() };
      setHistory((prev) => [...prev.slice(-99), result]);
    },
    [setHistory]
  );

  const handleSpinComplete = useCallback(
    (win: Choice, edge: { near: boolean; adjacentIndex: number }) => {
      if (edge.near && edge.adjacentIndex >= 0) {
        setEdgePrimary(win);
        setEdgeAdjacent(choices[edge.adjacentIndex]);
        setShowEdgeCase(true);
      } else {
        recordResult(win);
        setWinner(win);
      }
    },
    [choices, recordResult]
  );

  const handleEdgeSelect = useCallback(
    (choice: Choice) => {
      setShowEdgeCase(false);
      setEdgePrimary(null);
      setEdgeAdjacent(null);
      recordResult(choice);
      setWinner(choice);
    },
    [recordResult]
  );

  const page = route === 'home' ? null : gameById(route);
  const fullBleed = route === 'fluid' || route === 'fireworks';
  // Imposter has its own home screen and title, so it skips the shared title row
  const ownShell = route === 'imposter';

  return (
    <div className={`app-bg flex flex-col min-h-screen ${isDark ? 'dark' : ''}`}>
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((s) => !s)}
        route={route}
        onNavigate={navigate}
      />

      <main className="relative z-10 pt-14 flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          >
            {route === 'home' && <Landing onNavigate={navigate} soundEnabled={soundEnabled} />}

            {/* Fluid & Fireworks take the full viewport — no container padding */}
            {route === 'fluid' && <FluidColorGame isDark={isDark} />}
            {route === 'fireworks' && <FireworksGame soundEnabled={soundEnabled} />}

            {ownShell && (
              <div className="max-w-[1180px] mx-auto px-3 sm:px-6 pt-5 sm:pt-7 pb-10">
                <ImposterGame soundEnabled={soundEnabled} />
              </div>
            )}

            {page && !fullBleed && !ownShell && (
              <div className="max-w-[1180px] mx-auto px-3 sm:px-6 pt-6 sm:pt-8 pb-10">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mb-5 sm:mb-7 px-1">
                  <h1 className="font-display text-3xl sm:text-4xl leading-none text-stone-900 dark:text-stone-50">{page.label}</h1>
                  <p className="text-stone-500 dark:text-stone-400">{page.about}</p>
                </div>

                {route === 'wheel' && (
                  <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
                    <div className="glass-card p-4 sm:p-8">
                      <div className="w-full mx-auto" style={{ maxWidth: 560 }}>
                        <SpinWheel
                          choices={choices}
                          onSpinComplete={handleSpinComplete}
                          soundEnabled={soundEnabled}
                          isDark={isDark}
                        />
                      </div>
                    </div>

                    {/* Side panel: Choices / History / Stats */}
                    <aside className="glass-card flex flex-col overflow-hidden lg:sticky lg:top-20" style={{ height: 'clamp(420px, calc(100vh - 7rem), 760px)' }}>
                      <div className="p-3 pb-0">
                        <div className="seg w-full" role="tablist" aria-label="Wheel panel">
                          {([['choices', `Choices (${choices.length})`], ['history', 'History'], ['stats', 'Stats']] as const).map(([id, label]) => (
                            <button
                              key={id}
                              role="tab"
                              aria-selected={wheelTab === id}
                              onClick={() => setWheelTab(id)}
                              className="seg-item"
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex-1 min-h-0 flex flex-col p-4">
                        {wheelTab === 'choices' && <ChoicePanel choices={choices} onChange={setChoices} />}
                        {wheelTab === 'history' && <SpinHistory history={history} onClear={() => setHistory([])} />}
                        {wheelTab === 'stats' && <StatisticsPanel history={history} />}
                      </div>
                    </aside>
                  </div>
                )}

                {route === 'bottle' && <SpinBottleGame soundEnabled={soundEnabled} isDark={isDark} />}
                {route === 'dict' && <PictionaryGame soundEnabled={soundEnabled} />}
                {route === 'combo' && (
                  <ComboGame
                    choices={choices}
                    onRecordResult={recordResult}
                    soundEnabled={soundEnabled}
                    isDark={isDark}
                  />
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />

      {showEdgeCase && edgePrimary && edgeAdjacent && (
        <EdgeCaseModal
          primary={edgePrimary}
          adjacent={edgeAdjacent}
          onSelect={handleEdgeSelect}
          onClose={() => { setShowEdgeCase(false); setEdgePrimary(null); setEdgeAdjacent(null); }}
        />
      )}
      <ResultModal
        winner={winner}
        onClose={() => setWinner(null)}
      />
    </div>
  );
};

export default App;
