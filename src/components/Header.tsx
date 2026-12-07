import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sun, Moon, Volume2, VolumeX, ChevronDown, Check } from 'lucide-react';
import { Theme } from '../types';
import { GAMES, GameIcon, gameById } from '../constants/games';
import { Route } from '../hooks/useRoute';

interface HeaderProps {
  theme: Theme;
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  route: Route;
  onNavigate: (route: Route) => void;
}

/** The wordmark: a scrap of dhurrie beside the name. Always leads home. */
export const Wordmark: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <a
    href="#/"
    onClick={(e) => { e.preventDefault(); onClick(); }}
    className="flex items-center gap-2.5 flex-shrink-0 rounded-lg"
    aria-label="Baithak home"
  >
    <span className="dhurrie w-7 h-7 rounded-md ring-1 ring-black/10" aria-hidden />
    <span className="font-display text-[1.35rem] leading-none pt-1 text-stone-900 dark:text-stone-50">Baithak</span>
  </a>
);

const Header: React.FC<HeaderProps> = ({ theme, onToggleTheme, soundEnabled, onToggleSound, route, onNavigate }) => {
  // Below `lg` the game tabs collapse into one switcher that opens a menu.
  const [menuOpen, setMenuOpen] = useState(false);
  const current = route === 'home' ? null : gameById(route);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      {/* Dimmed backdrop: tap anywhere outside the menu to close it */}
      <AnimatePresence>
        {menuOpen && (
          <motion.button
            aria-hidden
            tabIndex={-1}
            onClick={() => setMenuOpen(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-20 lg:hidden cursor-default bg-stone-950/40"
          />
        )}
      </AnimatePresence>

      <header className="fixed top-0 left-0 right-0 z-30 h-14 app-header">
        <div className="relative h-full max-w-[1280px] mx-auto flex items-center gap-3 px-3 sm:px-5">
          <Wordmark onClick={() => onNavigate('home')} />

          {/* ── Game tabs (lg and up) ───────────────────────────────────── */}
          <nav className="hidden lg:flex items-stretch self-stretch mx-auto" aria-label="Games">
            {GAMES.map((g) => {
              const active = route === g.id;
              return (
                <a
                  key={g.id}
                  href={`#/${g.slug}`}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex items-center gap-1.5 px-3.5 text-[0.95rem] font-semibold transition-colors
                    ${active ? 'text-stone-900 dark:text-white' : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'}`}
                >
                  <GameIcon id={g.id} size={15} className={active ? 'text-crimson-600 dark:text-crimson-400' : ''} />
                  {g.label}
                  {active && (
                    <motion.span
                      layoutId="tab-underline"
                      className="absolute left-3 right-3 -bottom-px h-[3px] rounded-full bg-crimson-600 dark:bg-crimson-400"
                      transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* ── Game switcher (below lg) ────────────────────────────────── */}
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-controls="game-menu"
            className="lg:hidden ml-auto min-w-0 btn-secondary !min-h-[38px] !px-3 !text-sm"
          >
            {current ? <GameIcon id={current.id} size={15} className="text-crimson-600 dark:text-crimson-400 flex-shrink-0" /> : null}
            <span className="truncate">{current ? current.label : 'Games'}</span>
            <ChevronDown size={15} className={`flex-shrink-0 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* ── Sound + theme ───────────────────────────────────────────── */}
          <div className="flex items-center gap-0.5 flex-shrink-0 lg:ml-0">
            <button
              onClick={onToggleSound}
              className="icon-btn !w-10 !h-10"
              aria-label={soundEnabled ? 'Mute sounds' : 'Turn sounds on'}
              title={soundEnabled ? 'Mute sounds' : 'Turn sounds on'}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
            <button
              onClick={onToggleTheme}
              className="icon-btn !w-10 !h-10"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>

          {/* ── Game menu panel (below lg) ──────────────────────────────── */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                id="game-menu"
                role="menu"
                aria-label="Choose a game"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="lg:hidden absolute top-full right-3 sm:right-5 mt-2 glass-card p-1.5 flex flex-col w-[min(calc(100vw-1.5rem),21rem)]"
              >
                {GAMES.map((g) => {
                  const active = route === g.id;
                  return (
                    <button
                      key={g.id}
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => { onNavigate(g.id); setMenuOpen(false); }}
                      className={`flex items-center gap-3 w-full px-2.5 py-2 rounded-xl text-left transition-colors
                        ${active ? 'bg-crimson-50 dark:bg-crimson-500/15' : 'hover:bg-stone-100 dark:hover:bg-white/5'}`}
                    >
                      <span
                        className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-white"
                        style={{ background: g.tint }}
                      >
                        <GameIcon id={g.id} size={17} />
                      </span>
                      <span className="flex flex-col min-w-0">
                        <span className="font-semibold leading-tight text-stone-900 dark:text-stone-50">{g.label}</span>
                        <span className="text-[0.8rem] leading-tight text-stone-500 dark:text-stone-400">{g.hint}</span>
                      </span>
                      {active && <Check size={16} className="ml-auto flex-shrink-0 text-crimson-600 dark:text-crimson-400" />}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
};

export default Header;
