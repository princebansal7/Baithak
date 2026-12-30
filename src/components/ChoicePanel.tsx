import React, { useState, useRef, useCallback } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Import, Target } from 'lucide-react';
import { Choice } from '../types';
import { generateId } from '../utils/id';
import { getColorForIndex } from '../constants/colors';
import ChoiceItem from './ChoiceItem';
import BulkImportModal from './BulkImportModal';
import { ParsedChoice } from '../utils/parseChoices';

interface ChoicePanelProps {
  choices: Choice[];
  onChange: (choices: Choice[]) => void;
}

const ChoicePanel: React.FC<ChoicePanelProps> = ({ choices, onChange }) => {
  const [inputValue, setInputValue] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const addChoice = useCallback(
    (label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const newChoice: Choice = {
        id: generateId(),
        label: trimmed,
        color: getColorForIndex(choices.length),
      };
      onChange([...choices, newChoice]);
    },
    [choices, onChange]
  );

  const handleAdd = () => {
    addChoice(inputValue);
    setInputValue('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleAdd();
  };

  const updateChoice = useCallback(
    (id: string, label: string, description: string) => {
      onChange(
        choices.map((c) =>
          c.id === id ? { ...c, label, description: description || undefined } : c
        )
      );
    },
    [choices, onChange]
  );

  const deleteChoice = useCallback(
    (id: string) => {
      onChange(choices.filter((c) => c.id !== id));
    },
    [choices, onChange]
  );

  const clearAll = () => {
    onChange([]);
    setConfirmClear(false);
  };

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (over && active.id !== over.id) {
        const oldIdx = choices.findIndex((c) => c.id === active.id);
        const newIdx = choices.findIndex((c) => c.id === over.id);
        onChange(arrayMove(choices, oldIdx, newIdx));
      }
    },
    [choices, onChange]
  );

  const handleBulkImport = useCallback(
    (items: ParsedChoice[], mode: 'append' | 'replace') => {
      const newChoices: Choice[] = items.map(({ label, description }, i) => ({
        id: generateId(),
        label,
        ...(description ? { description } : {}),
        color: getColorForIndex(mode === 'append' ? choices.length + i : i),
      }));
      onChange(mode === 'replace' ? newChoices : [...choices, ...newChoices]);
    },
    [choices, onChange]
  );

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Input + actions row */}
        <div className="flex gap-2 items-center mb-4">
          <input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add a choice"
            maxLength={60}
            className="field flex-1"
            aria-label="New choice"
          />

          {/* Bulk import */}
          <button
            onClick={() => setShowBulk(true)}
            className="icon-btn flex-shrink-0 !w-11 !h-11"
            title="Paste a list"
            aria-label="Bulk import choices"
          >
            <Import size={15} />
          </button>

          {/* Clear-all */}
          <AnimatePresence mode="wait">
            {choices.length > 0 && !confirmClear && (
              <motion.button
                key="trash-btn"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.15 }}
                onClick={() => setConfirmClear(true)}
                className="icon-btn flex-shrink-0 !w-11 !h-11 hover:!text-red-600"
                title="Clear all"
                aria-label="Clear all choices"
              >
                <Trash2 size={15} />
              </motion.button>
            )}
            {confirmClear && (
              <motion.div
                key="confirm-row"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="flex-shrink-0 flex items-center gap-1 bg-red-50 dark:bg-red-500/15 rounded-xl px-2 py-1.5"
              >
                <span className="text-xs font-semibold text-red-600 dark:text-red-400 whitespace-nowrap">
                  Clear {choices.length}?
                </span>
                <button
                  onClick={clearAll}
                  className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors"
                  aria-label="Confirm clear all"
                >
                  Yes
                </button>
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-2 py-1 rounded-lg text-stone-600 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-white/10 text-xs font-semibold transition-colors"
                  aria-label="Cancel"
                >
                  No
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Add */}
          <button
            onClick={handleAdd}
            disabled={!inputValue.trim()}
            className="btn-primary flex-shrink-0 !w-11 !px-0"
            aria-label="Add choice"
          >
            <Plus size={18} />
          </button>
        </div>

        {choices.length > 0 && (
          <p className="-mt-2 mb-3 text-sm text-stone-500 dark:text-stone-400">
            Double-click a choice to add a description that shows when it wins.
          </p>
        )}

        {/* Sortable list */}
        <div
          className="flex-1 overflow-y-auto overflow-x-hidden space-y-0.5 pr-1 min-h-0"
          style={{ scrollbarWidth: 'thin' }}
        >
          {choices.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-center gap-2">
              <Target size={28} className="text-stone-300 dark:text-stone-600" />
              <p className="hint">The wheel is empty. Add a choice above, or paste a whole list.</p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
              modifiers={[restrictToVerticalAxis]}
            >
              <SortableContext items={choices.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                <AnimatePresence initial={false}>
                  {choices.map((choice, index) => (
                    <motion.div
                      key={choice.id}
                      initial={{ opacity: 0, height: 0, scale: 0.95 }}
                      animate={{ opacity: 1, height: 'auto', scale: 1 }}
                      exit={{ opacity: 0, height: 0, scale: 0.9 }}
                      transition={{ duration: 0.18 }}
                    >
                      <ChoiceItem
                        choice={choice}
                        index={index}
                        onUpdate={updateChoice}
                        onDelete={deleteChoice}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      {showBulk && (
        <BulkImportModal onImport={handleBulkImport} onClose={() => setShowBulk(false)} />
      )}
    </>
  );
};

export default ChoicePanel;
