import { useCallback, useEffect } from 'react';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { generateId } from '../../utils/id';
import { DEFAULT_PARTY_CHOICES, isOldDefaultWheel } from './presets';
import { Choice, SpinResult } from './types';

/** The wheel's saved choices and spin history. Spin Wheel and Combo share them. */
export function useWheel() {
  const [choices, setChoices] = useLocalStorage<Choice[]>('stw-choices', DEFAULT_PARTY_CHOICES);
  const [history, setHistory] = useLocalStorage<SpinResult[]>('stw-history', []);

  // A wheel still on the old untouched defaults moves to the new ones; edited wheels are kept.
  useEffect(() => {
    if (isOldDefaultWheel(choices)) setChoices(DEFAULT_PARTY_CHOICES);
  }, []);

  const recordResult = useCallback(
    (choice: Choice) => {
      const result: SpinResult = { id: generateId(), choice, timestamp: Date.now() };
      setHistory((prev) => [...prev.slice(-99), result]);
    },
    [setHistory]
  );

  return { choices, setChoices, history, setHistory, recordResult };
}
