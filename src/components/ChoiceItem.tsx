import React, { useState, useRef, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pencil, Trash2, Check, X } from 'lucide-react';
import { Choice } from '../types';

interface ChoiceItemProps {
  choice: Choice;
  index: number;
  onUpdate: (id: string, label: string, description: string) => void;
  onDelete: (id: string) => void;
}

const ChoiceItem: React.FC<ChoiceItemProps> = ({ choice, index, onUpdate, onDelete }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(choice.label);
  const [draftDesc, setDraftDesc] = useState(choice.description ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: choice.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : 'auto',
  };

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const commitEdit = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      onUpdate(choice.id, trimmed, draftDesc.trim());
    } else {
      setDraft(choice.label);
      setDraftDesc(choice.description ?? '');
    }
    setIsEditing(false);
  };

  const cancelEdit = () => {
    setDraft(choice.label);
    setDraftDesc(choice.description ?? '');
    setIsEditing(false);
  };

  return (
    <div
      ref={setNodeRef}
      style={style as React.CSSProperties}
      className={`group flex gap-2 px-2 py-2 rounded-xl transition-colors duration-150
        ${isEditing ? 'items-start bg-[var(--raised)]' : 'items-center'}
        ${isDragging ? 'bg-[var(--paper)] shadow-lg ring-1 ring-[var(--border-color)]' : 'hover:bg-[var(--raised)]'}`}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className={`flex-shrink-0 cursor-grab active:cursor-grabbing text-stone-300 dark:text-stone-600 group-hover:text-stone-500 dark:group-hover:text-stone-400 transition-colors touch-none p-0.5 rounded ${isEditing ? 'mt-2' : ''}`}
        aria-label="Drag to reorder"
        tabIndex={-1}
      >
        <GripVertical size={15} />
      </button>

      {/* Color dot */}
      <span
        className={`flex-shrink-0 w-3.5 h-3.5 rounded-full ${isEditing ? 'mt-3' : ''}`}
        style={{ backgroundColor: choice.color }}
        aria-hidden="true"
      />

      {/* Index */}
      <span className={`flex-shrink-0 text-sm text-stone-400 dark:text-stone-500 w-5 text-right tabular-nums ${isEditing ? 'mt-2' : ''}`}>
        {index + 1}
      </span>

      {/* Label + description / edit inputs */}
      {isEditing ? (
        <div className="flex-1 flex flex-col gap-1.5 min-w-0">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') cancelEdit();
            }}
            maxLength={60}
            placeholder="Choice name"
            className="field !min-h-[38px] !bg-[var(--paper)] !border-crimson-600"
            aria-label={`Edit choice ${index + 1}`}
          />
          <input
            value={draftDesc}
            onChange={(e) => setDraftDesc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitEdit();
              if (e.key === 'Escape') cancelEdit();
            }}
            maxLength={140}
            placeholder="Description, shown when this choice wins (optional)"
            className="field !min-h-[38px] !text-sm !bg-[var(--paper)]"
            aria-label={`Edit description for choice ${index + 1}`}
          />
        </div>
      ) : (
        <div
          className="flex-1 min-w-0 cursor-pointer"
          onDoubleClick={() => setIsEditing(true)}
        >
          <span
            className="block font-medium text-stone-800 dark:text-stone-100 truncate"
            title={choice.label}
          >
            {choice.label}
          </span>
          {choice.description && (
            <span
              className="block text-sm text-stone-500 dark:text-stone-400 truncate"
              title={choice.description}
            >
              {choice.description}
            </span>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className={`flex-shrink-0 flex items-center gap-1 ${isEditing ? 'mt-0.5' : ''}`}>
        {isEditing ? (
          <>
            <button
              onClick={commitEdit}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-500/20 transition-all"
              aria-label="Save"
            >
              <Check size={13} />
            </button>
            <button
              onClick={cancelEdit}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-white/10 transition-all"
              aria-label="Cancel"
            >
              <X size={13} />
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setIsEditing(true)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-600 dark:text-stone-400 hover:text-crimson-600 dark:hover:text-crimson-400 hover:bg-stone-200 dark:hover:bg-white/10 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-150"
              aria-label={`Edit ${choice.label}`}
            >
              <Pencil size={12} />
            </button>
            <button
              onClick={() => onDelete(choice.id)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-600 dark:text-stone-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-all duration-150"
              aria-label={`Delete ${choice.label}`}
            >
              <Trash2 size={12} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default ChoiceItem;
