import type { Aspect, AspectResult, Part } from '../types';
import { words } from '../types';
import { SafetyGate, type GateKind } from '../components/SafetyGate';
import { OptionCard } from '../components/OptionCard';
import { PartsTray } from '../components/PartsTray';
import { PartsSheet } from '../components/PartsSheet';
import { RecipeCard } from '../components/RecipeCard';
import { WhatIfPanel } from '../components/WhatIfPanel';
import { EndScenes, type EndScenesData } from '../components/EndScenes';
import { RuleLog } from '../components/RuleLog';
import './pages.css';

const TABS: { aspect: Aspect; label: string }[] = [
  { aspect: 'sell_parts', label: 'Sell the parts' },
  { aspect: 'upcycle', label: 'Upcycle' },
  { aspect: 'recycle', label: 'Licensed recovery' },
  { aspect: 'end_of_life', label: 'What if it were burned?' },
];

export type WrittenOffProps = {
  /** The burned and dumped 3D illustrations, shown with the what-if figures. */
  ends?: EndScenesData | null;
  category: string; aspect: Aspect; result: AspectResult | null; busy?: boolean; error?: string | null;
  onAspect: (aspect: Aspect) => void; onConfirm: (kind: GateKind) => void; onReset: () => void;
};

/** A device that is written off: two options, the leftover route, and the what-if. Repair is not offered. */
export function WrittenOffView({ category, aspect, result, busy = false, error, onAspect, onConfirm, onReset, ends = null }: WrittenOffProps) {
  const s = result?.suggestion;
  const option = result?.overview?.options.find(o => o.option === aspect);
  const offered = new Set((s?.parts ?? []).map(p => p.part));
  const refused = result?.hook_log.find(l => l.rule === 'doNotOpenParts' && l.decision === 'rewrite')?.reason;
  return (
    <div className="k-page">
      <div className="k-page__main">
        <div className="k-page__item k-card">
          <div>
            <span className="k-page__kicker">Written-off item · repair is not offered</span>
            <p className="k-page__itemname">{category}</p>
          </div>
          <button type="button" className="k-page__reset" onClick={onReset}>Start over</button>
        </div>
        <nav aria-label="Options">
          <ul className="k-page__tabs">
            {TABS.map(t => <li key={t.aspect}><button type="button" aria-pressed={aspect === t.aspect} disabled={busy} onClick={() => onAspect(t.aspect)}>{t.label}</button></li>)}
          </ul>
        </nav>
        {error && <p className="k-page__error" role="alert">{error}</p>}
        {!result && !error && <p className="k-card k-muted" aria-live="polite">Working it out…</p>}
        {result && s && (
          <>
            {result.model.high_voltage && <SafetyGate kind="high_voltage" detail={s.summary} />}
            {!result.model.high_voltage && <p className="k-page__summary">{s.summary}</p>}
            {(s.needs_confirm ?? []).includes('data_wiped') && <SafetyGate kind="data_wiped" onConfirm={onConfirm} />}
            {option && <OptionCard option={option} note={result.overview?.comparison_note} />}
            {aspect === 'sell_parts' && !result.model.high_voltage && <PartsTray title="Parts that can be removed" parts={result.model.links.filter(l => offered.has(l.name)) as Part[]} emptyText="No part is offered." />}
            {aspect === 'upcycle' && (s.recipes ?? []).map(r => <RecipeCard key={r.id} recipe={r} />)}
            {aspect === 'upcycle' && refused && <p className="k-page__refused" role="note">{refused}</p>}
            {aspect === 'recycle' && s.routes && (
              <section className="k-card" aria-label="Recovery routes">
                <h2 className="k-title">Where each part goes</h2>
                <dl className="k-page__routes">
                  {s.routes.map(r => <div key={r.route}><dt>{words(r.route)} · {r.mass_kg} kg</dt><dd>{r.parts.map(words).join(', ')}</dd></div>)}
                </dl>
              </section>
            )}
            {aspect === 'end_of_life' && s.numbers && <WhatIfPanel numbers={s.numbers} hazards={s.hazards ?? []} notes={s.notes} />}
            {aspect === 'end_of_life' && ends && <EndScenes data={ends} />}
            {s.procedure && (
              <section className="k-card" aria-label="Government disposal procedure">
                <h2 className="k-title">Government disposal procedure (AM 2.7)</h2>
                <p className="k-muted">Methods the procedure lists. Quoted, not interpreted: confirm with your asset officer.</p>
                <ul className="k-page__methods">{s.procedure.methods.map(m => <li key={m} lang="ms">{m}</li>)}</ul>
                <p lang="ms">Para {s.procedure.deadline.para}: “{s.procedure.deadline.text}”</p>
                <p className="k-muted">Forms: {Object.entries(s.procedure.forms).map(([k, v]) => `${k} (${v})`).join(', ')}</p>
              </section>
            )}
            {aspect !== 'end_of_life' && (s.notes ?? []).length > 0 && (
              <section className="k-card" aria-label="Notes with sources">
                <h2 className="k-title">Notes</h2>
                <ul className="k-page__notes">{(s.notes ?? []).map(n => <li key={n.text}>{n.text}{n.source && <span className="k-muted"> Source: {n.source}</span>}</li>)}</ul>
              </section>
            )}
            {s.links.length > 0 && (
              <section className="k-card" aria-label="Links">
                <h2 className="k-title">Where to go next</h2>
                <ul className="k-page__links">{s.links.map(l => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.label}</a></li>)}</ul>
                <p className="k-muted">Search links built by code. Kitar3D has not checked any listing.</p>
              </section>
            )}
          </>
        )}
      </div>
      <aside className="k-page__side">
        {result && <PartsSheet title={`${result.model.category} · parts`} parts={result.model.links} />}
        {result && <RuleLog entries={result.hook_log} />}
      </aside>
    </div>
  );
}
