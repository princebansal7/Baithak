import React from 'react';
import { Minus, Plus, Users } from 'lucide-react';

/** "How many players?" with − / + buttons. Shared by every game that has players. */
const PlayerCount: React.FC<{
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  hint?: string;
}> = ({ value, min, max, onChange, hint = 'Names fill in automatically. Rename anyone if you like.' }) => (
  <div className="flex items-center gap-3">
    <span className="w-10 h-10 rounded-xl bg-crimson-600 text-white flex items-center justify-center flex-shrink-0" aria-hidden>
      <Users size={19} />
    </span>
    <span className="flex-1 min-w-0">
      <span className="block font-semibold text-stone-900 dark:text-stone-50 leading-tight">How many players?</span>
      <span className="block text-sm text-stone-500 dark:text-stone-400 leading-snug">{hint}</span>
    </span>
    <span className="flex items-center gap-1 flex-shrink-0">
      <button
        className="icon-btn !w-11 !h-11 bg-[var(--raised)] disabled:opacity-40"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="One player fewer"
      >
        <Minus size={16} />
      </button>
      <span className="w-10 text-center font-display text-2xl pt-1 tabular-nums text-stone-900 dark:text-stone-50" aria-live="polite" aria-label={`${value} players`}>
        {value}
      </span>
      <button
        className="icon-btn !w-11 !h-11 bg-[var(--raised)] disabled:opacity-40"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="One more player"
      >
        <Plus size={16} />
      </button>
    </span>
  </div>
);

export default PlayerCount;
