import type { StabilityResult } from '../types';
import { words } from '../types';
import { DecisionBadge } from './DecisionBadge';
import './StabilityCheck.css';

/**
 * Whether a free-standing design stands up, computed by code from the design's layout and the part masses in the device
 * file: centre of mass, base, the tilt it survives, the push at the top that tips it, the load on an overhanging edge.
 * It shows what was left out of the sum, and says when nothing was computed and why.
 */
export function StabilityCheck({ result }: { result: StabilityResult | undefined }) {
  const head = <header className="k-stability__head"><h3>Stability</h3><DecisionBadge kind="code" /></header>;
  if (!result) return null;
  if (!result.computed) return (
    <section className="k-stability k-card" aria-label="Stability">
      {head}
      <p><strong>Not computed.</strong> {result.text}</p>
      {result.missing && result.missing.length > 0 && <p className="k-muted">Pieces without a size and a resting place: {result.missing.map(words).join(', ')}.</p>}
    </section>
  );
  const r = result;
  return (
    <section className={`k-stability k-card k-stability--${r.falls ? 'falls' : 'stands'}`} aria-label="Stability">
      {head}
      <p className="k-stability__verdict" role={r.falls ? 'alert' : undefined}>{r.text}</p>
      <dl className="k-stability__figures">
        <div><dt>Mass counted</dt><dd>{r.mass_kg} kg</dd></div>
        <div><dt>Centre of mass, height</dt><dd>{r.centre_of_mass_cm.z} cm</dd></div>
        <div><dt>Base on the ground</dt><dd>{r.base_cm.w} × {r.base_cm.d} cm</dd></div>
        <div><dt>Height</dt><dd>{r.height_cm} cm</dd></div>
        {!r.falls && <div><dt>Tips when tilted past</dt><dd>{r.tip_angle_deg}°</dd></div>}
        {!r.falls && <div><dt>Push at the top that tips it</dt><dd>{r.push_to_tip_kgf} kgf</dd></div>}
        {!r.falls && <div><dt>Weight on the far edge of the top piece that tips it</dt><dd>{r.edge_load_to_tip_kg == null ? 'none: the top does not overhang the base' : `${r.edge_load_to_tip_kg} kg`}</dd></div>}
      </dl>
      {r.larger_than_part.length > 0 && (
        <ul className="k-stability__notes">
          {r.larger_than_part.map(l => <li key={l.piece}><strong>{words(l.piece)}</strong> is given as {l.piece_cm.w} × {l.piece_cm.h} × {l.piece_cm.d} cm, larger than the {words(l.part)} it comes from ({l.part_cm.w} × {l.part_cm.h} × {l.part_cm.d} cm).</li>)}
        </ul>
      )}
      <p className="k-muted">
        Statics on boxes: each piece is a box with its mass at its centre, placed where the design says it rests.
        {r.not_counted.length > 0 ? ` Not counted, because no mass is on file: ${r.not_counted.map(words).join(', ')}, and whatever it will hold.` : ' What it will hold is not counted: no mass is on file for it.'}
        {' '}Part masses and sizes in the device file are estimates. Joints are taken as rigid; nothing here says a tie or a knot holds. No pass mark is applied to the tilt angle, because none with a source is on file.
      </p>
    </section>
  );
}
