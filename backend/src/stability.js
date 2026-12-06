// Stability of a free-standing design, computed by code: rigid-body statics on boxes.
//
// From the design's layout (what each piece rests on, its size as placed, a sideways offset) and the device file's part
// masses, code works out the centre of mass, the support base (the convex hull of the footprints that touch the ground),
// and from those: whether it falls over on its own, the angle it can be tilted before it tips, the sideways push at the
// top that tips it, and the load on the overhanging edge of the top piece that tips it.
//
// What this is not. Every piece is a box with its mass at its centre. Part masses and sizes in the device files are
// estimates. Materials the user owns (a jar, string) and whatever the object will hold have no mass on file, so they are
// listed as not counted instead of being guessed. Joints are taken as rigid: nothing here says a tie or a knot holds.
// A design that hangs or is fixed to a wall stands or falls by its fasteners, and is reported as not checked.

const round = (n, p = 1) => Math.round(n * 10 ** p) / 10 ** p;
const isSize = s => s && [s.w, s.h, s.d].every(n => Number.isFinite(n) && n > 0 && n <= 300);
const num = n => (Number.isFinite(n) ? Math.max(-300, Math.min(300, n)) : 0);
const no = (reason, text, extra = {}) => ({ computed: false, reason, text, ...extra });

/** Convex hull of 2D points, counter-clockwise (monotone chain). */
export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const h = []; for (const q of list) { while (h.length >= 2 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
/** For each edge of a counter-clockwise hull: how far a point is inside it (negative: outside), in the hull's units. */
const insideBy = (h, [x, y]) => h.map((a, i) => { const b = h[(i + 1) % h.length]; const ex = b[0] - a[0], ey = b[1] - a[1]; return (ex * (y - a[1]) - ey * (x - a[0])) / Math.hypot(ex, ey); });

/**
 * `design` is a design body; `parts` are the device's safe parts as split() gives them (part, mass_kg, size_cm).
 * Returns { computed: false, reason, text } when there is nothing sound to compute, otherwise the figures.
 */
export function stability(design, parts = []) {
  const place = design?.use?.place;
  if (place === 'hanging' || place === 'wall') return no('held_by_fasteners', `A design that ${place === 'wall' ? 'is fixed to a wall' : 'hangs'} stands or falls by its fasteners. No strength figure for ties, knots or hooks is on file, so its stability is not checked.`);
  const pieces = Array.isArray(design?.pieces) ? design.pieces : [];
  const byId = new Map(pieces.map(p => [p?.id, p]));
  const missing = pieces.filter(p => !isSize(p?.size_cm) || typeof p?.rests_on !== 'string' || (p.rests_on !== 'ground' && (!byId.has(p.rests_on) || p.rests_on === p.id))).map(p => p?.id ?? '?');
  if (!pieces.length || missing.length) return no('no_layout', 'The design does not say, for every piece, its size as placed and what it rests on, so nothing can be computed.', { missing });

  // Where each piece is: it sits on top of what it rests on, shifted sideways by its offset.
  const at = new Map();
  const locate = (p, seen = new Set()) => {
    if (at.has(p.id)) return at.get(p.id);
    if (seen.has(p.id)) return null;
    seen.add(p.id);
    const under = p.rests_on === 'ground' ? { x: 0, y: 0, top: 0 } : locate(byId.get(p.rests_on), seen);
    if (!under) return null;
    const v = { x: under.x + num(p.offset_cm?.x), y: under.y + num(p.offset_cm?.y), z0: under.top, top: under.top + p.size_cm.h };
    at.set(p.id, v);
    return v;
  };
  if (pieces.some(p => !locate(p))) return no('no_layout', 'The pieces rest on each other in a circle, so the layout cannot be built.', { missing: [] });

  // Mass: from the device file for device parts, scaled down when the piece is cut smaller than the part. Nothing else is known.
  const unknown = [], larger = [], counted = [];
  let M = 0, mx = 0, my = 0, mz = 0;
  for (const p of pieces) {
    const part = p.source === 'device_part' ? parts.find(x => x.part === p.ref) : null;
    if (!part || !Number.isFinite(part.mass_kg)) { unknown.push(p.ref); continue; }
    let share = 1;
    if (isSize(part.size_cm)) {
      const a = [p.size_cm.w, p.size_cm.h, p.size_cm.d].sort((x, y) => x - y), b = [part.size_cm.w, part.size_cm.h, part.size_cm.d].sort((x, y) => x - y);
      if (a.some((n, i) => n > b[i] * 1.05)) larger.push({ piece: p.id, part: p.ref, piece_cm: p.size_cm, part_cm: part.size_cm });
      share = a.reduce((s, n, i) => s * Math.min(1, n / b[i]), 1);
    }
    const m = part.mass_kg * share * (Number.isInteger(p.qty) ? p.qty : 1), c = at.get(p.id);
    counted.push(p);
    M += m; mx += m * c.x; my += m * c.y; mz += m * (c.z0 + p.size_cm.h / 2);
  }
  if (!(M > 0)) return no('no_mass', 'No piece has a mass on file, so no centre of mass can be computed.', { unknown: [...new Set(unknown)] });
  const com = { x: mx / M, y: my / M, z: mz / M };

  const corners = p => { const c = at.get(p.id), w = p.size_cm.w / 2, d = p.size_cm.d / 2; return [[c.x - w, c.y - d], [c.x + w, c.y - d], [c.x + w, c.y + d], [c.x - w, c.y + d]]; };
  const base = hull(pieces.filter(p => p.rests_on === 'ground').flatMap(corners));
  // Height and the top piece are taken from the pieces with a mass on file. A sheet of cloth or a length of string given
  // with the wrong side up would otherwise set the height of the whole object.
  const height = Math.max(...counted.map(p => at.get(p.id).top));
  const inside = insideBy(base, [com.x, com.y]);
  const margin = Math.min(...inside);
  const xs = base.map(q => q[0]), ys = base.map(q => q[1]);

  // A weight on the top piece, at its corner furthest outside the base: moments about that base edge.
  const top = counted.reduce((a, p) => (at.get(p.id).top > at.get(a.id).top ? p : a));
  let edgeLoad = null;
  if (margin >= 0) for (const c of corners(top)) insideBy(base, c).forEach((s, i) => { if (s < -0.05) { const m = M * inside[i] / -s; if (edgeLoad == null || m < edgeLoad) edgeLoad = m; } });

  return {
    computed: true, by: 'code',
    falls: margin < 0,
    mass_kg: round(M, 2), not_counted: [...new Set(unknown)],
    centre_of_mass_cm: { x: round(com.x), y: round(com.y), z: round(com.z) },
    base_cm: { w: round(Math.max(...xs) - Math.min(...xs)), d: round(Math.max(...ys) - Math.min(...ys)) },
    height_cm: round(height),
    // How far the centre of mass is inside the nearest edge of the base (negative: outside it).
    margin_cm: round(margin),
    tip_angle_deg: margin >= 0 ? round(Math.atan2(margin, com.z) * 180 / Math.PI) : 0,
    // Sideways push at the very top that starts to tip it: F x height = weight x margin.
    push_to_tip_kgf: margin >= 0 ? round(M * margin / height, 2) : 0,
    top_piece: top.id,
    // Null with falls false: the top piece does not overhang the base, so a weight on it cannot tip the object.
    edge_load_to_tip_kg: edgeLoad == null ? null : round(edgeLoad, 2),
    larger_than_part: larger,
    text: margin < 0
      ? `It falls over on its own: the centre of mass is ${round(-margin)} cm outside the base.`
      : `It stands: the centre of mass is ${round(margin)} cm inside the nearest edge of the base and ${round(com.z)} cm up, so it tips when tilted past ${round(Math.atan2(margin, com.z) * 180 / Math.PI)} degrees.`,
  };
}
