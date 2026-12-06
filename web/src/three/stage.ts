// One small Three.js stage used by every 3D view: a renderer on a canvas, a camera that fits the content,
// drag-to-turn when asked for, and a full clean-up. Colours are read from the design tokens.
// Three.js is used directly (no wrapper library): the scenes are a handful of boxes or one GLB file.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#000';
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Stage = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; fit: (object: THREE.Object3D, pad?: number) => void; render: () => void };

/** Starts a stage on a canvas. `setup` builds the scene and may return a function run every frame. Returns the clean-up. */
export function mountStage(canvas: HTMLCanvasElement, setup: (stage: Stage) => ((seconds: number) => void) | void, opts: { orbit?: boolean; animate?: boolean } = {}): () => void {
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { canvas.dataset.webgl = 'none'; return () => {}; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 5000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9484, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 5, 4); scene.add(sun);
  const controls = opts.orbit ? new OrbitControls(camera, canvas) : null;
  if (controls) { controls.enablePan = false; controls.enableDamping = false; }
  const render = () => renderer.render(scene, camera);
  const fit = (object: THREE.Object3D, pad = 1.25) => {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3()).length() || 1, centre = box.getCenter(new THREE.Vector3());
    const dist = (size / 2 / Math.tan((camera.fov * Math.PI) / 360)) * pad;
    camera.position.copy(centre).add(new THREE.Vector3(0.9, 0.62, 1).normalize().multiplyScalar(dist));
    camera.near = dist / 100; camera.far = dist * 100; camera.lookAt(centre); camera.updateProjectionMatrix();
    if (controls) { controls.target.copy(centre); controls.update(); }
  };
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); render();
  };
  const tick = setup({ scene, camera, fit, render });
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  controls?.addEventListener('change', render);
  let raf = 0; const t0 = performance.now();
  const moving = !!tick && opts.animate !== false && !reducedMotion();
  const loop = () => { tick!((performance.now() - t0) / 1000); render(); raf = requestAnimationFrame(loop); };
  if (moving) raf = requestAnimationFrame(loop); else { tick?.(0); render(); }
  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); controls?.dispose();
    scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); for (const mat of ([] as THREE.Material[]).concat(m.material ?? [])) mat.dispose?.(); });
    renderer.dispose();
  };
}

/** A box drawn like a line drawing: paper faces, ink edges. A box of unknown size has edges only. */
export function inkBox(w: number, h: number, d: number, look: { fill?: string | null; line?: string } = {}): THREE.Group {
  const g = new THREE.Group(), geo = new THREE.BoxGeometry(w, h, d);
  if (look.fill !== null) g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: look.fill ?? token('--k-surface'), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: look.line ?? token('--k-line') })));
  return g;
}
export { THREE };
