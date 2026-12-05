// Offline stand-in for the upcycle designer, used when no ILMU key is set and as
// the fallback when the real model keeps writing designs the checker rejects.
// It builds one of three fixed designs from the user's own parts, materials and
// tools, and revises it from a few keywords. It is a template, not an agent;
// every answer it gives is marked source "mock" or "template_fallback".

export class NoFitError extends Error {
  constructor(missing) { super(`Not enough to build anything yet. Add one of: ${missing.join('; ')}.`); this.missing = missing; }
}

const CONTAINERS = ['plastic jar', 'plastic bottle', 'tin can', 'glass jar'];
const PIERCEABLE = ['plastic jar', 'plastic bottle'];

const QUESTIONS = [
  'Where will it go: on a desk or shelf, on a wall, or hanging up (indoors or outside)?',
  'What should it hold or do: plants, pens and tools, notes and photos, or something else?',
];

// Keywords in English and Malay.
const PLACE_WORDS = [
  ['hanging', /\b(hang|hanging|gantung)\b/i],
  ['outdoor', /\b(outdoor|outside|garden|balcony|luar|taman|balkoni)\b/i],
  ['wall', /\b(wall|dinding)\b/i],
  ['shelf', /\b(shelf|rak)\b/i],
  ['desk', /\b(desk|table|meja)\b/i],
  ['floor', /\b(floor|lantai)\b/i],
];
const KIND_WORDS = [
  ['planter', /\b(plants?|pokok|bunga|herbs?|succulents?|tanam|planter)\b/i],
  ['organiser', /\b(pens?|pencils?|stationery|alat tulis|tools?|brush(es)?|berus|organi[sz]er)\b/i],
  ['memo', /\b(notes?|photos?|pictures?|gambar|nota|memo|board|papan)\b/i],
];
const KIND_FOR_PLACE = { hanging: 'planter', outdoor: 'planter', wall: 'memo', desk: 'organiser', shelf: 'organiser', floor: 'organiser' };

const first = (list, owned) => list.find(x => owned.includes(x));
const guardOf = safe => safe.find(p => p.part === 'front_guard') || safe.find(p => p.part === 'rear_guard') || safe.find(p => /guard/.test(p.part));
const baseOf = safe => safe.find(p => p.part === 'base');
const cutterOf = tools => first(['scissors', 'cutter'], tools);

function readOpts(text, opts) {
  for (const [place, re] of PLACE_WORDS) if (re.test(text)) { opts.place = place; break; }
  for (const [kind, re] of KIND_WORDS) if (re.test(text)) { opts.kind = kind; break; }
  return opts;
}

// ---- the three designs ----

function planter(ctx, o) {
  const { materials, tools } = ctx.inventory;
  const guard = guardOf(ctx.safe), pot = first(CONTAINERS, materials), cut = cutterOf(tools);
  const missing = [];
  if (!guard) missing.push('a fan guard (safe part)');
  if (!pot) missing.push(`a container (${CONTAINERS.join(', ')})`);
  if (!materials.includes('string')) missing.push('string');
  if (!cut) missing.push('scissors or a cutter');
  if (missing.length) return { missing };
  const pots = o.extraPot ? 2 : 1;
  const hang = o.hangCm;
  const gs = guard.size_cm || { w: 42, h: 42, d: 8 };
  const holes = PIERCEABLE.includes(pot);
  const place = o.place === 'outdoor' ? 'outdoor' : 'hanging';
  const steps = [
    { text: `Wash the ${guard.part.replace(/_/g, ' ')} and the ${pot}${pots > 1 ? 's' : ''} and let them dry.`, pieces: ['guard', 'pot'], tool: 'hands', warning: null },
    holes
      ? { text: `Make 3 small drainage holes in the bottom of each ${pot} with the tip of the ${cut}.`, pieces: ['pot'], tool: cut, warning: 'Press down onto a folded cloth or board, never towards your hand.' }
      : { text: `The ${pot} cannot be pierced safely at home, so it has no drainage holes. Put a layer of folded newspaper at the bottom to soak up extra water.`, pieces: ['pot'], tool: 'hands', warning: 'Water a little at a time.' },
    { text: `Cut 3 lengths of string, each about ${hang} cm, plus one short piece for each pot.`, pieces: ['hanger'], tool: cut, warning: null },
    { text: `Lay the guard dome-side down like a bowl. Set the ${pot}${pots > 1 ? 's' : ''} inside and tie each rim to the guard wires with a short piece of string.`, pieces: ['pot', 'guard'], tool: 'hands', warning: null },
    { text: 'Tie the 3 long strings to the guard rim at equal spaces, gather them above the centre and knot them together into a hanging loop.', pieces: ['hanger', 'guard'], tool: 'hands', warning: 'Hang it from a hook that can hold at least 3 kg with wet soil.' },
  ];
  return {
    kind: 'planter',
    design: {
      title: pots > 1 ? 'Double hanging planter' : 'Hanging planter',
      what_it_is: `A hanging planter: the fan guard becomes a wire cradle that holds ${pots > 1 ? `two ${pot}s` : `a ${pot}`} as ${pots > 1 ? 'pots' : 'the pot'}.`,
      use: { place, holds: pots > 1 ? 'two small plants' : 'a small plant' },
      size_cm: { w: gs.w, h: gs.d + hang, d: gs.h },
      pieces: [
        { id: 'guard', source: 'device_part', ref: guard.part, role: 'wire cradle that holds the pots', qty: 1, size_cm: gs },
        { id: 'pot', source: 'material', ref: pot, role: 'plant pot', qty: pots },
        { id: 'hanger', source: 'material', ref: 'string', role: 'hanging cords and ties', qty: 3 + pots },
      ],
      joints: [
        { id: 'pot_to_guard', a: 'pot', b: 'guard', fastener: 'string tied through the guard wires', tool: 'hands' },
        { id: 'hanger_to_guard', a: 'hanger', b: 'guard', fastener: 'knots at 3 points on the rim', tool: 'hands' },
      ],
      tools: [cut],
      steps,
    },
  };
}

function organiser(ctx, o) {
  const { materials, tools } = ctx.inventory;
  const base = baseOf(ctx.safe), pot = first(['tin can', 'plastic jar', 'plastic bottle', 'glass jar'], materials);
  const glue = tools.includes('hot glue gun') && o.glue;
  const missing = [];
  if (!base) missing.push('the fan base (safe part)');
  if (!pot) missing.push(`a container (${CONTAINERS.join(', ')})`);
  if (!glue) missing.push(o.glue ? 'a hot glue gun' : 'a hot glue gun (you asked for no glue, and this design needs it)');
  if (missing.length) return { missing };
  const pots = o.extraPot ? 3 : 2;
  const bs = base.size_cm || { w: 40, h: 40, d: 8 };
  const sand = tools.includes('sandpaper');
  const cloth = o.cloth && materials.includes('old cloth') && cutterOf(tools);
  const used = ['hot glue gun', ...(sand ? ['sandpaper'] : []), ...(cloth ? [cutterOf(tools)] : [])];
  const pieces = [
    { id: 'stand', source: 'device_part', ref: base.part, role: 'heavy stand that keeps it from tipping', qty: 1, size_cm: bs },
    { id: 'cups', source: 'material', ref: pot, role: 'cups for pens and tools', qty: pots },
  ];
  if (cloth) pieces.push({ id: 'wrap', source: 'material', ref: 'old cloth', role: 'cover for the cups', qty: 1 });
  const steps = [
    { text: `Wash the fan base and the ${pot}s. Check the rims of the ${pot}s for sharp edges.`, pieces: ['stand', 'cups'], tool: 'hands', warning: pot === 'tin can' ? 'Tin can rims can be sharp: fold any sharp edge inwards before you go on.' : null },
  ];
  if (sand) steps.push({ text: 'Rub the spots where the cups will stand with sandpaper so the glue grips.', pieces: ['stand'], tool: 'sandpaper', warning: null });
  if (cloth) steps.push({ text: `Cut strips of old cloth with the ${cutterOf(tools)} and glue them around each cup.`, pieces: ['wrap', 'cups'], tool: cutterOf(tools), warning: null });
  steps.push(
    { text: `Glue the ${pots} cups upright around the hole where the pole used to go, tallest at the back.`, pieces: ['cups', 'stand'], tool: 'hot glue gun', warning: 'Hot glue burns: do not touch the nozzle or fresh glue.' },
    { text: 'Let the glue cool for 10 minutes before you put anything in.', pieces: ['cups', 'stand'], tool: null, warning: null },
  );
  const joints = [{ id: 'cups_to_stand', a: 'cups', b: 'stand', fastener: 'hot glue', tool: 'hot glue gun' }];
  if (cloth) joints.push({ id: 'wrap_to_cups', a: 'wrap', b: 'cups', fastener: 'hot glue', tool: 'hot glue gun' });
  return {
    kind: 'organiser',
    design: {
      title: 'Desk organiser',
      what_it_is: `A desk organiser: the heavy fan base keeps ${pots} ${pot} cups upright for pens, brushes and small tools.`,
      use: { place: o.place === 'shelf' || o.place === 'floor' ? o.place : 'desk', holds: 'pens, brushes and small tools' },
      size_cm: { w: bs.w, h: bs.d + 12, d: bs.h },
      pieces, joints, tools: used, steps,
    },
  };
}

function memo(ctx, o) {
  const { materials, tools } = ctx.inventory;
  const guard = guardOf(ctx.safe), cut = cutterOf(tools);
  const missing = [];
  if (!guard) missing.push('a fan guard (safe part)');
  if (!materials.includes('string')) missing.push('string');
  if (!cut) missing.push('scissors or a cutter');
  if (missing.length) return { missing };
  const gs = guard.size_cm || { w: 42, h: 42, d: 8 };
  const cloth = o.cloth && materials.includes('old cloth');
  const pieces = [
    { id: 'board', source: 'device_part', ref: guard.part, role: 'board: tuck notes and photos under the wires', qty: 1, size_cm: gs },
    { id: 'loop', source: 'material', ref: 'string', role: 'hanging loop and ties', qty: cloth ? 5 : 1 },
  ];
  if (cloth) pieces.push({ id: 'backing', source: 'material', ref: 'old cloth', role: 'backing so notes stand out', qty: 1 });
  const steps = [
    { text: `Wash and dry the ${guard.part.replace(/_/g, ' ')}. Bend back any wire end that sticks out.`, pieces: ['board'], tool: 'hands', warning: 'Wear gloves if a wire end is sharp.' },
  ];
  if (cloth) steps.push(
    { text: `Cut the old cloth into a circle a little larger than the guard, using the ${cut}.`, pieces: ['backing'], tool: cut, warning: null },
    { text: 'Lay the cloth behind the guard and tie it on at 4 points with short pieces of string.', pieces: ['backing', 'board', 'loop'], tool: 'hands', warning: null },
  );
  steps.push(
    { text: `Cut about 30 cm of string with the ${cut} and tie it to the top of the rim as a hanging loop.`, pieces: ['loop', 'board'], tool: cut, warning: null },
    { text: 'Hang it on a nail or hook and slide notes and photos under the wires.', pieces: ['board'], tool: 'hands', warning: null },
  );
  const joints = [{ id: 'loop_to_board', a: 'loop', b: 'board', fastener: 'knot around the rim', tool: 'hands' }];
  if (cloth) joints.push({ id: 'backing_to_board', a: 'backing', b: 'board', fastener: 'string ties at 4 points', tool: 'hands' });
  return {
    kind: 'memo',
    design: {
      title: 'Wall memo board',
      what_it_is: 'A round memo board: notes and photos tuck under the wires of the old fan guard.',
      use: { place: 'wall', holds: 'notes and photos' },
      size_cm: { w: gs.w, h: gs.h, d: gs.d },
      pieces, joints, tools: [cut], steps,
    },
  };
}

const BUILDERS = { planter, organiser, memo };

function build(ctx, o) {
  const preferred = o.kind || KIND_FOR_PLACE[o.place] || 'planter';
  const order = [preferred, ...Object.keys(BUILDERS).filter(k => k !== preferred)];
  const missing = [];
  for (const k of order) {
    const r = BUILDERS[k](ctx, o);
    if (r.design) {
      r.design.steps = r.design.steps.map((st, i) => ({ n: i + 1, ...st }));
      return { ...r, opts: { ...o, kind: r.kind } };
    }
    missing.push(...r.missing);
  }
  throw new NoFitError([...new Set(missing)]);
}

export const DEFAULT_OPTS = { place: null, kind: null, extraPot: false, glue: true, cloth: true, hangCm: 60 };

// ctx: { safe, inventory, preferences, answers }
export function mockPropose(ctx) {
  const told = [ctx.preferences?.place, ctx.preferences?.holds, ctx.preferences?.notes, ...(ctx.answers || []).map(a => a.answer)].filter(Boolean).join(' ');
  if (!told && !(ctx.answers || []).length) return { questions: QUESTIONS };
  const o = readOpts(told, { ...DEFAULT_OPTS });
  if (ctx.preferences?.place) o.place = ctx.preferences.place;
  return build(ctx, o);
}

// Returns { design, opts, changes } or { unchanged: reason }.
export function mockRevise(ctx, opts, request) {
  const t = String(request);
  const o = { ...DEFAULT_OPTS, ...opts };
  const before = { ...o };
  const placeOnly = readOpts(t, {});
  if (placeOnly.place) { o.place = placeOnly.place; o.kind = placeOnly.kind || KIND_FOR_PLACE[placeOnly.place]; }
  else if (placeOnly.kind) o.kind = placeOnly.kind;
  if (/\b(bigger|larger|more|another|extra|two|besar|lagi|tambah)\b/i.test(t)) o.extraPot = true;
  if (/\b(smaller|fewer|less|one pot|kecil|kurang)\b/i.test(t)) o.extraPot = false;
  if (/\b(no|without|tanpa|jangan|tak nak)\s+(hot\s+)?(glue|gam)\b/i.test(t)) o.glue = false;
  if (/\b(no|without|tanpa)\s+(cloth|kain)\b/i.test(t)) o.cloth = false;
  else if (/\b(cloth|kain|fabric)\b/i.test(t)) o.cloth = true;
  if (/\b(longer|lower|panjang|rendah)\b/i.test(t)) o.hangCm = Math.min(120, o.hangCm + 20);
  if (/\b(shorter|higher|pendek|tinggi)\b/i.test(t)) o.hangCm = Math.max(30, o.hangCm - 20);
  if (Object.keys(o).every(k => o[k] === before[k])) {
    return { unchanged: 'The offline designer did not understand that change. Try: "make it bigger", "for my desk", "hang it", "no glue", "add cloth", "longer strings".' };
  }
  const r = build(ctx, o);
  const changes = [];
  if (r.kind !== before.kind) changes.push(`Changed the design to a ${r.design.title.toLowerCase()}.`);
  if (o.extraPot !== before.extraPot) changes.push(o.extraPot ? 'Added one more container.' : 'Went back to fewer containers.');
  if (o.glue !== before.glue) changes.push(o.glue ? 'Glue is allowed again.' : 'No hot glue: only designs held with string are used.');
  if (o.cloth !== before.cloth) changes.push(o.cloth ? 'Added old cloth where the design can use it.' : 'Removed the cloth.');
  if (o.hangCm !== before.hangCm && r.kind === 'planter') changes.push(`Hanging strings are now about ${o.hangCm} cm.`);
  if (o.place !== before.place && r.design.use.place !== before.place) changes.push(`It now goes: ${r.design.use.place}.`);
  r.design.changes = changes.length ? changes : ['Rebuilt the design with your change.'];
  return r;
}
