import type { ModelPart } from '../types';
import { words } from '../types';
import './PartsSheet.css';

type Box = { x: number; y: number; w: number; h: number };
type Cell = Box & { part: ModelPart; n: number };
const W = 400, H = 240, UNWEIGHED_H = 44;

// Splits the sheet so that each part's area is its share of the mass. Halves the list by mass, cuts the longer side.
function layout(items: { part: ModelPart; n: number }[], box: Box, out: Cell[]) {
  if (items.length === 0) return;
  if (items.length === 1) { out.push({ ...box, ...items[0] }); return; }
  const total = items.reduce((a, i) => a + (i.part.mass_kg as number), 0);
  let acc = 0, cut = 0;
  while (cut < items.length - 1 && acc + (items[cut].part.mass_kg as number) <= total / 2) acc += items[cut++].part.mass_kg as number;
  if (cut === 0) acc = items[cut++].part.mass_kg as number;
  const f = acc / total;
  const [a, b]: [Box, Box] = box.w >= box.h
    ? [{ ...box, w: box.w * f }, { ...box, x: box.x + box.w * f, w: box.w * (1 - f) }]
    : [{ ...box, h: box.h * f }, { ...box, y: box.y + box.h * f, h: box.h * (1 - f) }];
  layout(items.slice(0, cut), a, out); layout(items.slice(cut), b, out);
}

/** A schematic of the device's parts, not a picture of it: each block's area is that part's share of the mass. */
export function PartsSheet({ title, parts, activePart }: { title: string; parts: ModelPart[]; activePart?: string | null }) {
  const numbered = [...parts].sort((a, b) => (b.mass_kg ?? -1) - (a.mass_kg ?? -1)).map((part, i) => ({ part, n: i + 1 }));
  const weighed = numbered.filter(i => i.part.mass_kg != null && i.part.mass_kg > 0);
  const unweighed = numbered.filter(i => !(i.part.mass_kg != null && i.part.mass_kg > 0));
  const cells: Cell[] = [];
  layout(weighed, { x: 0, y: 0, w: W, h: H }, cells);
  const uw = unweighed.length ? W / unweighed.length : 0;
  unweighed.forEach((i, k) => cells.push({ ...i, x: k * uw, y: H + 8, w: uw, h: UNWEIGHED_H }));
  const cls = (p: ModelPart) => `k-sheet__cell${p.mass_kg == null ? ' k-sheet__cell--unweighed' : ''}${p.status === 'suspect' || p.highlight ? ' k-sheet__cell--suspect' : ''}${activePart === p.name ? ' k-sheet__cell--active' : ''}`;
  return (
    <section className="k-sheet k-card" aria-label={title}>
      <header className="k-sheet__head">
        <h2 className="k-title">{title}</h2>
        <span className="k-sheet__note">Schematic · block area = share of mass · not the shape of the device</span>
      </header>
      {parts.length === 0 ? <p className="k-muted">No parts are known for this item.</p> : (
        <>
          <svg className="k-sheet__svg" viewBox={`-2 -2 ${W + 4} ${H + (unweighed.length ? UNWEIGHED_H + 8 : 0) + 4}`} role="img" aria-label={`Schematic of ${parts.length} parts. The list below gives each part and its mass.`}>
            <defs>
              <pattern id="k-sheet-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line className="k-sheet__hatch" x1="0" y1="0" x2="0" y2="8" /></pattern>
            </defs>
            {cells.map(c => (
              <g key={c.part.name} className={cls(c.part)}>
                <rect x={c.x} y={c.y} width={c.w} height={c.h} />
                {c.part.mass_kg == null && <rect className="k-sheet__hatchfill" x={c.x} y={c.y} width={c.w} height={c.h} />}
                {Math.min(c.w, c.h) >= 14 && <circle cx={c.x + Math.min(14, c.w / 2)} cy={c.y + Math.min(14, c.h / 2)} r={Math.min(9, c.w / 2 - 1, c.h / 2 - 1)} />}
                {Math.min(c.w, c.h) >= 14 && <text x={c.x + Math.min(14, c.w / 2)} y={c.y + Math.min(14, c.h / 2)}>{c.n}</text>}
              </g>
            ))}
          </svg>
          <ol className="k-sheet__legend">
            {numbered.map(({ part, n }) => (
              <li key={part.name} className={part.status === 'suspect' || part.highlight ? 'k-sheet__item--suspect' : undefined} aria-current={activePart === part.name ? 'true' : undefined}>
                <span className="k-sheet__n">{n}</span>
                <span className="k-sheet__name">{words(part.name)}</span>
                <span className="k-sheet__meta">{part.material} · {part.mass_kg == null ? 'mass not in the source' : `${part.mass_kg} kg`}</span>
                {(part.status === 'suspect' || part.highlight) && <span className="k-tag k-tag--warning">suspect</span>}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
