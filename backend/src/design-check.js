// check_design: the upcycle design is checked by code, not by the AI, before
// any image or 3D model is made from it (issue #6).
//
// A design is rejected when it
//   1. uses an item the user did not list (material or tool), or a part the device does not have;
//   2. uses an electrical part (motor, capacitor, switch, wires ...);
//   3. opens a part the device file marks do_not_open.
// Every rejection names the rule, the item and the reason. All failures are
// reported at once so the agent can fix them in one revision.
//
// Design shape read here (provisional until the full schema of issue #5 lands;
// only these fields are checked, anything else is ignored):
// {
//   "title": "Hanging planter",
//   "parts":     ["front_guard", { "part": "blade", "opens": false }],  // parts of the device
//   "materials": ["plastic jar", "string"],                              // from the user's inventory
//   "tools":     ["scissors"],                                           // from the user's inventory
//   "opens":     [],                                                     // parts taken apart (as in upcycle.json)
//   "steps": [{ "n": 1, "text": "...", "parts": [], "materials": [], "tools": [], "opens": "motor_housing" }]
// }
// Inventory: { "materials": ["plastic jar", ...], "tools": ["scissors", ...] }

import { HttpError } from './errors.js';

export const DESIGN_RULES = ['valid_design', 'owned_items_only', 'no_electrical_parts', 'no_opening_sealed_parts'];

// Needs no listing: everyone has hands.
const ALWAYS_OWNED = new Set(['hands']);

// Used only when a part has no "electrical" flag in its device file. Errs towards "electrical".
const ELECTRICAL_NAME = /motor|capacitor|fuse|switch|cord|cable|wire|plug|battery|board|charger|power|psu|supply|magnetron|transformer|drive|display|lamp|bulb|led|coil|heater|element|sensor|speaker|camera/i;

const norm = s => String(s ?? '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
const list = v => (v == null ? [] : Array.isArray(v) ? v : [v]);
const partName = p => (p && typeof p === 'object' ? p.part ?? p.name : p);

export function isElectrical(link) {
  if (typeof link.electrical === 'boolean') return link.electrical;
  // Hazards are not used: a flame-retardant casing is hazardous but not electrical.
  return link.route === 'hazardous' || ELECTRICAL_NAME.test(link.name);
}

// Every item the design touches, with where it was found.
function collect(design) {
  const used = { parts: [], materials: [], tools: [], opens: [] };
  const add = (kind, values, where) => { for (const v of list(values)) used[kind].push({ name: kind === 'parts' ? partName(v) : v, where }); };
  add('parts', design.parts, 'design');
  add('materials', design.materials, 'design');
  add('tools', design.tools, 'design');
  add('opens', design.opens, 'design');
  for (const p of list(design.parts)) if (p && typeof p === 'object' && p.opens === true) used.opens.push({ name: partName(p), where: 'design' });
  for (const [i, st] of list(design.steps).entries()) {
    const where = `step ${st?.n ?? i + 1}`;
    add('parts', st?.parts ?? st?.part, where);
    add('materials', st?.materials, where);
    add('tools', st?.tools ?? st?.tool, where);
    add('opens', st?.opens, where);
  }
  return used;
}

function shapeErrors(design) {
  if (!design || typeof design !== 'object' || Array.isArray(design)) return ['design is not an object'];
  const errors = [];
  for (const k of ['parts', 'materials', 'tools', 'steps']) if (!Array.isArray(design[k])) errors.push(`${k} must be an array`);
  if (design.opens != null && !Array.isArray(design.opens)) errors.push('opens must be an array');
  if (Array.isArray(design.parts) && !design.parts.length) errors.push('a design must use at least one part of the device');
  return errors;
}

export function checkDesign(design, { model, inventory = {} } = {}) {
  const reasons = [];
  const reject = (rule, item, reason) => reasons.push({ rule, item, reason });

  const shape = model ? shapeErrors(design) : ['no device model to check against'];
  for (const e of shape) reject('valid_design', null, e);
  if (shape.length) return result(reasons);

  const links = new Map(model.links.map(l => [norm(l.name), l]));
  const owned = new Set([...list(inventory.materials), ...list(inventory.tools)].map(norm));
  for (const t of ALWAYS_OWNED) owned.add(t);
  const used = collect(design);
  const seen = new Set();
  const once = key => (seen.has(key) ? false : (seen.add(key), true));

  // 1. Owned items only.
  for (const kind of ['materials', 'tools']) {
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

  // 2. No electrical parts. They go to scrap or licensed recovery, never into a design.
  for (const { name, where } of used.parts) {
    const l = links.get(norm(name));
    if (!l || !isElectrical(l) || !once(`elec:${l.name}`)) continue;
    reject('no_electrical_parts', l.name, `"${l.name}" (${where}) is an electrical part. Electrical parts are never upcycled; they go to a scrap buyer or an e-waste collection centre.`);
  }

  // 3. Parts marked do-not-open are never taken apart.
  for (const { name, where } of used.opens) {
    const l = links.get(norm(name));
    if (!l || !l.do_not_open || !once(`open:${l.name}`)) continue;
    reject('no_opening_sealed_parts', l.name, `"${l.name}" (${where}) is marked do-not-open in the device file and must not be taken apart.`);
  }

  return result(reasons);
}

function result(reasons) {
  const log = DESIGN_RULES.map(rule => {
    const r = reasons.filter(x => x.rule === rule);
    return { rule, decision: r.length ? 'reject' : 'approve', reason: r.length ? r.map(x => x.reason).join(' ') : 'ok' };
  });
  return { ok: reasons.length === 0, reasons, log };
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
