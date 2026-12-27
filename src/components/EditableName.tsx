import React, { useEffect, useRef, useState } from 'react';

/**
 * A player's name that turns into a text box on double-click (or double-tap).
 * Enter or clicking away saves, Escape cancels. `validate` can reject a name with a message.
 * Pass `editing`/`onEditingChange` to open it from elsewhere (a pencil button, say).
 */
const EditableName: React.FC<{
  value: string;
  onRename: (name: string) => void;
  validate?: (name: string) => string | null;
  onError?: (message: string | null) => void;
  maxLength?: number;
  className?: string;
  inputClassName?: string;
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
}> = ({ value, onRename, validate, onError, maxLength = 24, className = '', inputClassName = '', editing: controlled, onEditingChange }) => {
  const [own, setOwn] = useState(false);
  const editing = controlled ?? own;
  const setEditing = (v: boolean) => (onEditingChange ? onEditingChange(v) : setOwn(v));
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) return;
    setDraft(value);
    requestAnimationFrame(() => inputRef.current?.select());
  }, [editing, value]);

  const commit = () => {
    const name = draft.trim().replace(/\s+/g, ' ');
    if (!name || name === value) {
      onError?.(null);
      return setEditing(false);
    }
    const err = validate?.(name) ?? null;
    onError?.(err);
    if (err) return;
    onRename(name);
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        maxLength={maxLength}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          if (e.key === 'Escape') { onError?.(null); setEditing(false); }
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label={`Rename ${value}`}
        className={`field !min-h-[36px] !py-0 !border-crimson-600 !bg-[var(--paper)] ${inputClassName}`}
      />
    );
  }
  return (
    <span
      className={`cursor-text select-none ${className}`}
      onDoubleClick={() => setEditing(true)}
      title="Double-click to rename"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'F2') setEditing(true); }}
      aria-label={`${value}. Double-click or press Enter to rename`}
    >
      {value}
    </span>
  );
};

export default EditableName;
