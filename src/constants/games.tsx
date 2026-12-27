import React from 'react';
import { Disc2, Droplets, Layers, Pencil, Sparkles, VenetianMask } from 'lucide-react';

export type GameMode = 'wheel' | 'bottle' | 'fluid' | 'combo' | 'dict' | 'fireworks' | 'imposter';

export interface GameInfo {
  id: GameMode;
  slug: string;      // used in the URL: /#/pictionary
  label: string;
  hint: string;      // one line, used in menus
  about: string;     // a sentence or two, used on the landing page and game pages
  goodFor: string;
  tint: string;      // the game's colour on the landing rug
}

export const GAMES: GameInfo[] = [
  {
    id: 'dict', slug: 'pictionary', label: 'Pictionary', hint: 'Draw it, guess it', tint: '#c2185b',
    about: 'Teams take turns drawing a secret word against the clock. Baithak picks the words, runs the timer and keeps score.',
    goodFor: '4 or more, split into teams',
  },
  {
    id: 'imposter', slug: 'imposter', label: 'Imposter', hint: 'Trust no clue', tint: '#2a2163',
    about: 'Everyone gets a secret word, except the imposters, whose word is slightly different. Give clues, then vote out who doesn’t fit.',
    goodFor: '3 to 20, best with 5 to 12',
  },
  {
    id: 'wheel', slug: 'wheel', label: 'Spin Wheel', hint: 'Let the wheel decide', tint: '#b45309',
    about: 'Fill the wheel with dares, dinner options or who does the dishes. Spin it and it lands on one.',
    goodFor: 'Any group, any decision',
  },
  {
    id: 'bottle', slug: 'bottle', label: 'Spin Bottle', hint: 'Who goes next?', tint: '#0e7c7b',
    about: 'Add everyone’s name, then flick the bottle. Whoever it points at goes next.',
    goodFor: '2 or more',
  },
  {
    id: 'combo', slug: 'combo', label: 'Combo', hint: 'Bottle picks who, wheel picks what', tint: '#5b67c4',
    about: 'The bottle picks a person, then the wheel picks their challenge. Truth or dare without the arguing.',
    goodFor: '3 or more',
  },
  {
    id: 'fluid', slug: 'splash', label: 'Color Splash', hint: 'Swirl living colour', tint: '#7b2d8e',
    about: 'Drag across the screen to swirl and blend colour. Something to play with between rounds.',
    goodFor: 'Anyone, on their own',
  },
  {
    id: 'fireworks', slug: 'fireworks', label: 'Fireworks', hint: 'Light up the night sky', tint: '#c0392b',
    about: 'A festival night over the river. Tap the sky to launch shells, or type a name and watch it written in fireworks.',
    goodFor: 'Everyone, best on a big screen',
  },
];

export const gameBySlug = (slug: string) => GAMES.find((g) => g.slug === slug);
export const gameById = (id: GameMode) => GAMES.find((g) => g.id === id)!;

/** A bottle drawn in lucide's stroke style, so it sits alongside the other icons. */
export const BottleIcon: React.FC<{ size?: number; className?: string }> = ({ size = 16, className }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden
  >
    <path d="M10 2h4" />
    <path d="M10.5 2v4.2c0 .9-.4 1.7-1 2.3A4.6 4.6 0 0 0 8 12v8a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-8c0-1.3-.5-2.5-1.5-3.5-.6-.6-1-1.4-1-2.3V2" />
    <path d="M8 14h8" />
  </svg>
);

export const GameIcon: React.FC<{ id: GameMode; size?: number; className?: string }> = ({ id, size = 16, className }) => {
  const props = { size, className };
  switch (id) {
    case 'wheel': return <Disc2 {...props} />;
    case 'fluid': return <Droplets {...props} />;
    case 'combo': return <Layers {...props} />;
    case 'dict': return <Pencil {...props} />;
    case 'fireworks': return <Sparkles {...props} />;
    case 'imposter': return <VenetianMask {...props} />;
    default: return <BottleIcon {...props} />;
  }
};
