import { aiCostLine, aiCostRm } from '../types';
import { ModelViewer } from '../components/ModelViewer';
import type { Hi3dTask, OwnCreation, TokenPrice, LlmUsage, OwnHi3d, Hi3dUsage } from '../types';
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
  /** What the user pays ILMU per million tokens, as typed. Kept in this browser. Left out, the fields are not shown. */
  tokenPrice?: TokenPrice; onTokenPrice?: (value: TokenPrice) => void;
  /** The user's own Hi3D account, if this browser signed in. Left out, the section is not shown. */
  own?: OwnHi3d | null; onDisconnect?: () => void;
  /** What the signed-in user made with Hi3D, read from Hi3D. Null while it is being asked for or when it could not be read. */
  creations?: OwnCreation[] | null; onViewCreation?: (task_id: string) => void;
  /** The creation the user asked to see, once Hi3D gave its file. */
  viewing?: Hi3dTask | null;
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
export function SettingsView({ server, balance, usage, creditPrice, onCreditPrice, saved, onRemoveSaved, ai = null, own, onDisconnect, creations, onViewCreation, viewing, tokenPrice, onTokenPrice }: SettingsProps) {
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

      {own !== undefined && (
        <section className="k-card" aria-label="Your Hi3D account">
          <h2 className="k-title">Your Hi3D account</h2>
          {own === null && <p className="k-muted" role="status">Asking the server…</p>}
          {own && !own.connected && (
            <>
              <p>Sign in at Hi3D to make 3D models with your own credits. Kitar3D never sees your password: Hi3D asks you, then lets this site quote, create and check jobs for you.</p>
              {own.message && <p role="alert">{own.message}</p>}
              <a className="k-button k-settings__connect" href="/api/hi3d/connect">Connect your Hi3D account</a>
              <p className="k-muted">You leave this page to sign in, so connect before you start an item. A design in progress is not kept.</p>
            </>
          )}
          {own?.connected && (
            <>
              <p><strong>Connected.</strong> {own.credits == null ? 'The balance could not be read.' : `Your balance: ${own.credits} credits.`} "Make it 3D" now spends from this account, and only after you approve the quoted price.</p>
              {own.message && <p className="k-muted">{own.message}</p>}
              <h3 className="k-settings__sub">What you have made with Hi3D</h3>
              {creations == null && <p className="k-muted">The list could not be read from Hi3D yet.</p>}
              {creations && creations.length === 0 && <p className="k-muted">Nothing yet.</p>}
              {creations && creations.length > 0 && (
                <table className="k-settings__table">
                  <caption>Read from your Hi3D account each time. Kitar3D keeps no copy.</caption>
                  <thead><tr><th scope="col">Made</th><th scope="col">What</th><th scope="col">State</th><th scope="col">Open</th></tr></thead>
                  <tbody>
                    {creations.map(c => (
                      <tr key={c.task_id}>
                        <td>{c.created_at ? c.created_at.slice(0, 16).replace('T', ' ') : 'not given'}</td><td>{c.kind}</td><td>{c.status}</td>
                        <td>
                          {c.can_view && onViewCreation && <button type="button" className="k-settings__disconnect" onClick={() => onViewCreation(c.task_id)} aria-label={`View here: ${c.kind} ${c.task_id.slice(0, 8)}`}>View here</button>}
                          {c.model_page && <> <a href={c.model_page} target="_blank" rel="noreferrer" aria-label={`On Hi3D: ${c.kind} ${c.task_id.slice(0, 8)}`}>On Hi3D</a></>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {viewing?.url && <ModelViewer src={viewing.url} title="Your Hi3D model" credit={`Hi3D job ${viewing.task_id}`} />}
              {viewing && !viewing.url && (
                <p role="alert">
                  {viewing.message ?? 'Hi3D gave no file for that job.'}
                  {viewing.model_page && <> <a href={viewing.model_page} target="_blank" rel="noreferrer">Open it on Hi3D</a></>}
                </p>
              )}
              <button type="button" className="k-settings__disconnect" onClick={onDisconnect}>Disconnect</button>
            </>
          )}
        </section>
      )}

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
        {tokenPrice && onTokenPrice && (
          <fieldset className="k-settings__tokens">
            <legend>What you pay ILMU (RM per one million tokens)</legend>
            <label className="k-settings__field"><span>Tokens in (RM per million)</span>
              <input type="number" inputMode="decimal" min="0" step="0.01" value={tokenPrice.input} onChange={e => onTokenPrice({ ...tokenPrice, input: e.target.value })} placeholder="not entered" /></label>
            <label className="k-settings__field"><span>Tokens out (RM per million)</span>
              <input type="number" inputMode="decimal" min="0" step="0.01" value={tokenPrice.output} onChange={e => onTokenPrice({ ...tokenPrice, output: e.target.value })} placeholder="not entered" /></label>
            <small>From your own ILMU plan or invoice. Kitar3D has no price list for ILMU and fills nothing in. Kept in this browser only.</small>
          </fieldset>
        )}
        {ai?.recorded && (
          <table className="k-settings__table">
            <caption>ILMU calls recorded by the server since {ai.recorded.since.slice(0, 10)}</caption>
            <thead><tr><th scope="col">Calls</th><th scope="col">Tokens in</th><th scope="col">Tokens out</th><th scope="col">Cost</th></tr></thead>
            <tbody><tr><td>{ai.recorded.calls}{ai.recorded.failed ? ` (${ai.recorded.failed} failed)` : ''}</td><td>{ai.recorded.prompt_tokens.toLocaleString('en-MY')}</td><td>{ai.recorded.completion_tokens.toLocaleString('en-MY')}</td>
              <td>{aiCostRm(ai, tokenPrice) === null ? 'enter both token prices' : `RM ${aiCostRm(ai, tokenPrice)!.toFixed(2)}`}</td></tr></tbody>
          </table>
        )}
        <p className="k-muted">{aiCostLine(ai, tokenPrice)}. It covers every product together, so it is not added to any one product's total below.</p>
      </section>

      {[...byProduct].filter(([name]) => name !== 'not linked to a product').map(([name]) => (
        <CostSheet key={name} priceSetOnPage creditPrice={creditPrice} product={name}
          jobs={(usage?.entries ?? []).filter(e => e.product === name).map(e => ({ step: e.kind === 'image' ? 'Picture' : e.kind === 'generate' ? '3D model' : e.kind, task_id: e.task_id, credits: Number(e.credits) || 0 }))}
          notRecorded={[aiCostLine(ai, tokenPrice)]} />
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
