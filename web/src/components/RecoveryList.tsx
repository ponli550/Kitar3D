import type { Recovery } from '../types';
import { words } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './RecoveryList.css';

/** Where the electrical parts go. They are never upcycled; the route for each is set in code. */
export function RecoveryList({ items }: { items: Recovery[] }) {
  const by = new Map<string, Recovery[]>();
  for (const r of items) by.set(r.where, [...(by.get(r.where) ?? []), r]);
  return (
    <section className="k-recovery k-card" aria-label="Electrical parts">
      <header className="k-recovery__head">
        <h2 className="k-title">Electrical parts: not for upcycling</h2>
        <DecisionBadge kind="code" />
      </header>
      {items.length === 0 ? <p className="k-muted">This device has no electrical parts listed.</p> : (
        <ul className="k-recovery__list">
          {[...by.entries()].map(([where, rs]) => (
            <li key={where}>
              <span className="k-recovery__parts">{rs.map(r => words(r.part)).join(', ')}</span>
              <span className="k-recovery__where">→ {where}</span>
              {rs[0].link && <a href={rs[0].link.url} target="_blank" rel="noreferrer">{rs[0].link.label}</a>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
