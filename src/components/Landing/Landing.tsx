import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { Play, RotateCcw } from 'lucide-react';
import { GAMES, GameIcon, GameInfo } from '../../constants/games';
import { Route } from '../../hooks/useRoute';
import { useSound } from '../../hooks/useSound';

interface LandingProps {
  onNavigate: (route: Route) => void;
  soundEnabled: boolean;
}

// Games sit around the rug clockwise from the top; the bottle's neck points right at 0°.
const STEP = 360 / GAMES.length;
const angleOf = (i: number) => -90 + i * STEP;

/* ─── The table: a round neel rug, same weave as the Spin Bottle game ───── */
const Rug: React.FC = () => (
  <svg viewBox="0 0 400 400" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden>
    <defs>
      <radialGradient id="rug-fill" cx="50%" cy="45%" r="60%">
        <stop offset="0" stopColor="#2a3a8f" />
        <stop offset="1" stopColor="#1b2563" />
      </radialGradient>
    </defs>
    <ellipse cx="200" cy="214" rx="196" ry="192" fill="#0b1040" opacity="0.18" />
    <circle cx="200" cy="200" r="196" fill="url(#rug-fill)" />
    <circle cx="200" cy="200" r="190" fill="none" stroke="#f2a516" strokeWidth="4" />
    {/* a ring of woven diamonds, alternating marigold and rani */}
    {Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * 360;
      return (
        <path key={i} d="M0 -5 5 0 0 5 -5 0Z" fill={i % 2 ? '#d81b60' : '#f2a516'}
          transform={`rotate(${a} 200 200) translate(200 25)`} />
      );
    })}
    <circle cx="200" cy="200" r="165" fill="none" stroke="#f3f1fa" strokeOpacity="0.16" strokeDasharray="2 6" />
    {/* lotus medallion under the bottle */}
    <g transform="translate(200 200)">
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse key={i} rx="12" ry="40" cy="-38" fill="#d81b60" fillOpacity="0.14" transform={`rotate(${i * 30})`} />
      ))}
      <circle r="28" fill="#23307a" stroke="#f2a516" strokeOpacity="0.45" />
    </g>
  </svg>
);

/* ─── The bottle (neck points right, pivot at the middle) ─────────────────── */
const Bottle: React.FC = () => (
  <svg viewBox="-100 -26 200 52" className="w-full h-auto overflow-visible" aria-hidden>
    <defs>
      <linearGradient id="glass" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop offset="0" stopColor="#156a32" />
        <stop offset="0.45" stopColor="#2ea052" />
        <stop offset="1" stopColor="#0f4f25" />
      </linearGradient>
    </defs>
    <ellipse cx="4" cy="10" rx="98" ry="16" fill="#05081f" opacity="0.35" />
    <path
      d="M-74 -22 H-4 C14 -22 22 -8 36 -8 H92 a6 6 0 0 1 0 16 H36 C22 8 14 22 -4 22 H-74 a22 22 0 0 1 0 -44Z"
      fill="url(#glass)" stroke="#0a3a1a" strokeWidth="1.5"
    />
    <rect x="-62" y="-22" width="34" height="44" fill="#c2185b" />
    <path d="M-62 -9 H-28 M-62 9 H-28" stroke="#f2a516" strokeWidth="2" />
    <path d="M-70 -14 H-8" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
    <path d="M44 -4 H86" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const Landing: React.FC<LandingProps> = ({ onNavigate, soundEnabled }) => {
  const reduceMotion = useReducedMotion();
  const rotation = useMotionValue(-30);
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<GameInfo | null>(null);
  const { playTick, playBottleStop } = useSound(soundEnabled);
  const lastTickRef = useRef(0);
  const spinRef = useRef<{ stop: () => void } | null>(null);

  // Leaving the page mid-spin stops the bottle, so it can't tick or clink on the next page.
  useEffect(() => () => spinRef.current?.stop(), []);

  // One small nudge on arrival, so the bottle reads as something you can spin.
  useEffect(() => {
    if (reduceMotion) { rotation.set(0); return; }
    const c = animate(rotation, 0, { delay: 0.5, type: 'spring', stiffness: 90, damping: 7 });
    return () => c.stop();
  }, [reduceMotion, rotation]);

  const spin = () => {
    if (spinning) return;
    const i = Math.floor(Math.random() * GAMES.length);
    const current = rotation.get();
    const toTarget = (((angleOf(i) - current) % 360) + 360) % 360;
    const target = current + (reduceMotion ? 0 : 360 * (4 + Math.floor(Math.random() * 2))) + toTarget;
    setPicked(null);
    setSpinning(true);
    lastTickRef.current = Math.floor((current + STEP / 2) / STEP);
    spinRef.current = animate(rotation, target, {
      duration: reduceMotion ? 0.2 : 3.4,
      ease: [0.15, 0.75, 0.2, 1],
      onUpdate: (v) => {
        // a soft tick each time the neck passes a game
        const seg = Math.floor((v + STEP / 2) / STEP);
        if (seg !== lastTickRef.current) { lastTickRef.current = seg; playTick(); }
      },
      onComplete: () => {
        setSpinning(false);
        setPicked(GAMES[i]);
        playBottleStop();
      },
    });
  };

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-6">
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section className="grid lg:grid-cols-[1fr_minmax(0,520px)] gap-x-14 gap-y-7 pt-8 sm:pt-12 lg:pt-16 pb-14 items-center">
        <div className="lg:self-end max-w-xl">
          <h1 className="font-display text-[2.6rem] leading-[1.05] sm:text-6xl lg:text-[4.1rem] text-stone-900 dark:text-stone-50 text-balance">
            What are we playing tonight?
          </h1>
          <p className="mt-5 text-lg sm:text-xl leading-relaxed text-stone-600 dark:text-stone-300 max-w-[34rem]">
            Seven party games for one phone and a room full of people. Spin the bottle and let it choose, or pick one yourself.
          </p>
        </div>

        {/* The rug */}
        <div className="lg:row-span-2 w-full max-w-[520px] mx-auto">
          <div className="relative aspect-square w-full select-none">
            <Rug />
            {GAMES.map((g, i) => {
              const a = (angleOf(i) * Math.PI) / 180;
              const isPicked = picked?.id === g.id;
              return (
                <a
                  key={g.id}
                  href={`#/${g.slug}`}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 w-[24%] group rounded-xl"
                  style={{ left: `${50 + 30 * Math.cos(a)}%`, top: `${50 + 30 * Math.sin(a)}%` }}
                >
                  <motion.span
                    animate={{ scale: isPicked ? 1.15 : 1, opacity: picked && !isPicked ? 0.5 : 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                    className="flex items-center justify-center rounded-full text-white w-[clamp(2.9rem,13vw,4.4rem)] aspect-square group-hover:-translate-y-0.5 transition-transform"
                    style={{
                      background: `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.28), transparent 55%), ${g.tint}`,
                      boxShadow: isPicked
                        ? '0 0 0 3px #f3f1fa, 0 0 0 7px #f2a516, 0 4px 0 rgba(5,8,31,0.5)'
                        : '0 0 0 3px #f3f1fa, 0 4px 0 rgba(5,8,31,0.5)',
                    }}
                  >
                    <GameIcon id={g.id} size={24} />
                  </motion.span>
                  <span className={`text-[clamp(0.74rem,2.7vw,0.92rem)] font-semibold leading-tight text-center mt-0.5 ${isPicked ? 'text-mustard-400' : 'text-[#f3f1fa]'}`}>
                    {g.label}
                  </span>
                </a>
              );
            })}

            {/* Bottle — tap to spin */}
            <button
              onClick={spin}
              aria-label="Spin the bottle to pick a game"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[38%] aspect-square rounded-full flex items-center justify-center cursor-pointer"
            >
              <motion.span style={{ rotate: rotation }} className="block w-full">
                <Bottle />
              </motion.span>
            </button>
          </div>
        </div>

        {/* Spin / result */}
        <div className="lg:self-start max-w-xl" aria-live="polite">
          {picked && !spinning ? (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4">
              <p className="text-lg text-stone-700 dark:text-stone-200">
                The bottle picked <span className="font-display text-2xl text-stone-900 dark:text-white">{picked.label}</span>.{' '}
                <span className="text-stone-500 dark:text-stone-400">{picked.hint}.</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button className="btn-primary !min-h-[50px] !px-6 !text-base" onClick={() => onNavigate(picked.id)}>
                  <Play size={17} fill="currentColor" /> Play {picked.label}
                </button>
                <button className="btn-secondary !min-h-[50px]" onClick={spin}>
                  <RotateCcw size={16} /> Spin again
                </button>
              </div>
            </motion.div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <button className="btn-primary !min-h-[50px] !px-6 !text-base" onClick={spin} disabled={spinning}>
                {spinning ? 'Spinning…' : 'Spin the bottle'}
              </button>
              <a href="#games" className="font-semibold text-stone-600 dark:text-stone-300 underline decoration-mustard-500 decoration-2 underline-offset-4 hover:text-stone-900 dark:hover:text-white">
                Or see all seven games
              </a>
            </div>
          )}
        </div>
      </section>

      {/* ── The games ─────────────────────────────────────────────────────── */}
      <section id="games" className="scroll-mt-20 pb-14">
        <h2 className="font-display text-3xl sm:text-4xl text-stone-900 dark:text-stone-50">Pick one yourself</h2>
        <ul className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {GAMES.map((g) => (
            <li key={g.id}>
              <a
                href={`#/${g.slug}`}
                className="group relative flex flex-col h-full min-h-[250px] overflow-hidden rounded-[1.75rem] p-6 text-white transition-transform duration-200 hover:-translate-y-1"
                style={{ background: g.tint, boxShadow: '0 4px 0 rgba(26,23,64,0.28)' }}
              >
                {/* oversized icon, cropped by the tile edge */}
                <span className="absolute -right-6 -bottom-8 opacity-[0.13] rotate-[-12deg] transition-transform duration-300 group-hover:rotate-0" aria-hidden>
                  <GameIcon id={g.id} size={170} />
                </span>
                <span className="w-12 h-12 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center">
                  <GameIcon id={g.id} size={24} />
                </span>
                <span className="mt-5 font-display text-[1.9rem] leading-none">{g.label}</span>
                <span className="mt-2.5 text-[1.02rem] leading-relaxed text-white/85 max-w-[30ch]">{g.about}</span>
                <span className="relative mt-auto pt-5 flex items-center justify-between gap-3">
                  <span className="text-sm text-white/75">Good for {g.goodFor.charAt(0).toLowerCase() + g.goodFor.slice(1)}</span>
                  <span className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold" style={{ color: g.tint }}>
                    <Play size={13} fill="currentColor" /> Play
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        <div className="mt-8">
          <p className="text-stone-500 dark:text-stone-400">
            Teams, scores and wheel choices are saved in this browser. No accounts, nothing to install.
          </p>
        </div>
      </section>
    </div>
  );
};

export default Landing;
