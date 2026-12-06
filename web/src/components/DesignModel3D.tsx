import { useEffect, useRef, useState } from 'react';
import type { Design, Piece } from '../types';
import { words } from '../types';
import { mountStage, token, THREE } from '../three/stage';
import { inkShape, shapeOf } from '../three/shapes';
import './DesignModel3D.css';

const GAP = 4, UNKNOWN = 8, MAX_COPIES = 6;

/**
 * A rough 3D model of a design, drawn by code. Sizes come from the design JSON, shapes are picked from each piece's name,
 * and pieces the joints list ties to the largest piece are drawn on it. Pieces with no size given are outlines.
 */
export function DesignModel3D({ design, initialStep, initialApart = false }: { design: Design; initialStep?: number; initialApart?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [activeStep, setStep] = useState(initialStep);
  const [apart, setApart] = useState(initialApart);
  const active = new Set(design.steps.find(s => s.n === activeStep)?.pieces ?? []);
  const key = [...active].join(',');
  useEffect(() => {
    if (!ref.current) return;
    return mountStage(ref.current, ({ scene, fit }) => {
      const all = new THREE.Group();
      const look = (p: Piece, sized: boolean) => (active.has(p.id) ? { fill: token('--k-accent') } : sized ? {} : { fill: token('--k-surface-2'), line: token('--k-muted'), ghost: true });
      // A piece's box: flat kinds lie down, so their smallest size is the thickness. A piece with no size gets a stand-in box.
      const boxOf = (p: Piece) => {
        const kind = shapeOf(p.ref), s = p.size_cm;
        if (!s) return { kind, w: UNKNOWN, h: UNKNOWN, d: UNKNOWN };
        const [thin, mid, wide] = [s.w, s.h, s.d].sort((x, y) => x - y);
        return kind === 'guard' || kind === 'disc' || kind === 'sheet' ? { kind, w: wide, h: thin, d: mid } : { kind, w: s.w, h: s.h, d: s.d };
      };
      // The body is the largest sized piece. Pieces the joints list ties to it are drawn on it; the rest stand beside it.
      const sized = design.pieces.filter(p => p.size_cm);
      const body = [...sized].sort((p, q) => q.size_cm!.w * q.size_cm!.h * q.size_cm!.d - p.size_cm!.w * p.size_cm!.h * p.size_cm!.d)[0];
      const joined = new Set(body ? design.joints.flatMap(j => (j.a === body.id ? [j.b] : j.b === body.id ? [j.a] : [])) : []);
      const bb = body ? boxOf(body) : null;
      const lift = apart && bb ? bb.h + GAP * 3 : 0; // pulled apart: joined pieces float above the body
      let side = (bb ? bb.w / 2 : 0) + GAP * 2;
      if (body && bb) all.add(inkShape(bb.kind, bb.w, bb.h, bb.d, look(body, true)));
      for (const p of design.pieces) {
        if (p === body) continue;
        const b = boxOf(p), copies = Math.min(p.qty, MAX_COPIES);
        if (bb && joined.has(p.id) && b.kind === 'cord') {
          // Cords run from the body's rim up to the full height the design gives for the whole object.
          const top = Math.max(design.size_cm.h, bb.h * 2) - bb.h;
          const cords = inkShape('cord', bb.w, top, bb.d, { ...look(p, true), strands: p.qty });
          cords.position.set(0, bb.h + lift * 2, 0); all.add(cords);
        } else if (bb && joined.has(p.id)) {
          // Other joined pieces sit inside the body's footprint, spread on a circle when there are several.
          for (let i = 0; i < copies; i++) {
            const a = (i / copies) * Math.PI * 2, ring = copies > 1 ? Math.min(bb.w, bb.d) * 0.22 : 0;
            const g = inkShape(b.kind, b.w, b.h, b.d, look(p, !!p.size_cm));
            g.position.set(Math.cos(a) * ring, (bb.kind === 'guard' ? bb.h * 0.15 : bb.h) + lift, Math.sin(a) * ring); all.add(g);
          }
        } else {
          for (let i = 0; i < copies; i++) { const g = inkShape(b.kind, b.w, b.h, b.d, look(p, !!p.size_cm)); g.position.set(side + b.w / 2, i * (b.h + GAP / 2), 0); all.add(g); }
          side += b.w + GAP;
        }
      }
      scene.add(all); fit(all, 0.95);
    }, { orbit: true });
  }, [design, key, apart]);
  return (
    <figure className="k-model3d">
      <canvas ref={ref} className="k-model3d__canvas" role="img" aria-label={`3D block model of the ${design.title}, drawn from the design sizes. The list below names every piece.`} />
      <figcaption className="k-model3d__caption">
        <span className="k-model3d__note">Drawn by code: sizes from the design, shapes guessed from each piece's name, placed by the joints list · not the real shape · drag to turn</span>
        <div className="k-model3d__steps" role="group" aria-label="Pieces together or apart">
          <button type="button" aria-pressed={!apart} onClick={() => setApart(false)}>Put together</button>
          <button type="button" aria-pressed={apart} onClick={() => setApart(true)}>Pull apart</button>
        </div>
        <div className="k-model3d__steps" role="group" aria-label="Show the pieces of a step">
          {design.steps.map(st => <button key={st.n} type="button" aria-pressed={activeStep === st.n} onClick={() => setStep(activeStep === st.n ? undefined : st.n)}>Step {st.n}</button>)}
        </div>
        {activeStep != null && <p className="k-model3d__steptext">{design.steps.find(st => st.n === activeStep)?.text}</p>}
        <ul className="k-model3d__list">
          {design.pieces.map(p => (
            <li key={p.id} className={active.has(p.id) ? 'k-model3d__piece--active' : undefined}>
              {p.qty} × {words(p.ref)} <span className="k-muted">{p.size_cm ? `${p.size_cm.w} × ${p.size_cm.h} × ${p.size_cm.d} cm` : 'size not given: drawn see-through'}</span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
