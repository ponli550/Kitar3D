import { useId, useState } from 'react';
import type { PriceChanges, Worth, WorthWhatIf } from '../types';
import { TIER } from './VerdictCard';
import { DecisionBadge } from './DecisionBadge';
import './PriceWhatIf.css';

type Field = keyof PriceChanges;
const FIELDS: { key: Field; label: string }[] = [
  { key: 'new_price_rm', label: 'Price of a new one (RM)' },
  { key: 'part_cost_rm', label: 'Cost of the part (RM)' },
  { key: 'labour_rm', label: 'Shop labour (RM)' },
];
const text = (v: number | undefined) => (v === undefined ? '' : String(v));
const num = (s: string) => { const n = Number(s); return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : undefined; };

/**
 * "What if the prices were different?" The fields start at the sourced prices behind the verdict. The server runs the
 * same 50% rule on the typed prices; the verdict above never changes, and the answer here is marked as a what-if.
 */
export function PriceWhatIf({ worth, result = null, onTry, busy = false }: { worth: Worth; result?: WorthWhatIf | null; onTry: (changes: PriceChanges) => void; busy?: boolean }) {
  const id = useId();
  const sourced: Record<Field, number | undefined> = { new_price_rm: worth.inputs?.new_price_rm?.value, part_cost_rm: worth.inputs?.part_cost_rm?.value, labour_rm: worth.inputs?.labour_rm?.value };
  const start = { new_price_rm: text(sourced.new_price_rm), part_cost_rm: text(sourced.part_cost_rm), labour_rm: text(sourced.labour_rm) };
  const [typed, setTyped] = useState<Record<Field, string>>(start);
  const changes: PriceChanges = {};
  for (const { key } of FIELDS) { const v = num(typed[key]); if (v !== undefined && v !== sourced[key]) changes[key] = v; }
  const changed = Object.keys(changes).length > 0;
  const presets: { name: string; set: Partial<Record<Field, string>> }[] = [
    ...(sourced.part_cost_rm !== undefined ? [{ name: 'Part at half the price', set: { part_cost_rm: text(sourced.part_cost_rm / 2) } }] : []),
    ...(sourced.new_price_rm !== undefined ? [{ name: 'New one costs double', set: { new_price_rm: text(sourced.new_price_rm * 2) } }] : []),
  ];
  return (
    <section className="k-priceif k-card" aria-label="What if the prices were different">
      <header className="k-priceif__head">
        <h2 className="k-title">What if the prices were different?</h2>
        <DecisionBadge kind="code" />
      </header>
      <p className="k-muted">Found a cheaper part, or a different price for a new one? Change a number and the same 50% rule is worked out again. The verdict above stays as it is: it uses sourced prices only.</p>
      <form className="k-priceif__form" onSubmit={e => { e.preventDefault(); if (changed && !busy) onTry(changes); }}>
        <div className="k-priceif__presets" role="group" aria-label="Ready-made changes">
          {presets.map(p => <button key={p.name} type="button" className="k-priceif__preset" disabled={busy} onClick={() => setTyped({ ...start, ...p.set })}>{p.name}</button>)}
          <button type="button" className="k-priceif__preset" disabled={busy} onClick={() => setTyped(start)}>Back to the sourced prices</button>
        </div>
        <div className="k-priceif__fields">
          {FIELDS.map(f => (
            <label key={f.key} htmlFor={`${id}-${f.key}`} className="k-priceif__field">
              <span>{f.label}</span>
              <input id={`${id}-${f.key}`} type="number" inputMode="decimal" min="0" step="0.01" value={typed[f.key]} disabled={busy} placeholder="no sourced price" onChange={e => setTyped(t => ({ ...t, [f.key]: e.target.value }))} />
              <small>{sourced[f.key] === undefined ? 'No sourced price.' : `Sourced: RM${sourced[f.key]}`}</small>
            </label>
          ))}
        </div>
        <div className="k-priceif__foot">
          <p className="k-muted">{changed ? 'Only the numbers you changed are sent.' : 'Change a number first.'}</p>
          <button type="submit" className="k-button" disabled={!changed || busy}>{busy ? 'Working…' : 'Work it out again'}</button>
        </div>
      </form>
      {result && (
        <div className={`k-priceif__result k-priceif__result--${result.changed.tier}`} role="status">
          <p className="k-stamp k-priceif__banner">What if · your numbers, not sourced prices</p>
          <p className="k-priceif__tier">{TIER[result.changed.tier]}</p>
          <p className="k-priceif__headline">{result.changed.headline}</p>
          <p>{result.verdict_changes ? `With these prices the verdict would change from "${TIER[result.base.tier]}" to "${TIER[result.changed.tier]}".` : `With these prices the verdict would still be "${TIER[result.base.tier]}".`}</p>
          <ol className="k-priceif__working">{result.changed.working.map(w => <li key={w}>{w}</li>)}</ol>
        </div>
      )}
    </section>
  );
}
