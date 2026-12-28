import React from 'react';
import { PointItem, POINTS } from '../engine/scoring';
import { Role } from '../engine/types';
import { Avatar, RoleBadge } from '../ui';

const ROWS: { when: string; crew: string; imposters: string }[] = [
  { when: 'A vote catches an imposter', crew: `+${POINTS.crewRound} each`, imposters: '–' },
  { when: 'A vote puts out a crew member, or nobody', crew: '–', imposters: `+${POINTS.imposterRound} each` },
  { when: 'Your secret vote lands on an imposter', crew: `+${POINTS.spotted}`, imposters: '–' },
  { when: 'Your team wins the game', crew: `+${POINTS.crewWin} each`, imposters: `+${POINTS.imposterWin} each` },
  { when: "Last guess at the crew's word is right", crew: '–', imposters: `+${POINTS.guess} each` },
];

/** The scoring rules as a small table: what happened, and what each side gets for it. */
export const PointsRules: React.FC = () => (
  <div>
    <table className="w-full text-left text-[0.95rem]">
      <thead>
        <tr className="text-sm text-stone-500 dark:text-stone-400">
          <th className="py-1.5 pr-2 font-semibold">When</th>
          <th className="py-1.5 px-2 font-semibold text-right text-mor-600 dark:text-mor-400">Crew</th>
          <th className="py-1.5 pl-2 font-semibold text-right text-crimson-600 dark:text-crimson-400">Imposters</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--border-color)]">
        {ROWS.map((r) => (
          <tr key={r.when} className="text-stone-700 dark:text-stone-200">
            <td className="py-2 pr-2 leading-snug">{r.when}</td>
            <td className="py-2 px-2 text-right font-bold whitespace-nowrap text-stone-900 dark:text-stone-50">{r.crew}</td>
            <td className="py-2 pl-2 text-right font-bold whitespace-nowrap text-stone-900 dark:text-stone-50">{r.imposters}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <p className="hint mt-2">
      Imposters earn double because they're outnumbered. Vote points go only to players still in the game. If the host ends the game early, points so far count and imposters not yet caught win.
    </p>
  </div>
);

export interface ScorecardEntry {
  key: string;
  name: string;
  role: Role;
  points: number;
  items: PointItem[];
  /** seat colour for the avatar */
  seat: number;
  /** a short status line, e.g. "Out in vote 2" */
  note?: string;
}

/** Each player's points for one game, with every point's reason on its own line. */
export const Scorecard: React.FC<{ rows: ScorecardEntry[] }> = ({ rows }) => (
  <ul className="flex flex-col divide-y divide-[var(--border-color)]">
    {rows.map((r) => (
      <li key={r.key} className="py-3">
        <div className="flex items-center gap-3">
          <Avatar name={r.name} index={r.seat} size={34} />
          <span className="flex-1 min-w-0">
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-stone-900 dark:text-stone-50 truncate">{r.name}</span>
              <RoleBadge role={r.role} />
            </span>
            {r.note && <span className="block text-sm text-stone-500 dark:text-stone-400">{r.note}</span>}
          </span>
          <span className={`font-display text-2xl tabular-nums ${r.points ? 'text-stone-900 dark:text-stone-50' : 'text-stone-400'}`}>+{r.points}</span>
        </div>
        <ul className="mt-1.5 ml-[2.875rem] flex flex-col gap-0.5 text-[0.95rem]">
          {r.items.length ? r.items.map((it, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 text-stone-600 dark:text-stone-300">
              <span className="leading-snug">{it.label}</span>
              <span className={`font-bold tabular-nums ${r.role === 'imposter' ? 'text-crimson-600 dark:text-crimson-400' : 'text-mor-600 dark:text-mor-400'}`}>+{it.points}</span>
            </li>
          )) : <li className="text-stone-400 dark:text-stone-500">No points this game</li>}
        </ul>
      </li>
    ))}
  </ul>
);
