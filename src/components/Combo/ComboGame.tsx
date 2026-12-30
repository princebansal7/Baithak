import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowRight, RotateCcw, Check } from 'lucide-react';
import { Choice } from '../Wheel/types';
import SpinBottleGame from '../SpinBottle/SpinBottleGame';
import { Player } from '../SpinBottle/PeopleSetup';
import SpinWheel from '../Wheel/SpinWheel';
import EdgeCaseModal from '../Wheel/EdgeCaseModal';
import Confetti from '../Confetti';
import { useWheel } from '../Wheel/useWheel';

interface ComboGameProps {
  soundEnabled: boolean;
  isDark: boolean;
}

type Step = 'bottle' | 'wheel' | 'result';

const ComboGame: React.FC<ComboGameProps> = ({ soundEnabled, isDark }) => {
  // the wheel's choices and history, shared with Spin Wheel
  const { choices, recordResult: onRecordResult } = useWheel();
  const [step, setStep] = useState<Step>('bottle');
  const [currentPlayer, setCurrentPlayer] = useState<Player | null>(null);
  const [currentChoice, setCurrentChoice] = useState<Choice | null>(null);

  const [showEdgeCase, setShowEdgeCase] = useState(false);
  const [edgePrimary, setEdgePrimary] = useState<Choice | null>(null);
  const [edgeAdjacent, setEdgeAdjacent] = useState<Choice | null>(null);

  const advanceTimerRef = useRef<number>();
  useEffect(() => () => window.clearTimeout(advanceTimerRef.current), []);

  const handleBottleWinner = useCallback((player: Player) => {
    setCurrentPlayer(player);
    window.clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = window.setTimeout(() => setStep('wheel'), 1600);
  }, []);

  const goToWheelNow = useCallback(() => {
    window.clearTimeout(advanceTimerRef.current);
    setStep('wheel');
  }, []);

  const finalizeChoice = useCallback(
    (choice: Choice) => {
      onRecordResult(choice);
      setCurrentChoice(choice);
      setStep('result');
    },
    [onRecordResult]
  );

  const handleWheelSpinComplete = useCallback(
    (winner: Choice, edge: { near: boolean; adjacentIndex: number }) => {
      if (edge.near && edge.adjacentIndex >= 0) {
        setEdgePrimary(winner);
        setEdgeAdjacent(choices[edge.adjacentIndex]);
        setShowEdgeCase(true);
      } else {
        finalizeChoice(winner);
      }
    },
    [choices, finalizeChoice]
  );

  const handleEdgeSelect = useCallback(
    (choice: Choice) => {
      setShowEdgeCase(false);
      setEdgePrimary(null);
      setEdgeAdjacent(null);
      finalizeChoice(choice);
    },
    [finalizeChoice]
  );

  const nextTurn = useCallback(() => {
    setCurrentPlayer(null);
    setCurrentChoice(null);
    setStep('bottle');
  }, []);

  const steps = [
    { id: 'bottle', label: 'Who’s up', done: step !== 'bottle', detail: currentPlayer?.name },
    { id: 'wheel', label: 'What they do', done: step === 'result', detail: currentChoice?.label },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Progress: two real steps, so they're numbered */}
      <ol className="grid grid-cols-2 gap-2 max-w-xl w-full mx-auto select-none" aria-label="Round progress">
        {steps.map((st, i) => {
          const active = step === st.id || (st.id === 'wheel' && step === 'result');
          return (
            <li
              key={st.id}
              aria-current={step === st.id ? 'step' : undefined}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl ${active ? 'bg-[var(--paper)] ring-1 ring-[var(--border-color)] shadow-[0_2px_0_var(--border-color)]' : 'opacity-60'}`}
            >
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${st.done ? 'bg-mor-600 text-white' : active ? 'bg-crimson-600 text-white' : 'bg-[var(--raised)] text-stone-500'}`}>
                {st.done ? <Check size={15} /> : i + 1}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block font-semibold text-stone-900 dark:text-stone-100">{st.label}</span>
                {st.done && st.detail && <span className="block text-sm text-stone-500 dark:text-stone-400 truncate">{st.detail}</span>}
              </span>
            </li>
          );
        })}
      </ol>

      {step === 'bottle' && (
        <div className="w-full flex flex-col items-center gap-4">
          <SpinBottleGame soundEnabled={soundEnabled} isDark={isDark} onWinner={handleBottleWinner} />
          {currentPlayer && (
            <button onClick={goToWheelNow} className="btn-primary !min-h-[50px] !px-6">
              Spin the wheel for {currentPlayer.name} <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}

      {step === 'wheel' && currentPlayer && (
        <div className="glass-card p-4 sm:p-8 w-full max-w-[680px] mx-auto flex flex-col items-center gap-4">
          <p className="text-lg text-stone-600 dark:text-stone-300">
            Spinning a challenge for <span className="font-display text-2xl" style={{ color: currentPlayer.color }}>{currentPlayer.name}</span>
          </p>
          <div className="w-full" style={{ maxWidth: 560 }}>
            <SpinWheel
              choices={choices}
              onSpinComplete={handleWheelSpinComplete}
              soundEnabled={soundEnabled}
              isDark={isDark}
            />
          </div>
        </div>
      )}

      {step === 'result' && currentPlayer && currentChoice && (
        <>
          <Confetti />
          <div className="glass-card w-full max-w-md mx-auto overflow-hidden">
            <div className="dhurrie h-4" />
            <div className="p-7 flex flex-col items-center text-center gap-5">
              <span
                className="w-16 h-16 rounded-full flex items-center justify-center font-display text-2xl pt-1 text-white"
                style={{ background: currentPlayer.color, boxShadow: '0 3px 0 rgba(26,23,64,0.3)' }}
              >
                {currentPlayer.name[0]?.toUpperCase()}
              </span>
              <div className="space-y-3 w-full">
                <p className="text-stone-500 dark:text-stone-400">{currentPlayer.name}’s challenge</p>
                <div className="px-6 py-5 rounded-2xl" style={{ background: currentChoice.color, boxShadow: '0 3px 0 rgba(26,23,64,0.3)' }}>
                  <h2 className="font-display text-3xl text-white leading-tight break-words">{currentChoice.label}</h2>
                </div>
                {currentChoice.description && (
                  <p className="text-lg text-stone-700 dark:text-stone-200 leading-relaxed px-2">{currentChoice.description}</p>
                )}
              </div>
              <button onClick={nextTurn} className="btn-primary w-full !min-h-[50px]">
                <RotateCcw size={16} /> Next turn
              </button>
            </div>
          </div>
        </>
      )}

      {showEdgeCase && edgePrimary && edgeAdjacent && (
        <EdgeCaseModal
          primary={edgePrimary}
          adjacent={edgeAdjacent}
          onSelect={handleEdgeSelect}
          onClose={() => { setShowEdgeCase(false); setEdgePrimary(null); setEdgeAdjacent(null); }}
        />
      )}
    </div>
  );
};

export default ComboGame;
