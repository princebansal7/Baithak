import React, { useCallback, useState } from 'react';
import ReactDOM from 'react-dom';
import { Choice } from './types';
import { useWheel } from './useWheel';
import SpinWheel from './SpinWheel';
import ChoicePanel from './ChoicePanel';
import SpinHistory from './SpinHistory';
import StatisticsPanel from './StatisticsPanel';
import ResultModal from './ResultModal';
import EdgeCaseModal from './EdgeCaseModal';

/** Spin Wheel: the wheel, a side panel (choices, history, stats) and the result popups. */
const WheelGame: React.FC<{ soundEnabled: boolean; isDark: boolean }> = ({ soundEnabled, isDark }) => {
  const { choices, setChoices, history, setHistory, recordResult } = useWheel();
  const [tab, setTab] = useState<'choices' | 'history' | 'stats'>('choices');
  const [winner, setWinner] = useState<Choice | null>(null);
  // a spin that stops on a line between two choices: the group picks one
  const [edge, setEdge] = useState<{ primary: Choice; adjacent: Choice } | null>(null);

  const handleSpinComplete = useCallback(
    (win: Choice, near: { near: boolean; adjacentIndex: number }) => {
      if (near.near && near.adjacentIndex >= 0) {
        setEdge({ primary: win, adjacent: choices[near.adjacentIndex] });
      } else {
        recordResult(win);
        setWinner(win);
      }
    },
    [choices, recordResult]
  );

  const handleEdgeSelect = useCallback(
    (choice: Choice) => {
      setEdge(null);
      recordResult(choice);
      setWinner(choice);
    },
    [recordResult]
  );

  return (
    <>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <div className="glass-card p-4 sm:p-8">
          <div className="w-full mx-auto" style={{ maxWidth: 560 }}>
            <SpinWheel choices={choices} onSpinComplete={handleSpinComplete} soundEnabled={soundEnabled} isDark={isDark} />
          </div>
        </div>

        {/* Side panel: Choices / History / Stats */}
        <aside className="glass-card flex flex-col overflow-hidden lg:sticky lg:top-20" style={{ height: 'clamp(420px, calc(100vh - 7rem), 760px)' }}>
          <div className="p-3 pb-0">
            <div className="seg w-full" role="tablist" aria-label="Wheel panel">
              {([['choices', `Choices (${choices.length})`], ['history', 'History'], ['stats', 'Stats']] as const).map(([id, label]) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className="seg-item">
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 min-h-0 flex flex-col p-4">
            {tab === 'choices' && <ChoicePanel choices={choices} onChange={setChoices} />}
            {tab === 'history' && <SpinHistory history={history} onClear={() => setHistory([])} />}
            {tab === 'stats' && <StatisticsPanel history={history} />}
          </div>
        </aside>
      </div>

      {/* Rendered at the page root so they cover the header, as before */}
      {ReactDOM.createPortal(
        <>
          {edge && (
            <EdgeCaseModal primary={edge.primary} adjacent={edge.adjacent} onSelect={handleEdgeSelect} onClose={() => setEdge(null)} />
          )}
          <ResultModal winner={winner} onClose={() => setWinner(null)} />
        </>,
        document.body
      )}
    </>
  );
};

export default WheelGame;
