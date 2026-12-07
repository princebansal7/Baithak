import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Users, Pencil } from 'lucide-react';
import { generateId } from '../../utils/id';
import { getColorForIndex } from '../../constants/colors';

export interface Player {
  id: string;
  name: string;
  color: string;
}

const NAMES_POOL = ['Prince', 'Ujjwal', 'Prashant', 'Mona', 'Geeky', 'Radhika', 'Sangeeta', 'Orro', 'Vikrant', 'Shraddha'];

const QUICK_PRESETS = [
  NAMES_POOL,
];

const QUICK_COUNTS = [2, 4, 5, 7, 10];

interface PeopleSetupProps {
  players: Player[];
  onChange: (players: Player[]) => void;
}

const PeopleSetup: React.FC<PeopleSetupProps> = ({ players, onChange }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');

  const addPlayer = (name?: string) => {
    const label = (name ?? input).trim();
    if (!label) return;
    const p: Player = {
      id: generateId(),
      name: label,
      color: getColorForIndex(players.length),
    };
    onChange([...players, p]);
    setInput('');
    inputRef.current?.focus();
  };

  const removePlayer = (id: string) => onChange(players.filter((p) => p.id !== id));

  const startEdit = (player: Player) => {
    setEditingId(player.id);
    setEditingValue(player.name);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const trimmed = editingValue.trim();
    if (trimmed) {
      onChange(players.map((p) => (p.id === editingId ? { ...p, name: trimmed } : p)));
    }
    setEditingId(null);
  };

  const setCount = (n: number) => {
    const shuffled = [...NAMES_POOL].sort(() => Math.random() - 0.5);
    const newPlayers: Player[] = Array.from({ length: n }, (_, i) => ({
      id: generateId(),
      name: i < NAMES_POOL.length ? shuffled[i] : `Player ${i + 1}`,
      color: getColorForIndex(i),
    }));
    onChange(newPlayers);
  };

  const loadPreset = (names: string[]) =>
    onChange(
      names.map((name, i) => ({
        id: generateId(),
        name,
        color: getColorForIndex(i),
      }))
    );

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Quick count picker */}
      <div>
        <p className="hint mb-1.5">Fill with sample names</p>
        <div className="seg w-full">
          {QUICK_COUNTS.map((n) => (
            <button
              key={n}
              onClick={() => setCount(n)}
              aria-checked={players.length === n}
              className="seg-item !px-0"
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Preset names */}
      <div>
        <p className="hint mb-1.5">Our usual group</p>
        <div className="flex flex-col gap-1.5">
          {QUICK_PRESETS.map((preset, i) => (
            <button
              key={i}
              onClick={() => loadPreset(preset)}
              className="text-left px-3.5 py-2.5 rounded-xl bg-[var(--raised)] hover:text-stone-900 dark:hover:text-white text-sm text-stone-600 dark:text-stone-300 transition-colors truncate"
            >
              {preset.join(', ')}
            </button>
          ))}
        </div>
      </div>

      {/* Add input */}
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
          placeholder="Add a player"
          maxLength={20}
          className="field flex-1"
          aria-label="Player name"
        />
        <button
          onClick={() => addPlayer()}
          disabled={!input.trim()}
          className="btn-primary flex-shrink-0 !w-11 !px-0"
          aria-label="Add player"
        >
          <Plus size={16} />
        </button>
      </div>

      {/* Player list */}
      <div
        className="flex-1 overflow-y-auto space-y-0.5 min-h-0"
        style={{ scrollbarWidth: 'thin' }}
      >
        {players.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-24 text-center gap-1.5">
            <Users size={24} className="text-stone-300 dark:text-stone-600" />
            <p className="hint">No one here yet. Add a name above.</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {players.map((player) => (
              <motion.div
                key={player.id}
                initial={{ opacity: 0, x: -10, height: 0 }}
                animate={{ opacity: 1, x: 0, height: 'auto' }}
                exit={{ opacity: 0, x: 10, height: 0 }}
                transition={{ duration: 0.15 }}
                className="group flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[var(--raised)] transition-colors"
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                  style={{ backgroundColor: player.color }}
                >
                  {player.name[0]?.toUpperCase()}
                </span>

                {editingId === player.id ? (
                  <input
                    autoFocus
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); commitEdit(); }
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    maxLength={20}
                    className="field flex-1 !min-h-[36px] !bg-[var(--paper)] !border-crimson-600"
                  />
                ) : (
                  <span
                    className="flex-1 font-medium text-stone-800 dark:text-stone-100 truncate cursor-text"
                    onClick={() => startEdit(player)}
                    title="Click to rename"
                  >
                    {player.name}
                  </span>
                )}

                                <button
                  onClick={() => startEdit(player)}
                  className="icon-btn !w-8 !h-8 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-all"
                  aria-label="Rename player"
                >
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => removePlayer(player.id)}
                  aria-label={`Remove ${player.name}`}
                  className="icon-btn !w-8 !h-8 hover:!text-red-600 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-all"
                >
                  <Trash2 size={14} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};

export default PeopleSetup;
