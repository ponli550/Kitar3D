import { useId } from 'react';
import type { CatalogueShape, IdeaAddOn } from '../types';
import './IdeaSketch.css';

// The outline of each catalogue shape, as a box the add-ons are placed against. Units are the 160 by 160 drawing.
const BODY: Record<CatalogueShape, { x: number; y: number; w: number; h: number; r: number; label: string }> = {
  cylinder: { x: 50, y: 62, w: 60, h: 68, r: 10, label: 'an upright round body' },
  box: { x: 38, y: 72, w: 84, h: 58, r: 4, label: 'a box' },
  tall_box: { x: 54, y: 40, w: 52, h: 90, r: 4, label: 'a tall box' },
  flat: { x: 22, y: 102, w: 116, h: 22, r: 3, label: 'a flat slab' },
  small: { x: 58, y: 88, w: 44, h: 42, r: 10, label: 'a small rounded body' },
  round: { x: 44, y: 58, w: 72, h: 72, r: 36, label: 'a round body' },
  long: { x: 26, y: 98, w: 108, h: 20, r: 10, label: 'a long thin body' },
};
export const ADD_ON_LABEL: Record<IdeaAddOn, string> = {
  plant: 'plant', paint: 'painted pattern', rope: 'rope wrap', legs: 'legs', hanging: 'hanging cord', cushion: 'cushion',
  stationery: 'pens and brushes', hooks: 'hooks', label: 'tag', shelf: 'shelf board',
};

/**
 * A drawing of an upcycle idea, made by code: the catalogue's outline for the item plus the add-ons the AI picked from a
 * fixed list. It is a diagram, not a picture of a finished object, and it says so in its label.
 */
export function IdeaSketch({ shape, addOns, title }: { shape: CatalogueShape | null; addOns: IdeaAddOn[]; title: string }) {
  const clip = useId();
  const b = BODY[shape ?? 'box'];
  const has = (a: IdeaAddOn) => addOns.includes(a);
  const cx = b.x + b.w / 2, top = b.y - (has('shelf') ? 6 : 0) - (has('cushion') ? 10 : 0), bottom = b.y + b.h;
  const names = addOns.map(a => ADD_ON_LABEL[a]);
  return (
    <svg className="k-sketch" viewBox="0 0 160 160" role="img" aria-label={`Diagram drawn by code for ${title}: ${shape ? b.label : 'a plain outline, the item is not in the catalogue'}${names.length ? ` with ${names.join(', ')}` : ''}`}>
      <defs><clipPath id={clip}><rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r} /></clipPath></defs>
      <line className="k-sketch__ground" x1="10" x2="150" y1={bottom + (has('legs') ? 14 : 0)} y2={bottom + (has('legs') ? 14 : 0)} />
      {has('hanging') && <g className="k-sketch__add"><path d={`M${b.x + 6} ${b.y} L${cx} 12 L${b.x + b.w - 6} ${b.y}`} /><circle cx={cx} cy="9" r="3" /></g>}
      {has('legs') && <g className="k-sketch__add">{[0.18, 0.5, 0.82].map(f => <line key={f} x1={b.x + b.w * f} x2={b.x + b.w * f + (f - 0.5) * 10} y1={bottom} y2={bottom + 14} />)}</g>}
      <rect className="k-sketch__body" x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r} />
      <g clipPath={`url(#${clip})`}>
        {has('paint') && <g className="k-sketch__paint">{Array.from({ length: 14 }, (_, i) => <line key={i} x1={b.x - b.h + i * 14} x2={b.x + i * 14} y1={bottom} y2={b.y} />)}</g>}
        {has('rope') && <g className="k-sketch__rope">{[0.62, 0.72, 0.82].map(f => <line key={f} x1={b.x} x2={b.x + b.w} y1={b.y + b.h * f} y2={b.y + b.h * f} />)}</g>}
      </g>
      {has('hooks') && <g className="k-sketch__add">{[0.25, 0.5, 0.75].map(f => <path key={f} d={`M${b.x + b.w * f} ${b.y + b.h * 0.35} v8 a4 4 0 0 0 8 0`} />)}</g>}
      {has('shelf') && <rect className="k-sketch__fill" x={b.x - 10} y={b.y - 6} width={b.w + 20} height="6" />}
      {has('cushion') && <rect className="k-sketch__fill" x={b.x + 2} y={top} width={b.w - 4} height="10" rx="5" />}
      {has('plant') && <g className="k-sketch__leaf">{[-16, -6, 5, 15].map((dx, i) => <path key={dx} d={`M${cx + dx / 3} ${top} q${dx} ${-14 - i * 3} ${dx * 1.4} ${-30 - (i % 2) * 8} q${-dx * 0.2} 16 ${-dx * 1.4 + dx / 3} ${30 + (i % 2) * 8}`} />)}</g>}
      {has('stationery') && <g className="k-sketch__add">{[-12, -2, 9].map((dx, i) => <g key={dx}><line x1={cx + dx} x2={cx + dx * 1.8} y1={top} y2={top - 28 - i * 4} /><circle cx={cx + dx * 1.8} cy={top - 28 - i * 4} r="2.5" /></g>)}</g>}
      {has('label') && <g className="k-sketch__add"><line x1={b.x + b.w} x2={b.x + b.w + 10} y1={b.y + 10} y2={b.y + 20} /><rect className="k-sketch__fill" x={b.x + b.w + 6} y={b.y + 20} width="16" height="11" /></g>}
    </svg>
  );
}
