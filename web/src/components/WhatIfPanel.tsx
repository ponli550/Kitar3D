import type { Figure as F, Hazard, Note } from '../types';
import { words } from '../types';
import { Figure } from './Figure';
import './WhatIfPanel.css';

/** What burning or dumping would cause. Always a simulation; the banner cannot be turned off. */
export function WhatIfPanel({ numbers, hazards, notes = [] }: { numbers: F[]; hazards: Hazard[]; notes?: Note[] }) {
  return (
    <section className="k-whatif" aria-label="What if it were burned or dumped">
      <p className="k-whatif__banner k-stamp">Simulation · not recommended</p>
      <h2 className="k-title">What if it were burned or dumped</h2>
      <div className="k-whatif__figures">{numbers.map(n => <Figure key={n.id} figure={n} />)}</div>
      <h3 className="k-whatif__sub">What is inside</h3>
      {hazards.length === 0 ? <p className="k-muted">No hazard is flagged in the device file.</p> : (
        <ul className="k-whatif__hazards">
          {hazards.map(h => (
            <li key={h.hazard}><strong>{words(h.hazard)}</strong> in {h.parts.map(words).join(', ')}. {h.text}</li>
          ))}
        </ul>
      )}
      {notes.map(n => <p key={n.text} className="k-whatif__note">{n.text} {n.source && <span className="k-muted">({n.source})</span>}</p>)}
    </section>
  );
}
