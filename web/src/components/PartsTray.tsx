import type { Part } from '../types';
import { words } from '../types';
import './PartsTray.css';

/** The parts of one device. Mass that is not in the source is said, not guessed. */
export function PartsTray({ title, parts, emptyText = 'No parts in this group.' }: { title: string; parts: Part[]; emptyText?: string }) {
  return (
    <section className="k-tray k-card" aria-label={title}>
      <h2 className="k-title">{title}</h2>
      {parts.length === 0 ? <p className="k-muted">{emptyText}</p> : (
        <ul className="k-tray__list">
          {parts.map(p => (
            <li key={p.name} className="k-tray__part">
              <span className="k-tray__name">{words(p.name)}</span>
              <span className="k-tray__meta">{p.material} · {p.mass_kg === null ? 'mass not in the source' : `${p.mass_kg} kg`}</span>
              <span className="k-tray__flags">
                {p.do_not_open && <span className="k-tag k-tag--danger">do not open</span>}
                {p.data_bearing && <span className="k-tag k-tag--warning">holds data</span>}
                {(p.hazards ?? []).map(h => <span key={h} className="k-tag k-tag--warning">{words(h)}</span>)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
