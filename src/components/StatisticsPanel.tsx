import React from 'react';
import { motion } from 'framer-motion';
import { SpinResult } from '../types';

interface StatisticsPanelProps {
  history: SpinResult[];
}

const StatisticsPanel: React.FC<StatisticsPanelProps> = ({ history }) => {
  const freq: Record<string, { label: string; count: number; color: string }> = {};
  for (const r of history) {
    if (!freq[r.choice.id]) {
      freq[r.choice.id] = { label: r.choice.label, count: 0, color: r.choice.color };
    }
    freq[r.choice.id].count++;
  }

  const sorted = Object.values(freq).sort((a, b) => b.count - a.count);
  const maxCount = sorted[0]?.count ?? 1;

  if (sorted.length === 0) {
    return <p className="hint text-center py-10">Spin a few times to see which choices come up most.</p>;
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <p className="hint mb-3">How often each choice has won, across {history.length} spin{history.length !== 1 ? 's' : ''}</p>
      <div className="flex-1 overflow-y-auto min-h-0 space-y-3 pr-1">
        {sorted.map((item, i) => (
          <div key={item.label + i}>
            <div className="flex justify-between items-baseline gap-3 mb-1">
              <span className="font-medium text-stone-800 dark:text-stone-100 truncate">{item.label}</span>
              <span className="text-sm text-stone-500 dark:text-stone-400 tabular-nums flex-shrink-0">
                {item.count} ({Math.round((item.count / history.length) * 100)}%)
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--raised)] overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(item.count / maxCount) * 100}%` }}
                transition={{ duration: 0.5, delay: i * 0.04 }}
                className="h-full rounded-full"
                style={{ backgroundColor: item.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StatisticsPanel;
