import { useState } from 'react';
import type { Design, Piece } from '../types';
import { words } from '../types';
import './DesignViews.css';

const UNKNOWN = 8; // cm, the stand-in box for a piece the design gives no size for
type Box = { piece: Piece; n: number; x: number; y: number; z: number; w: number; h: number; d: number; sized: boolean };
type View = { id: 'top' | 'front' | 'side'; name: string; axes: string; across: (b: Box) => [number, number]; up: (b: Box) => [number, number] };

// Each view picks the two axes it looks along. x = width, y = height, z = depth; a pair is [start, length].
const VIEWS: View[] = [
  { id: 'top', name: 'Top view', axes: 'width × depth', across: b => [b.x, b.w], up: b => [b.z, b.d] },
  { id: 'front', name: 'Front view', axes: 'width × height', across: b => [b.x, b.w], up: b => [b.y, b.h] },
  { id: 'side', name: 'Side view', axes: 'depth × height', across: b => [b.z, b.d], up: b => [b.y, b.h] },
];

/** Same layout as the 3D block model: sized pieces stacked in list order, pieces with no size in a row beside them. */
function layout(design: Design, gap: number): Box[] {
  const out: Box[] = [];
  let y = 0;
  const widest = Math.max(UNKNOWN, ...design.pieces.filter(p => p.size_cm).map(p => p.size_cm!.w));
  let side = widest / 2 + Math.max(gap, 2);
  design.pieces.forEach((piece, i) => {
    const s = piece.size_cm;
    if (s) { out.push({ piece, n: i + 1, x: -s.w / 2, y, z: -s.d / 2, w: s.w, h: s.h, d: s.d, sized: true }); y += s.h + gap; }
    else { out.push({ piece, n: i + 1, x: side, y: 0, z: -UNKNOWN / 2, w: UNKNOWN, h: UNKNOWN, d: UNKNOWN, sized: false }); side += UNKNOWN + Math.max(gap, 2); }
  });
  return out;
}

function Drawing({ view, boxes, picked, onPick, title }: { view: View; boxes: Box[]; picked: string | null; onPick: (id: string) => void; title: string }) {
  const xs = boxes.flatMap(b => { const [s, l] = view.across(b); return [s, s + l]; });
  const ys = boxes.flatMap(b => { const [s, l] = view.up(b); return [s, s + l]; });
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 1), pad = span * 0.12, mark = span * 0.045;
  // Larger pieces are drawn first so a smaller one inside them can still be seen and clicked.
  const order = [...boxes].sort((a, b) => view.across(b)[1] * view.up(b)[1] - view.across(a)[1] * view.up(a)[1]);
  return (
    <figure className="k-views__view">
      <svg viewBox={`${minX - pad} ${-pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`} role="img" aria-label={`${view.name} of the ${title}: ${view.axes}. The piece list below names every numbered piece.`}>
        {order.map(b => {
          const [x, w] = view.across(b), [y, h] = view.up(b);
          const top = maxY - (y + h); // the drawing's y runs down, heights run up
          return (
            <g key={b.piece.id} className={`k-views__piece${picked === b.piece.id ? ' k-views__piece--picked' : ''}${b.sized ? '' : ' k-views__piece--open'}`} onClick={() => onPick(b.piece.id)}>
              <rect x={x} y={top} width={w} height={h} />
              <circle cx={x + mark * 1.2} cy={top + mark * 1.2} r={mark} />
              <text x={x + mark * 1.2} y={top + mark * 1.2} fontSize={mark * 1.2} textAnchor="middle" dominantBaseline="central">{b.n}</text>
            </g>
          );
        })}
      </svg>
      <figcaption><strong>{view.name}</strong> · {view.axes}</figcaption>
    </figure>
  );
}

/**
 * The design as a three-view drawing (top, front, side), drawn by code from the sizes in the design JSON.
 * A piece can be picked to see it in all three views, and the pieces can be pulled apart or put together.
 */
export function DesignViews({ design, initialApart = false }: { design: Design; initialApart?: boolean }) {
  const [apart, setApart] = useState(initialApart);
  const [picked, setPicked] = useState<string | null>(null);
  const boxes = layout(design, apart ? 6 : 0);
  const pick = (id: string) => setPicked(p => (p === id ? null : id));
  const chosen = boxes.find(b => b.piece.id === picked);
  return (
    <section className="k-views k-card" aria-label="Three-view drawing">
      <header className="k-views__head">
        <h2 className="k-title">Three-view drawing</h2>
        <div className="k-views__toggle" role="group" aria-label="Pieces together or apart">
          <button type="button" aria-pressed={!apart} onClick={() => setApart(false)}>Put together</button>
          <button type="button" aria-pressed={apart} onClick={() => setApart(true)}>Pull apart</button>
        </div>
      </header>
      <p className="k-muted">Drawn by code from the design sizes, in centimetres. The design gives each piece a size but not a position, so sized pieces are stacked in list order and pieces with no size are dashed boxes at the side. Not the real shape.</p>
      <div className="k-views__grid">{VIEWS.map(v => <Drawing key={v.id} view={v} boxes={boxes} picked={picked} onPick={pick} title={design.title} />)}</div>
      <ul className="k-views__list" aria-label="Pieces">
        {boxes.map(b => (
          <li key={b.piece.id}>
            <button type="button" aria-pressed={picked === b.piece.id} onClick={() => pick(b.piece.id)}>
              <span className="k-views__n">{b.n}</span>
              <span>{b.piece.qty} × {words(b.piece.ref)}</span>
              <span className="k-muted">{b.piece.size_cm ? `${b.piece.size_cm.w} × ${b.piece.size_cm.h} × ${b.piece.size_cm.d} cm` : 'size not given'}</span>
            </button>
          </li>
        ))}
      </ul>
      {chosen && (
        <p className="k-views__picked" role="status">
          <strong>Piece {chosen.n}: {words(chosen.piece.ref)}.</strong> {chosen.piece.role}. {chosen.piece.source === 'device_part' ? 'Taken from the device.' : 'From your own stock.'}
          {' '}To change it, type the change under the concept picture and the design is drawn again.
        </p>
      )}
    </section>
  );
}
