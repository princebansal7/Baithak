import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, X } from 'lucide-react';
import { Choice } from '../types';

interface EdgeCaseModalProps {
  primary: Choice | null;
  adjacent: Choice | null;
  onSelect: (choice: Choice) => void;
  onClose: () => void;
}

const EdgeCaseModal: React.FC<EdgeCaseModalProps> = ({ primary, adjacent, onSelect, onClose }) => {
  if (!primary || !adjacent) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        style={{ background: 'rgba(17,15,46,0.72)' }}
      >
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="relative w-full max-w-sm rounded-3xl p-6"
          style={{
            background: 'var(--paper)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 24px 60px -16px var(--shadow-color)',
          }}
          role="dialog"
          aria-modal="true"
        >
          <button
            onClick={onClose}
            className="icon-btn absolute top-3 right-3"
            aria-label="Close"
          >
            <X size={14} />
          </button>

          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-14 h-14 rounded-full bg-mustard-500 flex items-center justify-center" style={{ boxShadow: '0 3px 0 #a8680a' }}>
              <HelpCircle size={28} className="text-stone-900" strokeWidth={2.5} />
            </div>

            <div>
              <h3 className="font-display text-2xl text-stone-900 dark:text-white">Too close to call</h3>
              <p className="text-stone-500 dark:text-stone-400 mt-1">
                The wheel stopped right on the line between two choices. Which one counts?
              </p>
            </div>

            <div className="flex flex-col gap-3 w-full mt-2">
              {[primary, adjacent].map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => onSelect(choice)}
                  className="w-full px-5 py-4 rounded-2xl font-semibold text-white text-lg transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                  style={{ background: choice.color, boxShadow: '0 3px 0 rgba(26,23,64,0.3)' }}
                >
                  {choice.label}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default EdgeCaseModal;
