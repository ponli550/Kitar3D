import { useEffect, useRef, useState } from 'react';
import { ModelViewer } from './ModelViewer';
import './Hi3dShowcase.css';

export type Hi3dWork = {
  title: string; what: string; picture: string; model: string;
  jobs: { step: string; task_id: string; credits: number; detail: string }[];
};

/** One object taken through the whole chain with Hi3D: the picture and the 3D model made from it, with the job ids and the credits spent. */
export function Hi3dShowcase({ work }: { work: Hi3dWork }) {
  const total = work.jobs.reduce((a, j) => a + j.credits, 0);
  // The model file is fetched only when this section is about to scroll into view, so it never slows the first screen.
  const [open, setOpen] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!slot.current || open) return;
    const io = new IntersectionObserver(seen => { if (seen.some(e => e.isIntersecting)) setOpen(true); }, { rootMargin: '300px' });
    io.observe(slot.current);
    return () => io.disconnect();
  }, [open]);
  return (
    <section className="k-hi3d" aria-label="Made with Hi3D">
      <header className="k-hi3d__head">
        <p className="k-hi3d__kicker">Made with Hi3D · {total} credits · {work.jobs.length} jobs</p>
        <h2 className="k-hi3d__title">{work.title}</h2>
        <p>{work.what}</p>
      </header>
      <div className="k-hi3d__pair">
        <figure className="k-hi3d__picture">
          <img src={work.picture} alt={`Concept picture: ${work.what}`} />
          <figcaption>1 · Concept picture. Guidance only: a real build will look rougher.</figcaption>
        </figure>
        {open
          ? <ModelViewer src={work.model} title="2 · The same object as a 3D model" credit="drag to turn" />
          : <div ref={slot} className="k-hi3d__closed"><p>2 · The same object as a 3D model. It loads when you reach it.</p></div>}
      </div>
      <ol className="k-hi3d__jobs">
        {work.jobs.map(j => (
          <li key={j.task_id}>
            <span className="k-hi3d__step">{j.step}</span>
            <span>{j.detail}</span>
            <span className="k-hi3d__id">job {j.task_id} · {j.credits} credits</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
