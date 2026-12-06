// Rough shapes for the pieces of a design. The design JSON gives a piece a name and sometimes a size, never a shape,
// so the shape is picked here from words in the piece's name. It is a drawing aid, and the page says so.
import { THREE, token } from './stage';

export type ShapeKind = 'guard' | 'cylinder' | 'disc' | 'cord' | 'sheet' | 'stick' | 'box';
type Look = { fill?: string | null; line?: string; /** For a cord: how many strands to draw. */ strands?: number; /** See-through: the piece's size is a stand-in. */ ghost?: boolean };

const RULES: [ShapeKind, RegExp][] = [
  ['guard', /guard|grille|grill|mesh|cage/],
  ['cord', /string|cord|rope|wire|cable|thread|twine/],
  ['stick', /stick|chopstick|rod|skewer/],
  ['cylinder', /jar|bottle|can\b|tin|pole|tube|pipe|cup|pot|roll/],
  ['disc', /base|blade|plate|lid|disc|disk|platter|wheel/],
  ['sheet', /cardboard|paper|newspaper|cloth|fabric|panel|board|sheet|cover/],
];
/** The shape drawn for a piece, from its name. Anything unrecognised stays a box. */
export const shapeOf = (ref: string): ShapeKind => RULES.find(([, re]) => re.test(ref.toLowerCase().replace(/_/g, ' ')))?.[0] ?? 'box';

const solid = (geo: THREE.BufferGeometry, look: Look, edgeAngle = 1) => {
  const g = new THREE.Group();
  if (look.fill !== null) g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: look.fill ?? token('--k-surface'), transparent: !!look.ghost, opacity: look.ghost ? 0.55 : 1, depthWrite: !look.ghost, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, edgeAngle), new THREE.LineBasicMaterial({ color: look.line ?? token('--k-line') })));
  return g;
};
const lines = (points: number[], look: Look) => {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: look.fill ?? look.line ?? token('--k-line') }));
};

/**
 * One piece as a rough shape inside a box of w × h × d, standing on y = 0 and centred on x and z.
 * Flat things (a guard, a disc, a sheet) lie down, so `h` is their thickness.
 */
export function inkShape(kind: ShapeKind, w: number, h: number, d: number, look: Look = {}): THREE.Group {
  const g = new THREE.Group();
  const r = Math.min(w, d) / 2;
  if (kind === 'guard') {
    // A shallow wire dish: rings and spokes.
    const pts: number[] = [], RINGS = 5, SPOKES = 24, SEG = 48;
    // ring 0 is the small centre ring at the bottom, the last ring is the rim at the top: an open dish, the way a guard lies as a cradle.
    const at = (ring: number, a: number) => { const t = ring / RINGS; return [Math.cos(a) * r * (0.15 + t * 0.85), h * t * t, Math.sin(a) * r * (0.15 + t * 0.85)]; };
    for (let ring = 0; ring <= RINGS; ring++) for (let s = 0; s < SEG; s++) pts.push(...at(ring, (s / SEG) * Math.PI * 2), ...at(ring, ((s + 1) / SEG) * Math.PI * 2));
    for (let s = 0; s < SPOKES; s++) for (let ring = 0; ring < RINGS; ring++) { const a = (s / SPOKES) * Math.PI * 2; pts.push(...at(ring, a), ...at(ring + 1, a)); }
    g.add(lines(pts, look));
    // The rim and the centre ring are solid, so the dish reads at a glance.
    const ink = new THREE.MeshLambertMaterial({ color: look.fill ?? look.line ?? token('--k-line') });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(r * 0.03, 0.2), 8, 64), ink); rim.rotation.x = Math.PI / 2; rim.position.y = h; g.add(rim);
    const hub = new THREE.Mesh(new THREE.TorusGeometry(r * 0.15, Math.max(r * 0.02, 0.15), 8, 32), ink); hub.rotation.x = Math.PI / 2; g.add(hub);
  } else if (kind === 'cylinder' || kind === 'disc') {
    const c = solid(new THREE.CylinderGeometry(r, r, h, 32), look, 30); c.position.y = h / 2; g.add(c);
    // Edge lines alone leave a cylinder's side blank, so a few upright lines are added.
    const up: number[] = [];
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; up.push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r); }
    g.add(lines(up, { line: look.line }));
  } else if (kind === 'cord') {
    // Strands of cord from points on a circle up to one point above the centre.
    const pts: number[] = [], strands = Math.max(3, Math.min(6, Math.round(look.strands ?? 4)));
    // Each strand is a thin rod, because a drawn line is one pixel wide at any size.
    const ink = new THREE.MeshLambertMaterial({ color: look.fill ?? look.line ?? token('--k-line') });
    const apex = new THREE.Vector3(0, h, 0), thick = Math.max(r * 0.012, 0.12);
    for (let i = 0; i < strands; i++) {
      const a = (i / strands) * Math.PI * 2, foot = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, foot.distanceTo(apex), 6), ink);
      rod.position.copy(foot).add(apex).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), apex.clone().sub(foot).normalize());
      g.add(rod);
    }
    void pts;
  } else if (kind === 'stick') {
    const c = solid(new THREE.BoxGeometry(Math.max(w / 8, 0.4), h, Math.max(d / 8, 0.4)), look); c.position.y = h / 2; g.add(c);
  } else {
    const c = solid(new THREE.BoxGeometry(w, h, d), look); c.position.y = h / 2; g.add(c);
  }
  return g;
}
