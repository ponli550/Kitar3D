import type { Design, Size } from '../types';
import { words } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './DesignSheet.css';

const size = (s?: Size) => (s ? `${s.w} × ${s.h} × ${s.d} cm` : 'size not given');

/** The design the upcycle agent wrote, as a build sheet: what it is, the pieces, the joints and the steps. */
export function DesignSheet({ design }: { design: Design }) {
  return (
    <article className="k-design k-card" aria-label={`Design: ${design.title}`}>
      <header className="k-design__head">
        <div>
          <h2 className="k-title">{design.title}</h2>
          <span className="k-design__rev">revision {design.revision} · about {size(design.size_cm)}</span>
        </div>
        <DecisionBadge kind="ai" />
      </header>
      <p className="k-design__what">{design.what_it_is}</p>
      {design.source === 'mock' && <p className="k-design__offline">Written by the offline stand-in designer, not by the AI model.</p>}
      <table className="k-design__pieces">
        <caption>Pieces</caption>
        <thead><tr><th scope="col">Qty</th><th scope="col">Piece</th><th scope="col">From</th><th scope="col">Job</th></tr></thead>
        <tbody>
          {design.pieces.map(p => (
            <tr key={p.id}>
              <td className="k-design__qty">{p.qty}</td>
              <th scope="row">{words(p.ref)}</th>
              <td><span className={`k-tag${p.source === 'device_part' ? ' k-tag--warning' : ''}`}>{p.source === 'device_part' ? 'old device' : 'your stock'}</span></td>
              <td>{p.role}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section>
        <h3 className="k-design__sub">Joints</h3>
        <ul className="k-design__joints">
          {design.joints.map(j => <li key={j.id}>{words(j.a)} to {words(j.b)}: {j.fastener} <span className="k-tag">{j.tool}</span></li>)}
        </ul>
      </section>
      <section>
        <h3 className="k-design__sub">Steps · tools: {design.tools.length ? design.tools.join(', ') : 'hands only'}</h3>
        <ol className="k-design__steps">
          {design.steps.map(s => (
            <li key={s.n}>
              <span>{s.text}</span>
              {s.warning && <span className="k-design__warning">Careful: {s.warning}</span>}
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
