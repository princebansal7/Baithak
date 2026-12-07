import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2 } from 'lucide-react';
import { SpinResult } from '../types';

interface SpinHistoryProps {
  history: SpinResult[];
  onClear: () => void;
}

const formatTime = (ts: number) => {
  const d = new Date(ts);
  const now = new Date();
  const diff = (now.getTime() - ts) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const SpinHistory: React.FC<SpinHistoryProps> = ({ history, onClear }) => {
  if (history.length === 0) {
    return <p className="hint text-center py-10">Spin the wheel and each result shows up here.</p>;
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between mb-2">
        <span className="hint">{history.length} spin{history.length !== 1 ? 's' : ''}, newest first</span>
        <button onClick={onClear} className="btn-ghost !min-h-[34px] !px-2.5 !text-sm">
          <Trash2 size={14} /> Clear history
        </button>
      </div>
      <ol className="flex-1 overflow-y-auto min-h-0 -mx-1 px-1">
        <AnimatePresence initial={false}>
          {[...history].reverse().map((result) => (
            <motion.li
              key={result.id}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 py-2.5 border-b border-[var(--border-color)] last:border-0"
            >
              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: result.choice.color }} />
              <span className="flex-1 font-medium text-stone-800 dark:text-stone-100 truncate">{result.choice.label}</span>
              <span className="text-sm text-stone-500 dark:text-stone-400 flex-shrink-0 tabular-nums">{formatTime(result.timestamp)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </div>
  );
};

export default SpinHistory;
