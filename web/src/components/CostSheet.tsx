import { useState } from 'react';
import './CostSheet.css';

export type CostJob = { step: string; task_id: string; credits: number };
type Material = { id: number; name: string; rm: string };

const money = (n: number) => `RM ${n.toFixed(2)}`;
const amount = (s: string) => { const n = Number(s); return s.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null; };

/**
 * What one product has cost so far, so the maker knows the price to sell above.
 * Credits come from the usage record. The price of a credit and the bought materials are typed in by the maker:
 * Kitar3D has no source for either, so it never fills them in. Costs it cannot see are listed, not counted as zero.
 */
export function CostSheet({ product, jobs, notRecorded = [], creditPrice = '', priceSetOnPage = false }: { product: string; jobs: CostJob[]; notRecorded?: string[]; /** The price saved in Settings, used as the starting value. */ creditPrice?: string; /** The page already has the credit price field, so the sheet uses that price and shows no field of its own. */ priceSetOnPage?: boolean }) {
  const [typed, setRate] = useState(creditPrice);
  const rate = priceSetOnPage ? creditPrice : typed;
  const [materials, setMaterials] = useState<Material[]>([]);
  const [nextId, setNextId] = useState(1);
  const credits = jobs.reduce((a, j) => a + j.credits, 0);
  const perCredit = amount(rate);
  const creditsRm = perCredit === null ? null : credits * perCredit;
  const priced = materials.filter(m => amount(m.rm) !== null);
  const materialsRm = priced.reduce((a, m) => a + (amount(m.rm) ?? 0), 0);
  const unpriced = materials.length - priced.length;
  const missing = [...(credits > 0 && creditsRm === null ? [`${credits} Hi3D credits (no price per credit entered)`] : []), ...(unpriced ? [`${unpriced} material${unpriced > 1 ? 's' : ''} with no price`] : []), ...notRecorded];
  const floor = (creditsRm ?? 0) + materialsRm;
  const edit = (id: number, patch: Partial<Material>) => setMaterials(ms => ms.map(m => (m.id === id ? { ...m, ...patch } : m)));

  return (
    <section className="k-cost" aria-label={`Cost so far: ${product}`}>
      <header className="k-cost__head">
        <p className="k-cost__kicker">Cost so far</p>
        <h3 className="k-cost__title">{product}</h3>
      </header>

      <table className="k-cost__table">
        <caption>Paid Hi3D jobs, from the usage record</caption>
        <thead><tr><th scope="col">Step</th><th scope="col">Job</th><th scope="col" className="k-cost__num">Credits</th></tr></thead>
        <tbody>
          {jobs.length === 0 && <tr><td colSpan={3}>No paid job recorded for this product yet.</td></tr>}
          {jobs.map(j => <tr key={j.task_id}><td>{j.step}</td><td className="k-cost__id">{j.task_id}</td><td className="k-cost__num">{j.credits}</td></tr>)}
        </tbody>
        {jobs.length > 0 && <tfoot><tr><th scope="row" colSpan={2}>Total</th><td className="k-cost__num">{credits}</td></tr></tfoot>}
      </table>

      {!priceSetOnPage && (
        <label className="k-cost__field">
          <span>What you paid for one Hi3D credit (RM)</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={rate} onChange={e => setRate(e.target.value)} placeholder="not entered" />
          <small>From your own Hi3D receipt: amount paid divided by credits bought. Kitar3D does not know this.</small>
        </label>
      )}

      <fieldset className="k-cost__materials">
        <legend>Things you bought for it</legend>
        {materials.length === 0 && <p className="k-cost__empty">Nothing added. Parts taken from the device cost nothing.</p>}
        {materials.map((m, i) => (
          <div key={m.id} className="k-cost__row">
            <label><span>Item {i + 1}</span><input type="text" value={m.name} onChange={e => edit(m.id, { name: e.target.value })} placeholder="e.g. string" /></label>
            <label><span>Price (RM)</span><input type="number" inputMode="decimal" min="0" step="0.01" value={m.rm} onChange={e => edit(m.id, { rm: e.target.value })} /></label>
            <button type="button" className="k-cost__remove" onClick={() => setMaterials(ms => ms.filter(x => x.id !== m.id))} aria-label={`Remove item ${i + 1}`}>Remove</button>
          </div>
        ))}
        <button type="button" className="k-cost__add" onClick={() => { setMaterials(ms => [...ms, { id: nextId, name: '', rm: '' }]); setNextId(n => n + 1); }}>Add an item</button>
      </fieldset>

      <div className="k-cost__floor" role="status">
        <p className="k-cost__label">{missing.length ? 'Costs counted so far' : 'Cost to cover'}</p>
        <p className="k-cost__figure">{missing.length ? `at least ${money(floor)}` : money(floor)}</p>
        <p>Sell above this to get your money back. Your own time is not counted.</p>
        {missing.length > 0 && (
          <>
            <p className="k-cost__label">Not counted</p>
            <ul>{missing.map(m => <li key={m}>{m}</li>)}</ul>
          </>
        )}
      </div>
    </section>
  );
}
