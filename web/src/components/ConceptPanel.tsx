import { useId, useState } from 'react';
import type { Concept } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './ConceptPanel.css';

/** The concept picture of a checked design, with the request box for changes. When there is no image service, it says so. */
export function ConceptPanel({ concept, onRevise, onApprove, busy = false }: { concept: Concept; onRevise: (change: string) => void; onApprove?: () => void; busy?: boolean }) {
  const id = useId();
  const [change, setChange] = useState('');
  const img = concept.image.state === 'ready' && concept.image.base64 ? `data:${concept.image.mime ?? 'image/png'};base64,${concept.image.base64}` : null;
  const left = concept.revisions_left;
  return (
    <section className="k-concept k-card" aria-label="Concept picture">
      <header className="k-concept__head">
        <h2 className="k-title">Concept · version {concept.version}</h2>
        <DecisionBadge kind="ai" />
      </header>
      <div className="k-concept__frame">
        {img ? (
          <figure className="k-concept__figure">
            <img src={img} alt={`AI concept picture of: ${concept.design.what_it_is}`} />
            {concept.image.caption && <figcaption>{concept.image.caption}</figcaption>}
          </figure>
        ) : (
          <>
            <p className="k-concept__noimage">{concept.image.message ?? 'No picture was made.'}</p>
            {concept.sketch_svg && <img className="k-concept__sketch" src={`data:image/svg+xml;utf8,${encodeURIComponent(concept.sketch_svg)}`} alt={`Sketch drawn by code from the design of the ${concept.design.title}, not to scale`} />}
          </>
        )}
      </div>
      {concept.image.prompt && (
        <details className="k-concept__prompt">
          <summary>Picture prompt, built by code from the checked design</summary>
          <p>{concept.image.prompt}</p>
        </details>
      )}
      {concept.revision && concept.revision.state !== 'applied' && <p className="k-concept__unchanged" role="alert">{concept.revision.message ?? 'Nothing was changed.'}</p>}
      <form className="k-concept__form" onSubmit={e => { e.preventDefault(); if (change.trim() && !busy && left > 0) { onRevise(change.trim()); setChange(''); } }}>
        <label htmlFor={id}>Not happy? Say what to change</label>
        <div className="k-concept__row">
          <input id={id} type="text" maxLength={300} value={change} disabled={busy || left <= 0} onChange={e => setChange(e.target.value)} />
          <button type="submit" className="k-concept__revise" disabled={busy || left <= 0 || !change.trim()}>{busy ? 'Redrawing…' : 'Change it'}</button>
        </div>
        <span className="k-muted">{left > 0 ? `${left} changes left.` : 'No changes left for this design.'}</span>
      </form>
      {concept.history.length > 1 && (
        <ol className="k-concept__history" aria-label="Versions">
          {concept.history.map(h => <li key={h.version}><span className="k-concept__v">v{h.version}</span> {h.change ? `“${h.change}”` : 'First design'}{h.summary ? ` → ${h.summary}` : ''}</li>)}
        </ol>
      )}
      {onApprove && <footer className="k-concept__foot"><button type="button" className="k-button" disabled={busy} onClick={onApprove}>I am happy with this</button></footer>}
    </section>
  );
}
