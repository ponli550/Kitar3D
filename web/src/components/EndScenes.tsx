import { useEffect, useRef, useState } from 'react';
import { ModelViewer } from './ModelViewer';
import './EndScenes.css';

export type EndScene = {
  id: string; name: string; caption: string; picture: string; model: string | null;
  note?: { text: string; source: string };
  jobs: { step: string; task_id: string; credits: number }[];
};
export type EndScenesData = { title: string; what: string; caveat: string; scenes: EndScene[] };

/** One scene: the picture first, and the 3D model fetched only when the scene is about to scroll into view. */
function Scene({ scene }: { scene: EndScene }) {
  const [open, setOpen] = useState(false);
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!slot.current || open || !scene.model) return;
    const io = new IntersectionObserver(seen => { if (seen.some(e => e.isIntersecting)) setOpen(true); }, { rootMargin: '300px' });
    io.observe(slot.current);
    return () => io.disconnect();
  }, [open, scene.model]);
  return (
    <article className="k-ends__scene" aria-label={scene.name}>
      <h3 className="k-ends__name">{scene.name}</h3>
      {open && scene.model
        ? <ModelViewer src={scene.model} title={`${scene.name}: 3D model`} credit="drag to turn" />
        : (
          <figure ref={slot} className="k-ends__picture">
            <img src={scene.picture} alt={`AI picture: ${scene.caption}`} loading="lazy" />
            <figcaption>{scene.model ? 'Picture. The 3D model loads when you reach it.' : 'Picture only: the 3D model is not made yet.'}</figcaption>
          </figure>
        )}
      <p>{scene.caption}</p>
      {scene.note && <p className="k-ends__note">{scene.note.text} <span className="k-muted">({scene.note.source})</span></p>}
      <p className="k-ends__jobs">{scene.jobs.map(j => `${j.step}: job ${j.task_id} · ${j.credits} credits`).join(' / ')}</p>
    </article>
  );
}

/** What burning or dumping looks like, as two Hi3D models. Always marked as an illustration: the figures elsewhere are the simulation. */
export function EndScenes({ data }: { data: EndScenesData }) {
  const credits = data.scenes.reduce((a, s) => a + s.jobs.reduce((b, j) => b + j.credits, 0), 0);
  return (
    <section className="k-ends" aria-label={data.title}>
      <header className="k-ends__head">
        <p className="k-stamp k-ends__banner">Illustration · not recommended · made with Hi3D, {credits} credits</p>
        <h2 className="k-title">{data.title}</h2>
        <p>{data.what}</p>
        <p className="k-muted">{data.caveat}</p>
      </header>
      <div className="k-ends__pair">{data.scenes.map(s => <Scene key={s.id} scene={s} />)}</div>
    </section>
  );
}
