import { aiCostLine } from '../types';
import type { LlmUsage, Hi3dUsage } from '../types';
import { ConnectorGuide } from '../components/ConnectorGuide';
import { CostSheet } from '../components/CostSheet';
import { SavedRecipes, type SavedRecipe } from '../components/SavedRecipes';
import './Settings.css';

export type SettingsProps = {
  server: { llm: string; hi3d: boolean } | 'down' | null;
  balance: { credits: number; spent_this_run: number; cap_this_run: number } | null;
  usage: Hi3dUsage | null;
  /** ILMU calls and tokens the server recorded. */
  ai?: LlmUsage | null;
  /** What the maker paid for one Hi3D credit, in RM, as typed. Kept in this browser. */
  creditPrice: string; onCreditPrice: (value: string) => void;
  /** Recipes kept in this browser. */
  saved: SavedRecipe[]; onRemoveSaved: (id: string) => void;
};

// Shown so the plan is visible. None of these can be switched on from this page yet.
const LATER = [
  { name: 'Another AI model for the diagnosis', note: 'Kitar3D runs on ILMU. Choosing a different model is not built.' },
  { name: 'Kitar3D as a connector', note: 'Letting an AI assistant run Kitar3D steps for you is planned, not built. The guide above covers Hi3D only.' },
  { name: 'Accounts', note: 'There is no sign-in. Settings and saved recipes stay in this browser.' },
];

/** What Kitar3D is running on and what it has spent. Everything shown is read from the server; the only thing saved here is the credit price. */
export function SettingsView({ server, balance, usage, creditPrice, onCreditPrice, saved, onRemoveSaved, ai = null }: SettingsProps) {
  const up = server && server !== 'down' ? server : null;
  const byProduct = new Map<string, { jobs: number; credits: number }>();
  for (const e of usage?.entries ?? []) {
    const k = e.product ?? 'not linked to a product';
    const row = byProduct.get(k) ?? { jobs: 0, credits: 0 };
    row.jobs += 1; row.credits += Number(e.credits) || 0; byProduct.set(k, row);
  }
  const price = Number(creditPrice);
  const priced = creditPrice.trim() !== '' && Number.isFinite(price) && price >= 0;
  return (
    <div className="k-settings">
      <h1 className="k-title">Settings</h1>

      <section className="k-card" aria-label="AI services">
        <h2 className="k-title">AI services in use</h2>
        {server === 'down' && <p role="alert">The server is not reachable, so its services cannot be read.</p>}
        {server === null && <p className="k-muted" role="status">Asking the server…</p>}
        {up && (
          <dl className="k-settings__list">
            <div><dt>Diagnosis and questions</dt><dd>{up.llm === 'mock' ? 'Stand-in answers (the server has no ILMU key)' : up.llm === 'ilmu' ? 'ILMU' : up.llm}</dd></div>
            <div><dt>Picture to 3D model</dt><dd>{up.hi3d ? 'Hi3D, connected' : 'Hi3D, not connected on this server'}</dd></div>
            <div><dt>Hi3D balance on this server</dt><dd>{balance ? `${balance.credits} credits · ${balance.spent_this_run} of at most ${balance.cap_this_run} spent since the server started` : 'Could not be read'}</dd></div>
          </dl>
        )}
        <p className="k-muted">These are set on the server. They cannot be changed from this page.</p>
      </section>

      <section className="k-card" aria-label="Costs">
        <h2 className="k-title">Costs</h2>
        <label className="k-settings__field">
          <span>What you paid for one Hi3D credit (RM)</span>
          <input type="number" inputMode="decimal" min="0" step="0.01" value={creditPrice} onChange={e => onCreditPrice(e.target.value)} placeholder="not entered" />
          <small>From your own Hi3D receipt: amount paid divided by credits bought. It is used on every cost sheet and kept in this browser only.</small>
        </label>
        <table className="k-settings__table">
          <caption>Paid Hi3D jobs by product, from the usage record</caption>
          <thead><tr><th scope="col">Product</th><th scope="col">Jobs</th><th scope="col">Credits</th><th scope="col">Cost</th></tr></thead>
          <tbody>
            {usage === null && <tr><td colSpan={4}>The usage record could not be read.</td></tr>}
            {usage && byProduct.size === 0 && <tr><td colSpan={4}>No paid job recorded yet.</td></tr>}
            {[...byProduct].map(([name, r]) => <tr key={name}><td>{name}</td><td>{r.jobs}</td><td>{r.credits}</td><td>{priced ? `RM ${(r.credits * price).toFixed(2)}` : 'enter the credit price'}</td></tr>)}
          </tbody>
          {usage && byProduct.size > 0 && <tfoot><tr><th scope="row">Total</th><td>{usage.totals.jobs}</td><td>{usage.totals.credits}</td><td>{priced ? `RM ${(usage.totals.credits * price).toFixed(2)}` : '—'}</td></tr></tfoot>}
        </table>
        <p className="k-muted">{aiCostLine(ai)}. It is not in any ringgit figure on this page.</p>
      </section>

      {[...byProduct].filter(([name]) => name !== 'not linked to a product').map(([name]) => (
        <CostSheet key={name} priceSetOnPage creditPrice={creditPrice} product={name}
          jobs={(usage?.entries ?? []).filter(e => e.product === name).map(e => ({ step: e.kind === 'image' ? 'Picture' : e.kind === 'generate' ? '3D model' : e.kind, task_id: e.task_id, credits: Number(e.credits) || 0 }))}
          notRecorded={[aiCostLine(ai)]} />
      ))}

      <SavedRecipes recipes={saved} onRemove={onRemoveSaved} />

      <ConnectorGuide recorded={(usage?.entries ?? []).map(e => ({ step: e.kind === 'image' ? 'Picture' : e.kind === 'generate' ? '3D model' : e.kind, task_id: e.task_id, credits: Number(e.credits) || 0 }))} />

      <section className="k-card" aria-label="Not available yet">
        <h2 className="k-title">Not available yet</h2>
        <ul className="k-settings__later">
          {LATER.map(l => <li key={l.name}><strong>{l.name}</strong><span>{l.note}</span><button type="button" disabled>Not built</button></li>)}
        </ul>
      </section>
    </div>
  );
}
