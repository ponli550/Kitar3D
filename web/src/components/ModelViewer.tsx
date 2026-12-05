import { useEffect, useRef, useState } from 'react';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mountStage, reducedMotion } from '../three/stage';
import { PartsSheet } from './PartsSheet';
import type { ModelPart } from '../types';
import './ModelViewer.css';

/**
 * Shows one generated 3D model (a GLB file). With no file it shows the flat parts diagram instead, with the current step's part marked;
 * it never shows a stand-in model. A generated model is one solid mesh, so a single part cannot be marked on it.
 */
export function ModelViewer({ src, title, credit, parts, activePart }: { src?: string | null; title: string; credit?: string; parts?: ModelPart[]; activePart?: string | null }) {
  if (!src) return parts?.length ? <PartsSheet title={title} parts={parts} activePart={activePart} /> : <p className="k-card k-muted">No 3D model and no parts list to show.</p>;
  return <GlbViewer src={src} title={title} credit={credit} />;
}

function GlbViewer({ src, title, credit }: { src: string; title: string; credit?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  // Share of the file received so far, 0 to 100. Null until the server says how big the file is.
  const [percent, setPercent] = useState<number | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    setState('loading'); setPercent(null);
    let gone = false;
    const stop = mountStage(ref.current, ({ scene, fit, render }) => {
      let spin: { rotation: { y: number } } | null = null;
      // Hi3D's web-sized GLB is meshopt-compressed, so the loader needs the decoder.
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(src, gltf => {
        if (gone) return;
        scene.add(gltf.scene); fit(gltf.scene, 0.8); spin = gltf.scene; render(); setState('ready');
      }, e => { if (!gone && e.lengthComputable && e.total) setPercent(Math.round((e.loaded / e.total) * 100)); }, () => { if (!gone) setState('failed'); });
      return seconds => { if (spin && !reducedMotion()) spin.rotation.y = seconds * 0.25; };
    }, { orbit: true });
    return () => { gone = true; stop(); };
  }, [src]);
  return (
    <figure className={`k-viewer k-viewer--${state}`}>
      <canvas ref={ref} className="k-viewer__canvas" role="img" aria-label={`3D model: ${title}`} />
      {state === 'loading' && (
        <div className="k-viewer__state" role="status">
          <p>{percent === null ? 'Loading the 3D model…' : percent < 100 ? `Loading the 3D model… ${percent}%` : 'Building the 3D model…'}</p>
          <progress className="k-viewer__bar" max={100} value={percent ?? undefined} aria-label="3D model file received" />
        </div>
      )}
      {state === 'failed' && <p className="k-viewer__state k-viewer__state--failed" role="alert">The 3D model file could not be loaded.</p>}
      <figcaption className="k-viewer__caption">
        <span>{title}</span>
        {credit && <span className="k-viewer__credit">{credit}</span>}
        <a href={src} download>Download the GLB file</a>
      </figcaption>
    </figure>
  );
}
