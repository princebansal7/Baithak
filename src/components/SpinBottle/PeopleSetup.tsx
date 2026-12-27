import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Users, Pencil } from 'lucide-react';
import { generateId } from '../../utils/id';
import { getColorForIndex } from '../../constants/colors';
import { DEFAULT_PLAYER_COUNT, defaultNames, resizeNames } from '../../constants/players';
import PlayerCount from '../PlayerCount';
import EditableName from '../EditableName';

export interface Player {
  id: string;
  name: string;
  color: string;
}

export const MIN_BOTTLE_PLAYERS = 2;
export const MAX_BOTTLE_PLAYERS = 20;

/** Players named from the shared default list, in order. */
export const defaultBottlePlayers = (n: number = DEFAULT_PLAYER_COUNT): Player[] =>
  defaultNames(n).map((name, i) => ({ id: generateId(), name, color: getColorForIndex(i) }));

interface PeopleSetupProps {
  players: Player[];
  onChange: (players: Player[]) => void;
}

const PeopleSetup: React.FC<PeopleSetupProps> = ({ players, onChange }) => {
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  const rename = (id: string, name: string) => onChange(players.map((p) => (p.id === id ? { ...p, name } : p)));

  // Keeps everyone already on the list (and their renames); adds the next default names or drops from the end.
  const setCount = (n: number) => {
    const names = resizeNames(players.map((p) => p.name), n);
    onChange(names.map((name, i) => players[i] ?? { id: generateId(), name, color: getColorForIndex(i) }));
  };

  return (
    <div className="flex flex-col h-full gap-3">
      <PlayerCount value={players.length} min={MIN_BOTTLE_PLAYERS} max={MAX_BOTTLE_PLAYERS} onChange={setCount} hint="Double-click a name to rename." />

      {/* Add input */}
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
          placeholder="Add a name (optional)"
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
            <p className="hint">No one here yet. Pick how many players above.</p>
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
                onDoubleClick={() => setEditingId(player.id)}
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0"
                  style={{ backgroundColor: player.color }}
                >
                  {player.name[0]?.toUpperCase()}
                </span>

                <EditableName
                  value={player.name}
                  onRename={(name) => rename(player.id, name)}
                  maxLength={20}
                  editing={editingId === player.id}
                  onEditingChange={(on) => setEditingId(on ? player.id : null)}
                  className="flex-1 min-w-0 font-medium text-stone-800 dark:text-stone-100 truncate"
                  inputClassName="flex-1"
                />

                <button
                  onClick={() => setEditingId(player.id)}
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
