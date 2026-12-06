import type { Analysis, IdeaMaking, Ideas } from '../types';
import { MakeIdea } from './CombinePanel';
import { IdeaSketch, ADD_ON_LABEL } from './IdeaSketch';
import { DecisionBadge } from './DecisionBadge';
import './UnknownItem.css';

/**
 * An item Kitar3D has no parts file for. It still gets an answer: what the AI saw, and the steps that are safe for any
 * e-waste. No parts, masses or prices are shown, because there is no sourced file to take them from.
 */
export function UnknownItem({ analysis, onReset, ideas = null, onIdeas, busy = false, making }: {
  analysis: Analysis; onReset: () => void;
  /** Upcycle ideas from the server, once asked for. Left out with onIdeas, the ideas section is not shown. */
  ideas?: Ideas | null; onIdeas?: () => void; busy?: boolean;
  /** Making a chosen idea as a picture and a 3D model on the user's own Hi3D account. Left out, ideas have no "Make this one". */
  making?: IdeaMaking;
}) {
  const u = analysis.unknown;
  const name = analysis.item.category && analysis.item.category !== 'unknown' ? analysis.item.category : null;
  const pct = analysis.item.confidence == null ? null : Math.round(analysis.item.confidence * 100);
  const damage = analysis.item.visible_damage ?? [];
  const type = u?.type ?? null;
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
          {u.catalogue && (
            <section aria-label="What the catalogue says">
              <div className="k-unknown__sub"><h3>Known about this kind of device</h3><DecisionBadge kind="code" /></div>
              {type ? (
                <>
                  <p>Found in the catalogue of {u.catalogue.size} kinds as: <strong>{type.name}</strong>.</p>
                  {type.hazards.length > 0 ? <ul className="k-unknown__hazards">{type.hazards.map(h => <li key={h.id}>{h.text}</li>)}</ul> : <p>The catalogue lists no special hazard for it. That is not a check of this unit: keep it closed.</p>}
                </>
              ) : <p>Not in the catalogue of {u.catalogue.size} kinds either, so no warning specific to it can be given.</p>}
              <p className="k-muted">{u.catalogue.basis}</p>
            </section>
          )}
          {onIdeas && name && (
            <section className="k-unknown__ideas" aria-label="Upcycle ideas">
              <div className="k-unknown__sub"><h3>Upcycle it whole</h3><DecisionBadge kind="ai" /></div>
              {!ideas && <p>The AI can invent things to make from it without opening it. Code checks every idea and draws it.</p>}
              {ideas?.refused && (
                <div className="k-unknown__refused" role="status">
                  <p><strong>No upcycling for this one.</strong> {ideas.refused.reason}</p>
                  <ul className="k-unknown__hazards">{ideas.refused.hazards.map(h => <li key={h.id}>{h.text}</li>)}</ul>
                  <p className="k-muted">Decided by code from the catalogue. The AI was not asked.</p>
                </div>
              )}
              {ideas && !ideas.refused && (
                <>
                  <p className="k-muted">Every idea shown passed these rules: {ideas.rules.map(r => r.text).join(' ')}</p>
                  {ideas.message && <p role="status">{ideas.message}</p>}
                  <ul className="k-unknown__idealist">
                    {ideas.ideas.map(idea => (
                      <li key={idea.title} className="k-idea">
                        <IdeaSketch shape={ideas.type?.shape ?? null} addOns={idea.add_ons} title={idea.title} />
                        <div className="k-idea__text">
                          <h4>{idea.title}</h4>
                          <p>{idea.what_it_is}</p>
                          <ol>{idea.steps.map(s => <li key={s}>{s}</li>)}</ol>
                          {idea.materials.length > 0 && <p className="k-muted">You need: {idea.materials.join(', ')}.</p>}
                          <p className="k-muted">Drawing made by code{idea.add_ons.length ? ` from: ${idea.add_ons.map(a => ADD_ON_LABEL[a]).join(', ')}` : ''}. It is a diagram, not a photo.</p>
                          {idea.links.length > 0 && <p className="k-idea__sell">Could sell. No price is given; see what similar things go for: {idea.links.map(l => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.label}</a>)}</p>}
                          {making && <MakeIdea making={making} idea={idea} busy={busy} />}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {ideas.dropped.length > 0 && (
                    <div className="k-unknown__dropped">
                      <div className="k-unknown__sub"><h4>Ideas the code dropped</h4><DecisionBadge kind="code" /></div>
                      <ul>{ideas.dropped.map(d => <li key={d.title}><strong>{d.title}.</strong> Broke the rule: {d.reason}</li>)}</ul>
                    </div>
                  )}
                </>
              )}
              {!ideas?.refused && <button type="button" className="k-button" onClick={onIdeas} disabled={busy}>{busy ? 'Thinking…' : ideas ? 'Ask for new ideas' : 'Get upcycle ideas'}</button>}
            </section>
          )}
        </>
      )}
    </article>
  );
}
