import { useEffect, useRef, useState } from 'react';
import type { Design } from '../types';
import { words } from '../types';
import { mountStage, inkBox, token, THREE } from '../three/stage';
import './DesignModel3D.css';

const GAP = 4, UNKNOWN = 8, MAX_COPIES = 6;

/** A 3D block model of a design, drawn by code from the sizes in the design JSON. Pieces with no size given are open frames. */
export function DesignModel3D({ design, initialStep }: { design: Design; initialStep?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [activeStep, setStep] = useState(initialStep);
  const active = new Set(design.steps.find(s => s.n === activeStep)?.pieces ?? []);
  const key = [...active].join(',');
  useEffect(() => {
    if (!ref.current) return;
    return mountStage(ref.current, ({ scene, fit }) => {
      const all = new THREE.Group();
      let y = 0, x = 0;
      const sized = design.pieces.filter(p => p.size_cm), loose = design.pieces.filter(p => !p.size_cm);
      const widest = Math.max(UNKNOWN, ...sized.map(p => p.size_cm!.w));
      // Sized pieces are stacked in the order the design lists them; pieces with no size stand in a row beside the stack.
      for (const p of sized) {
        const s = p.size_cm!;
        const b = inkBox(s.w, s.h, s.d, { fill: active.has(p.id) ? token('--k-accent') : undefined });
        b.position.set(0, y + s.h / 2, 0); y += s.h + GAP; all.add(b);
      }
      for (const p of loose) {
        for (let i = 0; i < Math.min(p.qty, MAX_COPIES); i++) {
          const b = inkBox(UNKNOWN, UNKNOWN, UNKNOWN, active.has(p.id) ? { fill: token('--k-accent') } : { fill: null, line: token('--k-muted') });
          b.position.set(widest / 2 + GAP * 2 + UNKNOWN / 2 + x, UNKNOWN / 2 + i * (UNKNOWN + GAP / 2), 0); all.add(b);
        }
        x += UNKNOWN + GAP;
      }
      scene.add(all); fit(all);
    }, { orbit: true });
  }, [design, key]);
  return (
    <figure className="k-model3d">
      <canvas ref={ref} className="k-model3d__canvas" role="img" aria-label={`3D block model of the ${design.title}, drawn from the design sizes. The list below names every piece.`} />
      <figcaption className="k-model3d__caption">
        <span className="k-model3d__note">Block model drawn by code from the design sizes · not the real shape · drag to turn</span>
        <div className="k-model3d__steps" role="group" aria-label="Show the pieces of a step">
          {design.steps.map(st => <button key={st.n} type="button" aria-pressed={activeStep === st.n} onClick={() => setStep(activeStep === st.n ? undefined : st.n)}>Step {st.n}</button>)}
        </div>
        {activeStep != null && <p className="k-model3d__steptext">{design.steps.find(st => st.n === activeStep)?.text}</p>}
        <ul className="k-model3d__list">
          {design.pieces.map(p => (
            <li key={p.id} className={active.has(p.id) ? 'k-model3d__piece--active' : undefined}>
              {p.qty} × {words(p.ref)} <span className="k-muted">{p.size_cm ? `${p.size_cm.w} × ${p.size_cm.h} × ${p.size_cm.d} cm` : 'size not given: open frame'}</span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}
