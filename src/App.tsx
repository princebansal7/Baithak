import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import Header from './components/Header';
import Landing from './components/Landing/Landing';
import { gameById } from './constants/games';
import { useRoute } from './hooks/useRoute';
import Footer from './components/Footer';
import WheelGame from './components/Wheel/WheelGame';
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

                {route === 'wheel' && <WheelGame soundEnabled={soundEnabled} isDark={isDark} />}
                {route === 'bottle' && <SpinBottleGame soundEnabled={soundEnabled} isDark={isDark} />}
                {route === 'dict' && <PictionaryGame soundEnabled={soundEnabled} />}
                {route === 'combo' && <ComboGame soundEnabled={soundEnabled} isDark={isDark} />}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer />
    </div>
  );
};

export default App;
