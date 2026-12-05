import { useEffect, useRef } from 'react';
import type { ModelPart } from '../types';
import { mountStage, inkBox, token, reducedMotion, THREE } from '../three/stage';
import './ScrollScene.css';

export type SceneShape = 'whole' | 'apart' | 'lineup' | 'sorted' | 'fleet' | 'rest';
const ELECTRICAL = new Set(['licensed_recovery', 'hazardous']);
const CAMERA: Record<SceneShape, [number, number, number]> = {
  whole: [3.2, 1.8, 6.2], apart: [0.4, 2.6, 8.4], lineup: [0, 1.2, 8.8], sorted: [-1.2, 3.4, 8.2], fleet: [0, 9.5, 9.5], rest: [3.2, 4.6, 12],
};
// How far the camera looks past the scene, which moves it on screen: to the right of the headline, to the left of the chapters.
const SHIFT: Record<SceneShape, number> = { whole: -2.3, apart: 2.7, lineup: 2.7, sorted: 2.7, fleet: 2.7, rest: 0 };

/** The 3D scene behind the landing page, built from a real parts list: one block per part, volume in proportion to mass.
 *  It takes a new shape for each chapter (whole, pulled apart, lined up by mass, sorted by route, many devices).
 *  It is decoration: every fact it hints at is on the page as text. */
export function ScrollScene({ parts, shape }: { parts: ModelPart[]; shape: SceneShape }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef<SceneShape>(shape);
  const snap = useRef<(() => void) | null>(null);
  want.current = shape;
  useEffect(() => { snap.current?.(); }, [shape]);
  useEffect(() => {
    if (!ref.current || parts.length === 0) return;
    const still = reducedMotion();
    const stop = mountStage(ref.current, ({ scene, camera, render }) => {
      const root = new THREE.Group(); scene.add(root);
      const sorted = [...parts].sort((a, b) => (b.mass_kg ?? 0) - (a.mass_kg ?? 0));
      const sides = sorted.map(p => (p.mass_kg ? Math.max(0.16, Math.cbrt(p.mass_kg)) : 0.3));
      const rowWidth = sides.reduce((a, s) => a + s + 0.12, 0);
      let rowX = -rowWidth / 2, keepN = 0, scrapN = 0; const keepY = [0, 0, 0];
      const blocks = sorted.map((p, i) => {
        const side = sides[i], electrical = ELECTRICAL.has(p.route ?? '');
        const mesh = inkBox(side, side, side, p.mass_kg == null ? { fill: null, line: token('--k-muted') } : { fill: token('--k-surface') });
        const a = i * 2.399963;
        const lineX = rowX + side / 2; rowX += side + 0.12;
        const spot: Record<SceneShape, THREE.Vector3> = {
          whole: new THREE.Vector3(Math.cos(a) * 0.12 * Math.sqrt(i), (i % 4) * 0.22 - 0.3, Math.sin(a) * 0.12 * Math.sqrt(i)),
          apart: new THREE.Vector3(Math.cos(a) * (1.1 + 0.11 * i), ((i % 5) - 2) * 0.62, Math.sin(a) * (1.1 + 0.11 * i)),
          lineup: new THREE.Vector3(lineX, side / 2 - 0.6, 0),
          sorted: electrical ? new THREE.Vector3(-2.1 + (scrapN % 3) * 0.5, -0.9 + side / 2, Math.floor(scrapN++ / 3) * 0.6) : new THREE.Vector3(0.3 + (keepN % 3) * 1.15, -0.9 + keepY[keepN % 3] + side / 2, 0),
          fleet: new THREE.Vector3(Math.cos(a) * 0.1 * Math.sqrt(i), (i % 4) * 0.2 - 0.6, Math.sin(a) * 0.1 * Math.sqrt(i)),
          rest: new THREE.Vector3(Math.cos(a) * (2.2 + 0.2 * i), ((i % 5) - 2) * 1.1, Math.sin(a) * (2.2 + 0.2 * i)),
        };
        if (!electrical) { keepY[keepN % 3] += side + 0.04; keepN++; }
        mesh.position.copy(spot.whole); root.add(mesh);
        const face = mesh.children.find(c => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
        return { mesh, spot, electrical, face: face?.material as THREE.MeshLambertMaterial | undefined };
      });
      // "Many devices": the same count of small blocks, laid out as a grid, shown only in the fleet chapter.
      const copies = new THREE.Group(); root.add(copies);
      for (let gx = -4; gx <= 4; gx++) for (let gz = -3; gz <= 3; gz++) {
        if (gx === 0 && gz === 0) continue;
        const c = inkBox(0.5, 0.5, 0.5); c.position.set(gx * 1.15, -0.55, gz * 1.15); copies.add(c);
      }
      copies.scale.setScalar(0.0001);
      // A scan ring that sweeps the parts while the agent chapter is on screen.
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.02, 8, 96), new THREE.MeshBasicMaterial({ color: token('--k-ai'), transparent: true, opacity: 0 }));
      ring.rotation.x = Math.PI / 2; root.add(ring);
      const paper = new THREE.Color(token('--k-surface')), yellow = new THREE.Color(token('--k-accent')), green = new THREE.Color(token('--k-code-bg')), grey = new THREE.Color(token('--k-surface-2'));
      const cam = new THREE.Vector3(...CAMERA.whole), look = new THREE.Vector3();
      camera.position.copy(cam);
      let turn = 0;
      const step = (seconds: number, k: number) => {
        const s = want.current;
        blocks.forEach((b, i) => {
          b.mesh.position.lerp(b.spot[s], k);
          const target = s === 'whole' && i === 0 ? yellow : s === 'lineup' ? green : s === 'sorted' ? (b.electrical ? grey : yellow) : paper;
          b.face?.color.lerp(target, k);
          b.mesh.rotation.y += ((s === 'apart' || s === 'rest' ? seconds * 0.3 + i : 0) - b.mesh.rotation.y) * k;
        });
        copies.scale.lerp(new THREE.Vector3().setScalar(s === 'fleet' ? 1 : 0.0001), k);
        const ringMat = ring.material as THREE.MeshBasicMaterial;
        ringMat.opacity += ((s === 'apart' ? 0.9 : 0) - ringMat.opacity) * k; ring.position.y = Math.sin(seconds * 1.4) * 1.5;
        const spin = s === 'whole' || s === 'apart' || s === 'rest';
        turn += spin ? 0.0022 : 0; root.rotation.y += ((spin ? turn : 0) - root.rotation.y) * k;
        const off = SHIFT[s] * Math.min(1, window.innerWidth / 1100);
        cam.lerp(new THREE.Vector3(...CAMERA[s]).setX(CAMERA[s][0] + off), k); camera.position.copy(cam);
        look.lerp(new THREE.Vector3(off, 0, 0), k); camera.lookAt(look);
      };
      snap.current = still ? () => { step(0, 1); render(); } : null;
      return seconds => step(seconds, still ? 1 : 0.055);
    });
    return () => { snap.current = null; stop(); };
  }, [parts]);
  return <canvas ref={ref} className={`k-scene k-scene--${shape}`} aria-hidden="true" />;
}
