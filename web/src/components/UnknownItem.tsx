import type { Analysis } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './UnknownItem.css';

/**
 * An item Kitar3D has no parts file for. It still gets an answer: what the AI saw, and the steps that are safe for any
 * e-waste. No parts, masses or prices are shown, because there is no sourced file to take them from.
 */
export function UnknownItem({ analysis, onReset }: { analysis: Analysis; onReset: () => void }) {
  const u = analysis.unknown;
  const name = analysis.item.category && analysis.item.category !== 'unknown' ? analysis.item.category : null;
  const pct = analysis.item.confidence == null ? null : Math.round(analysis.item.confidence * 100);
  const damage = analysis.item.visible_damage ?? [];
  return (
    <article className="k-unknown k-card" aria-label="Item not in the library">
      <header className="k-unknown__head">
        <div>
          <p className="k-unknown__kicker">Not in the parts library yet</p>
          <h2 className="k-unknown__title">{name ?? 'Item not recognised'}</h2>
        </div>
        <button type="button" className="k-unknown__reset" onClick={onReset}>Start over</button>
      </header>
      <section className="k-unknown__seen" aria-label="What the AI saw">
        <DecisionBadge kind="ai" />
        <p>{name ? `The AI reads this as: ${name}${pct == null ? '' : ` (${pct}% sure)`}.` : 'The AI could not tell what this is. A clearer photo, or the name of the item in the description, helps.'}</p>
        {damage.length > 0 && <p>Damage it noted: {damage.join(', ')}.</p>}
        {analysis.item.notes && <p className="k-muted">{analysis.item.notes}</p>}
      </section>
      {u && (
        <>
          <p>Kitar3D has checked parts files for: {u.known.join(', ')}. For anything else it gives no repair verdict, parts list or price, because it will not guess them. These steps hold for any e-waste:</p>
          <section aria-label="What to do">
            <div className="k-unknown__sub"><h3>What to do with it</h3><DecisionBadge kind="code" /></div>
            <ol className="k-unknown__steps">
              {u.steps.map(s => <li key={s.title}><strong>{s.title}.</strong> {s.text}</li>)}
            </ol>
            <p className="k-muted">Source for the rule on bins and landfill: {u.law_source}.</p>
          </section>
          <a className="k-button k-unknown__link" href={u.link.url} target="_blank" rel="noreferrer">{u.link.label}</a>
        </>
      )}
    </article>
  );
}
