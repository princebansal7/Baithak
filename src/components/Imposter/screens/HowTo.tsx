import React from 'react';
import { ArrowLeft, EyeOff, MessageCircle, Smartphone, Vote, Trophy, ShieldAlert } from 'lucide-react';
import { MODES } from '../copy';
import { POINTS } from '../engine/scoring';

const STEPS = [
  { icon: Smartphone, title: 'Pass the phone', body: 'Each player takes the phone alone, taps to see their secret word, then hides it and passes it on.' },
  { icon: EyeOff, title: 'Two words, one category', body: 'The crew all get the same word. The imposters all get a different but related word, like Cucumber and Zucchini.' },
  { icon: MessageCircle, title: 'Give one clue each', body: 'Go round the circle. Say one short clue about your word without saying it. Too vague looks suspicious; too exact helps the imposters.' },
  { icon: Vote, title: 'Vote someone out', body: 'Talk it over, then vote: either the group decides out loud, or everyone votes privately on the phone.' },
  { icon: Trophy, title: 'Win', body: 'The crew wins when every imposter is out. The imposters win when they equal the crew in number (or survive the set number of votes).' },
];

export const HowTo: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <div className="flex flex-col gap-5 max-w-3xl mx-auto">
    <button className="btn-ghost self-start !px-2" onClick={onBack}>
      <ArrowLeft size={17} /> Back
    </button>
    <div className="glass-card p-5 sm:p-7">
      <h2 className="panel-title !text-3xl">How to play</h2>
      <ol className="mt-5 flex flex-col gap-5">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="w-11 h-11 rounded-2xl bg-crimson-600 text-white flex items-center justify-center flex-shrink-0">
              <s.icon size={20} />
            </span>
            <span>
              <span className="block font-display text-xl pt-1 text-stone-900 dark:text-stone-50">{i + 1}. {s.title}</span>
              <span className="block text-stone-600 dark:text-stone-300 leading-relaxed">{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 rounded-2xl bg-[var(--raised)] p-4">
        <div className="font-semibold text-stone-900 dark:text-stone-50">Example</div>
        <p className="text-stone-600 dark:text-stone-300">
          Category Vegetables. The crew has <b>Cucumber</b>, the imposters have <b>Zucchini</b>. Clues like "green", "long" and "salad"
          fit both, so listen for the one that doesn't quite fit.
        </p>
      </div>
    </div>

    <div className="glass-card p-5 sm:p-7">
      <h2 className="panel-title !text-2xl">Game modes</h2>
      <ul className="mt-4 grid sm:grid-cols-2 gap-3">
        {MODES.map((m) => (
          <li key={m.id} className="rounded-2xl bg-[var(--raised)] p-4">
            <div className="font-display text-lg pt-1 text-stone-900 dark:text-stone-50">{m.name}</div>
            <div className="text-stone-600 dark:text-stone-300 text-[0.95rem] leading-snug">{m.detail}</div>
          </li>
        ))}
        <li className="rounded-2xl bg-[var(--raised)] p-4">
          <div className="font-display text-lg pt-1 text-stone-900 dark:text-stone-50">Your own words</div>
          <div className="text-stone-600 dark:text-stone-300 text-[0.95rem] leading-snug">
            The host types the two words. Works with any mode, but the host will know the words, so they should sit out or play fair.
          </div>
        </li>
      </ul>
    </div>

    <div className="glass-card p-5 sm:p-7">
      <h2 className="panel-title !text-2xl">Points</h2>
      <ul className="mt-3 text-stone-600 dark:text-stone-300 flex flex-col gap-1.5">
        <li><b className="text-stone-900 dark:text-stone-50">+{POINTS.win}</b> for everyone on the winning team, out or not</li>
        <li><b className="text-stone-900 dark:text-stone-50">+{POINTS.survive}</b> for an imposter still in the game at the end</li>
        <li><b className="text-stone-900 dark:text-stone-50">+{POINTS.spotted}</b> each time a crew member's private vote lands on an imposter</li>
        <li><b className="text-stone-900 dark:text-stone-50">+{POINTS.guess}</b> for each imposter when their last-chance guess at the crew's word is right</li>
      </ul>
      <p className="hint mt-3">Scores are kept in this browser only. Clearing site data resets them.</p>
    </div>

    <div className="glass-card p-5 sm:p-7 flex gap-4">
      <ShieldAlert size={22} className="text-mustard-600 flex-shrink-0 mt-1" />
      <div>
        <h2 className="panel-title !text-xl">About keeping secrets</h2>
        <p className="mt-2 text-stone-600 dark:text-stone-300 leading-relaxed">
          On one shared phone, secrecy is down to good manners: look away when it isn't your turn. The game hides each word the
          moment it's passed on, and again if you switch apps, but anyone peeking at the screen, or digging through the
          browser's storage, can still cheat.
        </p>
      </div>
    </div>
  </div>
);
