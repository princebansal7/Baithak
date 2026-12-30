import React, { useState } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Import, AlertCircle } from 'lucide-react';
import { parseChoiceLines, ParsedChoice } from '../utils/parseChoices';

interface BulkImportModalProps {
  onImport: (choices: ParsedChoice[], mode: 'append' | 'replace') => void;
  onClose: () => void;
}

const BulkImportModal: React.FC<BulkImportModalProps> = ({ onImport, onClose }) => {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'replace' | 'append'>('append');

  const parsed = parseChoiceLines(text);
  const described = parsed.filter((c) => c.description).length;

  const handleImport = () => {
    if (parsed.length === 0) return;
    onImport(parsed, mode);
    onClose();
  };

  return ReactDOM.createPortal(
    <AnimatePresence>
      <motion.div
        key="bulk-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
        style={{ background: 'rgba(17,15,46,0.72)' }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <motion.div
          key="bulk-modal"
          initial={{ scale: 0.92, opacity: 0, y: 16 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 16 }}
          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl p-6"
          style={{
            background: 'var(--paper)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 24px 60px -16px var(--shadow-color)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Bulk import choices"
        >
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-mustard-500 flex items-center justify-center">
                <Import size={20} className="text-stone-900" />
              </div>
              <div>
                <h3 className="font-display text-xl leading-none text-stone-900 dark:text-white">Paste a list</h3>
                <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">One choice per line. A description is optional: add it after a colon.</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="icon-btn"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Pizza\nBiryani\nHot Seat: Answer every question for a minute\nCharades: Act out a movie, no talking'}
            className="field h-40 !py-3 resize-none"
            aria-label="Paste choices, one per line, with an optional description after a colon"
          />

          <div className="flex items-center gap-2 mt-3 min-h-[20px]">
            {parsed.length > 0 ? (
              <span className="text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                {parsed.length} choice{parsed.length !== 1 ? 's' : ''} found{described > 0 && `, ${described} with a description`}
              </span>
            ) : text.length > 0 ? (
              <span className="text-sm text-crimson-600 dark:text-crimson-400 flex items-center gap-1">
                <AlertCircle size={13} /> Only blank lines so far. Put one choice on each line.
              </span>
            ) : null}
          </div>

          {/* Mode selector — small segmented control, visually distinct from action buttons */}
          <div className="mt-4">
            <div className="seg w-full" role="radiogroup" aria-label="Add or replace">
              {(['append', 'replace'] as const).map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className="seg-item"
                >
                  {m === 'append' ? 'Add to the wheel' : 'Replace the wheel'}
                </button>
              ))}
            </div>
          </div>

          {/* Action buttons — taller with icons so they're clearly the confirm/dismiss row */}
          <div className="flex gap-3 mt-4">
            <button
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              onClick={handleImport}
              disabled={parsed.length === 0}
              className="btn-primary flex-1"
            >
              <Check size={15} />
              {parsed.length > 0 ? `Add ${parsed.length} choice${parsed.length !== 1 ? 's' : ''}` : 'Add choices'}
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
};

export default BulkImportModal;
