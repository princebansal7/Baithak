import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trophy } from 'lucide-react';
import { Choice } from '../types';
import Confetti from './Confetti';

interface ResultModalProps {
  winner: Choice | null;
  onClose: () => void;
}

const ResultModal: React.FC<ResultModalProps> = ({ winner, onClose }) => {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <AnimatePresence>
      {winner && (
        <>
          <Confetti />

          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex items-center justify-center p-4"
            style={{ background: 'rgba(17,15,46,0.72)' }}
            onClick={onClose}
          >
            {/* Modal */}
            <motion.div
              key="modal"
              initial={{ opacity: 0, scale: 0.5, y: 40, rotate: -3 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: -20 }}
              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-3xl overflow-hidden"
              style={{
                background: 'var(--paper)',
                border: '1px solid var(--border-color)',
                boxShadow: '0 24px 60px -16px var(--shadow-color)',
              }}
              role="dialog"
              aria-modal="true"
              aria-label={`Winner: ${winner.label}`}
            >
              {/* Marquee stripe */}
              <div className="dhurrie h-4 w-full" />

              {/* Close */}
              <button
                onClick={onClose}
                className="icon-btn absolute top-6 right-3 z-10"
                aria-label="Close result"
              >
                <X size={16} />
              </button>

              <div className="p-8 pt-7 flex flex-col items-center text-center gap-5">
                {/* Trophy badge */}
                <motion.div
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.2, type: 'spring', stiffness: 500, damping: 20 }}
                  className="w-16 h-16 rounded-full flex items-center justify-center bg-mustard-500"
                  style={{ boxShadow: '0 3px 0 #a8680a' }}
                >
                  <Trophy size={30} className="text-stone-900" strokeWidth={2.25} />
                </motion.div>

                <div className="space-y-3 w-full">
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="text-stone-500 dark:text-stone-400"
                  >
                    The wheel chose
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.4, type: 'spring', stiffness: 300 }}
                    className="px-6 py-5 rounded-2xl"
                    style={{ background: winner.color, boxShadow: '0 3px 0 rgba(26,23,64,0.3)' }}
                  >
                    <h2 className="font-display text-3xl text-white leading-tight break-words">
                      {winner.label}
                    </h2>
                  </motion.div>

                  {winner.description && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.52 }}
                      className="mt-1 px-2"
                    >
                      <p className="text-lg text-stone-700 dark:text-stone-200 leading-relaxed">
                        {winner.description}
                      </p>
                    </motion.div>
                  )}
                </div>

                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  onClick={onClose}
                  className="btn-primary w-full !min-h-[48px]"
                >
                  Done
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ResultModal;
