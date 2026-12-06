import type { Worth, Handover } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './VerdictCard.css';

export const TIER: Record<Worth['tier'], string> = { diy_repair: 'Fix it yourself', shop_repair: 'Take it to a shop', not_worth_fixing: 'Not worth fixing', cannot_decide: 'Cannot decide yet' };

/** The verdict of the 50% rule. The headline and every line of working are printed as the backend wrote them. */
export function VerdictCard({ worth, handover, onUpcycle }: { worth: Worth; handover?: Handover | null; onUpcycle?: (handover: Handover) => void }) {
  return (
    <article className={`k-verdict k-card k-verdict--${worth.tier}`} aria-label="Verdict">
      <header className="k-verdict__head">
        <span className="k-stamp k-verdict__stamp">{TIER[worth.tier]}</span>
        <DecisionBadge kind="code" />
      </header>
      <p className="k-verdict__headline">{worth.headline}</p>
      <div className="k-verdict__meter" role="img" aria-label={worth.ratio_pct == null ? 'No ratio: a cost is missing.' : `Repair cost is ${worth.ratio_pct}% of a new unit. The line is ${worth.threshold * 100}%.`}>
        <span className="k-verdict__ratio">{worth.ratio_pct == null ? '—' : `${worth.ratio_pct}%`}</span>
        <span className="k-verdict__of">of a new unit · line at {worth.threshold * 100}%</span>
      </div>
      {worth.working.length > 0 && (
        <section>
          <h3 className="k-verdict__sub">Working</h3>
          <ol className="k-verdict__working">{worth.working.map(w => <li key={w}>{w}</li>)}</ol>
        </section>
      )}
      {worth.missing.length > 0 && (
        <section className="k-verdict__missing">
          <h3 className="k-verdict__sub">Missing</h3>
          <ul>{worth.missing.map(m => <li key={m}>{m}</li>)}</ul>
        </section>
      )}
      {handover && (
        <footer className="k-verdict__foot">
          <p className="k-muted">Electrical parts go to a scrap buyer or an e-waste centre. The safe parts can be upcycled.</p>
          <button type="button" className="k-button" onClick={() => onUpcycle?.(handover)}>Upcycle the safe parts</button>
        </footer>
      )}
    </article>
  );
}
