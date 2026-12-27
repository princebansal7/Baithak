import React, { useRef, useState } from 'react';
import { ArrowLeft, Download, Plus, Trash2, Upload } from 'lucide-react';
import { exportCustomPairs, importCustomPairs, makeCustomPair, validateCustomPair } from '../engine/words';
import { WordPair } from '../engine/types';

interface Props {
  pairs: WordPair[];
  setPairs: (fn: (p: WordPair[]) => WordPair[]) => void;
  makeId: () => string;
  onBack: () => void;
}

export const WordManager: React.FC<Props> = ({ pairs, setPairs, makeId, onBack }) => {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [hint, setHint] = useState('');
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [shown, setShown] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const add = () => {
    const err = validateCustomPair(a, b, pairs);
    if (err) return setMsg({ text: err, error: true });
    setPairs((ps) => [...ps, makeCustomPair(a, b, hint, makeId())]);
    setA(''); setB(''); setHint('');
    setMsg({ text: 'Saved.', error: false });
  };

  const exportFile = () => {
    const blob = new Blob([exportCustomPairs(pairs)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'imposter-words.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_000_000) return setMsg({ text: 'That file is too big.', error: true });
    const r = importCustomPairs(await file.text(), pairs, makeId);
    if (r.error) return setMsg({ text: r.error, error: true });
    setPairs((ps) => [...ps, ...r.added]);
    setMsg({ text: `Imported ${r.added.length} pair${r.added.length === 1 ? '' : 's'}${r.skipped ? `, skipped ${r.skipped} (duplicates or invalid)` : ''}.`, error: r.added.length === 0 });
  };

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-4">
      <button className="btn-ghost self-start !px-2" onClick={onBack}><ArrowLeft size={17} /> Back</button>
      <div className="glass-card p-5 sm:p-7">
        <h2 className="panel-title !text-3xl">My words</h2>
        <p className="hint mt-1">Pairs you save here appear as the "My words" category in setup. Pick two related words, like Stapler and Paper Clip.</p>
        <div className="grid sm:grid-cols-2 gap-3 mt-5">
          <input className="field" placeholder="Word A" value={a} maxLength={40} onChange={(e) => { setA(e.target.value); setMsg(null); }} aria-label="Word A" />
          <input className="field" placeholder="Word B" value={b} maxLength={40} onChange={(e) => { setB(e.target.value); setMsg(null); }} aria-label="Word B" onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input className="field sm:col-span-2" placeholder="Hint for imposters (optional)" value={hint} maxLength={60} onChange={(e) => setHint(e.target.value)} aria-label="Hint" />
        </div>
        <div className="flex items-center gap-3 mt-3">
          <button className="btn-primary" onClick={add} disabled={!a.trim() || !b.trim()}><Plus size={17} /> Save pair</button>
          <span className={`text-sm ${msg?.error ? 'text-red-600 dark:text-red-400' : 'text-mor-600 dark:text-mor-400'}`} role="status">{msg?.text}</span>
        </div>
      </div>

      <div className="glass-card p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 className="panel-title !text-xl">{pairs.length} saved pair{pairs.length === 1 ? '' : 's'}</h3>
          <div className="flex gap-2">
            <button className="btn-secondary !min-h-[40px] !text-sm" onClick={() => fileRef.current?.click()}><Upload size={15} /> Import</button>
            <button className="btn-secondary !min-h-[40px] !text-sm" onClick={exportFile} disabled={!pairs.length}><Download size={15} /> Export</button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>
        {pairs.length > 0 && (
          <>
            <p className="hint mt-2">The words are hidden in case players are nearby.</p>
            <button className="btn-ghost !min-h-[38px] !px-2 mt-1" onClick={() => setShown((s) => !s)}>{shown ? 'Hide words' : 'Show words'}</button>
            <ul className="mt-2 divide-y divide-[var(--border-color)]">
              {pairs.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <span className="flex-1 min-w-0 text-stone-900 dark:text-stone-50">
                    {shown ? <><b>{p.wordA}</b> / <b>{p.wordB}</b>{p.hint && <span className="text-sm text-stone-500 dark:text-stone-400"> · {p.hint}</span>}</> : <span className="tracking-widest text-stone-400">••••• / •••••</span>}
                  </span>
                  <button className="icon-btn hover:!text-red-600" onClick={() => setPairs((ps) => ps.filter((x) => x.id !== p.id))} aria-label="Delete pair"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="hint mt-4">Import accepts a JSON list like <code>{'[{"wordA":"Tea","wordB":"Coffee","hint":"Hot drinks"}]'}</code>.</p>
      </div>
    </div>
  );
};
