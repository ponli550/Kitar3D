// check_design: the one place where the rules for an upcycle design live (issue #6).
// It is run by code, never by the AI, before a design is stored, drawn or sent to Hi3D.
//
// It reads the design JSON written by the upcycle agent (issue #5, src/design.js):
//   pieces[]  { id, source: "device_part" | "material", ref, ... }
//   joints[]  { a, b, fastener, tool }
//   tools[]   owned tools the design uses
//   steps[]   { n, text, pieces: [piece ids], tool, warning }
//   opens[]   optional: device parts the design takes apart (also allowed per step)
//
// A design is rejected when it
//   1. uses an item the user did not list (material or tool), or a part the device does not have;
//   2. uses an electrical part (motor, capacitor, switch, wires ...), or needs wiring or mains power;
//   3. opens a part the device file marks do_not_open.
// Every rejection names the rule, the item and where it was found, and all failures are
// reported at once so the agent can fix them in one revision.
//
// A design that passes can still carry warnings: tools that are hot or sharp get a safety
// note (plan.txt, two-agent direction, section 03, step 4). Warnings never reject.
//
// Whether the JSON has the right shape (ids, sizes, step numbers) is validateDesign's job
// in src/design.js, which calls this check for the rules.

import { HttpError } from './errors.js';

export const DESIGN_RULES = ['valid_design', 'owned_items_only', 'no_electrical_parts', 'no_opening_sealed_parts'];

// Needs no listing: everyone has hands.
const HANDS = 'hands';

// Used only when a part has no "electrical" flag in its device file. Errs towards "electrical".
const ELECTRICAL_NAME = /motor|capacitor|fuse|switch|cord|cable|wire|plug|battery|board|charger|power|psu|supply|magnetron|transformer|drive|display|lamp|bulb|led|coil|heater|element|sensor|speaker|camera/i;

// Words that mean the design needs mains power or wiring. Lamps are out (plan.txt: "Do not design lamps").
const WIRING = /\b(lamps?|lampu|light ?bulbs?|bulbs?|led|leds|wiring|rewire|rewiring|mains|power cord|plug (it )?in|socket outlet|soldering wires?)\b/i;

// Safety notes for hot or sharp tools. Matched on the tool's name.
const TOOL_WARNINGS = [
  { match: /solder/, text: 'Soldering iron: only to melt small holes in plastic, never on wires. Work by an open window or fan, the fumes are harmful. Rest it in its stand to cool.' },
  { match: /glue gun|hot glue/, text: 'Hot glue gun: the nozzle and fresh glue burn. Keep fingers clear and let the glue cool before touching it.' },
  { match: /cutter|knife|blade cutter/, text: 'Cutter: cut away from your hands, on a board, and retract the blade after use.' },
];

const norm = s => String(s ?? '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
const list = v => (v == null ? [] : Array.isArray(v) ? v : [v]);

export function isElectrical(link) {
  if (typeof link.electrical === 'boolean') return link.electrical;
  // Hazards are not used: a flame-retardant casing is hazardous but not electrical.
  return link.route === 'hazardous' || ELECTRICAL_NAME.test(link.name);
}

// Every item the design touches, with where it was found.
function collect(design) {
  const used = { parts: [], materials: [], tools: [], opens: [] };
  const add = (kind, values, where) => { for (const v of list(values)) if (v != null && v !== '') used[kind].push({ name: String(v), where }); };
  const pieces = new Map();
  for (const p of list(design.pieces)) {
    if (!p || typeof p !== 'object') continue;
    pieces.set(p.id, p);
    add(p.source === 'device_part' ? 'parts' : 'materials', p.ref, `piece ${p.id}`);
  }
  add('tools', design.tools, 'design');
  add('opens', design.opens, 'design');
  for (const [i, j] of list(design.joints).entries()) add('tools', j?.tool, `joint ${j?.id ?? i + 1}`);
  for (const [i, st] of list(design.steps).entries()) {
    const where = `step ${st?.n ?? i + 1}`;
    for (const id of list(st?.pieces)) {
      const p = pieces.get(id);
      if (p) add(p.source === 'device_part' ? 'parts' : 'materials', p.ref, where);
    }
    add('tools', st?.tool, where);
    add('opens', st?.opens, where);
  }
  used.tools = used.tools.filter(t => norm(t.name) !== HANDS);
  return used;
}

function shapeErrors(design) {
  if (!design || typeof design !== 'object' || Array.isArray(design)) return ['design is not an object'];
  const errors = [];
  if (!Array.isArray(design.pieces)) errors.push('pieces must be an array');
  else if (!design.pieces.some(p => p?.source === 'device_part')) errors.push('a design must use at least one part of the device');
  for (const k of ['tools', 'steps']) if (!Array.isArray(design[k])) errors.push(`${k} must be an array`);
  if (design.joints != null && !Array.isArray(design.joints)) errors.push('joints must be an array');
  if (design.opens != null && !Array.isArray(design.opens)) errors.push('opens must be an array');
  return errors;
}

// Safety notes for the tools this design uses, with the steps they appear in.
export function toolWarnings(design) {
  const out = [];
  const tools = [...new Set(collect(design).tools.map(t => norm(t.name)))];
  for (const w of TOOL_WARNINGS) {
    const hit = tools.filter(t => w.match.test(t));
    if (!hit.length) continue;
    const steps = list(design.steps).filter(s => s && hit.includes(norm(s.tool))).map(s => s.n);
    out.push({ tools: hit, steps, text: w.text });
  }
  return out;
}

// skipOwnership: check everything except whether materials and tools are owned (no inventory known yet).
export function checkDesign(design, { model, inventory = {}, skipOwnership = false } = {}) {
  const reasons = [];
  const reject = (rule, item, reason) => reasons.push({ rule, item, reason });

  const shape = model ? shapeErrors(design) : ['no device model to check against'];
  for (const e of shape) reject('valid_design', null, e);
  if (shape.length) return result(reasons, []);

  const links = new Map(model.links.map(l => [norm(l.name), l]));
  const owned = new Set([...list(inventory.materials), ...list(inventory.tools)].map(norm));
  owned.add(HANDS);
  const used = collect(design);
  const seen = new Set();
  const once = key => (seen.has(key) ? false : (seen.add(key), true));

  // 1. Owned items only.
  for (const kind of skipOwnership ? [] : ['materials', 'tools']) {
    const label = kind === 'tools' ? 'tool' : 'material';
    for (const { name, where } of used[kind]) {
      if (owned.has(norm(name)) || !once(`own:${norm(name)}`)) continue;
      reject('owned_items_only', name, `The ${label} "${name}" (${where}) is not in the user's inventory.`);
    }
  }
  for (const { name, where } of [...used.parts, ...used.opens]) {
    if (links.has(norm(name)) || !once(`own:part:${norm(name)}`)) continue;
    reject('owned_items_only', name, `"${name}" (${where}) is not a part of this ${model.category}.`);
  }

  // 2. No electrical parts, no wiring. Electrical parts go to scrap or recovery, never into a design.
  for (const { name, where } of used.parts) {
    const l = links.get(norm(name));
    if (!l || !isElectrical(l) || !once(`elec:${l.name}`)) continue;
    reject('no_electrical_parts', l.name, `"${l.name}" (${where}) is an electrical part. Electrical parts are never upcycled; they go to a scrap buyer or an e-waste collection centre.`);
  }
  const text = [design.title, design.what_it_is, design.use?.holds, ...list(design.steps).map(s => s?.text)].filter(x => typeof x === 'string').join(' ');
  const wiring = text.match(WIRING);
  if (wiring) reject('no_electrical_parts', wiring[0], `The design needs wiring or mains power ("${wiring[0]}"). Kitar3D designs never use electricity: no lamps, bulbs, LEDs or plugs.`);

  // 3. Parts marked do-not-open are never taken apart.
  for (const { name, where } of used.opens) {
    const l = links.get(norm(name));
    if (!l || !l.do_not_open || !once(`open:${l.name}`)) continue;
    reject('no_opening_sealed_parts', l.name, `"${l.name}" (${where}) is marked do-not-open in the device file and must not be taken apart.`);
  }

  return result(reasons, reasons.length ? [] : toolWarnings(design));
}

function result(reasons, warnings) {
  const log = DESIGN_RULES.map(rule => {
    const r = reasons.filter(x => x.rule === rule);
    return { rule, decision: r.length ? 'reject' : 'approve', reason: r.length ? r.map(x => x.reason).join(' ') : 'ok' };
  });
  return { ok: reasons.length === 0, reasons, warnings, log };
}

// For callers that make an image or a 3D model: refuses a design that has not passed.
export function assertDesignOk(design, ctx) {
  const r = checkDesign(design, ctx);
  if (!r.ok) {
    const err = new HttpError(422, `Design rejected: ${r.reasons.map(x => x.reason).join(' ')}`);
    err.reasons = r.reasons;
    throw err;
  }
  return r;
}
