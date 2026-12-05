// The upcycle design JSON: its shape, the check that guards every write, and
// the split of a device into parts that may be used and parts that may not.
//
// The AI writes the design body (what it is, pieces, joints, tools, steps).
// Code adds everything else (id, revision, source, recovery, leftover) and
// rejects any write that fails validateDesign; the agent then has to retry.
//
// The validator checks the shape, the references between pieces, joints and
// steps, keeps electrical parts out, and, when the inventory is given, that every
// material and tool is one the user owns. Whether each tool is used safely
// (soldering iron, hot glue) is left to the design check (issue #6).

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DATA_DIR } from './library.js';
import { recycleLinks } from './links.js';

export const DESIGN_SCHEMA = 'kitar3d.design/1';
export const PLACES = ['desk', 'shelf', 'wall', 'hanging', 'floor', 'outdoor'];
export const PIECE_SOURCES = ['device_part', 'material'];
export const HANDS = 'hands';
export const LIMITS = { pieces: 20, joints: 20, steps: 12, minSteps: 2, text: 300, short: 80, sizeCm: 300, items: 30, itemLength: 40 };

// Words that mean the design needs mains power or wiring. Lamps are out (plan.txt: "Do not design lamps").
const WIRING_RE = /\b(lamps?|lampu|light ?bulbs?|bulbs?|led|leds|wiring|rewire|rewiring|mains|power cord|plug (it )?in|socket outlet|soldering wires?)\b/i;

const defaults = JSON.parse(readFileSync(path.join(DATA_DIR, 'inventory.json'), 'utf8'));
export const defaultInventory = () => ({ materials: [...defaults.materials], tools: [...defaults.tools] });

// ---- parts ----

// Prefer the flag in the model file; fall back to the part's name and route for files that do not have it yet.
const ELECTRICAL_NAME_RE = /(motor$|^motor|capacitor|fuse|cord|cable|wire|switch|battery|board|power_supply|psu|charger|magnetron|transformer|compressor|heating_element|thermostat|display_panel)/;
export function isElectrical(link) {
  if (typeof link.electrical === 'boolean') return link.electrical;
  return link.route === 'hazardous' || ELECTRICAL_NAME_RE.test(link.name) || /copper/.test(link.material || '');
}

const HOUSEHOLD = ['household'];

// Where an electrical part goes. Households may sell a copper motor to a scrap buyer
// (plan.txt, section 06); government and schools send everything to licensed recovery (AM 2.7, 14.1).
function recoveryFor(link, orgType) {
  const [ewaste, scrap] = recycleLinks();
  const copperMotor = /motor/.test(link.name) && /copper/.test(link.material || '');
  if (copperMotor && HOUSEHOLD.includes(orgType)) {
    return { part: link.name, route: 'metal', where: 'scrap metal buyer (kedai besi buruk)', link: { ...scrap, from_template: true } };
  }
  return { part: link.name, route: 'licensed_recovery', where: 'registered e-waste collection centre or licensed recovery facility', link: { ...ewaste, from_template: true } };
}

// Split a device: safe parts go to the agent, electrical parts never do.
export function splitParts(model, orgType = 'household') {
  if (model.high_voltage) {
    return { safe: [], electrical: model.links.filter(l => l.level !== 'material').map(l => recoveryFor(l, 'government')), sealed: true };
  }
  const safe = [], electrical = [];
  for (const l of model.links) {
    if (l.level === 'material') continue;
    if (isElectrical(l) || l.do_not_open || l.data_bearing) electrical.push(recoveryFor(l, orgType));
    else safe.push({ part: l.name, material: l.material || null, marking: l.marking || '', mass_kg: l.mass_kg ?? null, size_cm: l.size_cm || null, size_estimated: !!l.size_estimated, route: l.route || null });
  }
  return { safe, electrical, sealed: false };
}

// Safe parts the design did not use: back to the route in the model file.
export function leftoverFor(design, split) {
  const used = new Set(design.pieces.filter(p => p.source === 'device_part').map(p => p.ref));
  const where = { plastic: 'plastic recycler', metal: 'scrap metal buyer (kedai besi buruk)', reuse: 'keep or give away' };
  return split.safe.filter(p => !used.has(p.part)).map(p => ({ part: p.part, route: p.route || 'licensed_recovery', where: where[p.route] || 'registered e-waste collection centre' }));
}

// ---- inventory ----

const cleanItem = s => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, LIMITS.itemLength);

export function normaliseInventory(inv) {
  const errors = [];
  if (!inv || typeof inv !== 'object') return { errors: ['inventory must be an object with materials and tools'] };
  const out = {};
  for (const k of ['materials', 'tools']) {
    if (!Array.isArray(inv[k])) { errors.push(`inventory.${k} must be an array of strings`); continue; }
    const list = [...new Set(inv[k].filter(x => typeof x === 'string').map(cleanItem).filter(Boolean))].filter(x => x !== HANDS);
    if (list.length > LIMITS.items) errors.push(`inventory.${k} has more than ${LIMITS.items} items`);
    out[k] = list.slice(0, LIMITS.items);
  }
  return errors.length ? { errors } : { inventory: out, errors: [] };
}

// ---- validator ----

const isStr = (v, max = LIMITS.text, min = 1) => typeof v === 'string' && v.trim().length >= min && v.length <= max;
const isSize = s => s && typeof s === 'object' && ['w', 'h', 'd'].every(k => typeof s[k] === 'number' && s[k] > 0 && s[k] <= LIMITS.sizeCm);

// Returns a list of errors; empty means the design body may be stored.
// ctx.parts:      every part name in the device model
// ctx.electrical: part names that must never appear
// ctx.inventory:  optional {materials, tools} the user owns
export function validateDesign(d, ctx) {
  const errors = [];
  const e = m => errors.push(m);
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['design is not an object'];

  if (!isStr(d.title, LIMITS.short, 3)) e(`title must be text of 3 to ${LIMITS.short} characters`);
  if (!isStr(d.what_it_is, LIMITS.text, 10)) e(`what_it_is must be one or two sentences (10 to ${LIMITS.text} characters)`);
  if (!d.use || typeof d.use !== 'object') e('use must be an object with place and holds');
  else {
    if (!PLACES.includes(d.use.place)) e(`use.place must be one of ${PLACES.join(', ')}`);
    if (!isStr(d.use.holds, LIMITS.short)) e(`use.holds must be short text (what it holds or does)`);
  }
  if (!isSize(d.size_cm)) e(`size_cm must be {w, h, d} in centimetres, each above 0 and at most ${LIMITS.sizeCm}`);

  // tools
  const tools = new Set([HANDS]);
  if (!Array.isArray(d.tools)) e('tools must be an array of tool names');
  else for (const t of d.tools) {
    if (!isStr(t, LIMITS.itemLength)) e('every tool must be a short name');
    else {
      tools.add(cleanItem(t));
      if (ctx.inventory && cleanItem(t) !== HANDS && !ctx.inventory.tools.includes(cleanItem(t))) e(`tool ${t} is not one the user owns (owned: ${ctx.inventory.tools.join(', ') || 'none'})`);
    }
  }
  const toolOk = t => t === null || (typeof t === 'string' && tools.has(cleanItem(t)));

  // pieces
  const ids = new Set();
  const electrical = new Set(ctx.electrical || []);
  const parts = new Set(ctx.parts || []);
  if (!Array.isArray(d.pieces) || !d.pieces.length) e('pieces must be a non-empty array');
  else {
    if (d.pieces.length > LIMITS.pieces) e(`at most ${LIMITS.pieces} pieces`);
    for (const [i, p] of d.pieces.entries()) {
      const at = `pieces[${i}]`;
      if (!p || typeof p !== 'object') { e(`${at} is not an object`); continue; }
      if (!isStr(p.id, LIMITS.itemLength) || !/^[a-z0-9_]+$/.test(p.id)) e(`${at}.id must be snake_case`);
      else if (ids.has(p.id)) e(`${at}.id ${p.id} is used twice`);
      else ids.add(p.id);
      if (!PIECE_SOURCES.includes(p.source)) e(`${at}.source must be one of ${PIECE_SOURCES.join(', ')}`);
      if (!isStr(p.ref, LIMITS.short)) e(`${at}.ref must name the device part or the material`);
      if (!isStr(p.role, LIMITS.short)) e(`${at}.role must say what the piece does`);
      if (!Number.isInteger(p.qty) || p.qty < 1 || p.qty > 20) e(`${at}.qty must be a whole number from 1 to 20`);
      if (p.size_cm != null && !isSize(p.size_cm)) e(`${at}.size_cm must be {w, h, d} in centimetres or left out`);
      if (p.source === 'material' && typeof p.ref === 'string' && ctx.inventory && !ctx.inventory.materials.includes(cleanItem(p.ref))) {
        e(`${at} uses ${p.ref}, which the user does not own (owned: ${ctx.inventory.materials.join(', ') || 'none'})`);
      }
      if (p.source === 'device_part' && typeof p.ref === 'string') {
        if (electrical.has(p.ref)) e(`${at} uses the electrical part ${p.ref}. Electrical parts never enter a design; they go to recovery`);
        else if (!parts.has(p.ref)) e(`${at}.ref ${p.ref} is not a safe part of this device (safe parts: ${[...parts].filter(x => !electrical.has(x)).join(', ')})`);
      }
    }
    if (!d.pieces.some(p => p?.source === 'device_part')) e('the design must use at least one part of the device');
  }

  // joints
  if (!Array.isArray(d.joints)) e('joints must be an array (empty if nothing is joined)');
  else {
    if (d.joints.length > LIMITS.joints) e(`at most ${LIMITS.joints} joints`);
    const jids = new Set();
    for (const [i, j] of d.joints.entries()) {
      const at = `joints[${i}]`;
      if (!j || typeof j !== 'object') { e(`${at} is not an object`); continue; }
      if (!isStr(j.id, LIMITS.itemLength) || jids.has(j.id)) e(`${at}.id must be unique text`); else jids.add(j.id);
      if (!ids.has(j.a) || !ids.has(j.b)) e(`${at} must join two piece ids (a and b)`);
      else if (j.a === j.b) e(`${at} joins a piece to itself`);
      if (!isStr(j.fastener, LIMITS.short)) e(`${at}.fastener must say how they are held (string, hot glue, screw, tie...)`);
      if (!toolOk(j.tool)) e(`${at}.tool ${j.tool} is not in the design's tools list (or "hands")`);
    }
  }

  // steps
  if (!Array.isArray(d.steps)) e('steps must be an array');
  else {
    if (d.steps.length < LIMITS.minSteps || d.steps.length > LIMITS.steps) e(`between ${LIMITS.minSteps} and ${LIMITS.steps} steps`);
    const covered = new Set();
    for (const [i, s] of d.steps.entries()) {
      const at = `steps[${i}]`;
      if (!s || typeof s !== 'object') { e(`${at} is not an object`); continue; }
      if (s.n !== i + 1) e(`${at}.n must be ${i + 1}`);
      if (!isStr(s.text, LIMITS.text, 5)) e(`${at}.text must be one instruction`);
      if (!Array.isArray(s.pieces) || s.pieces.some(id => !ids.has(id))) e(`${at}.pieces must list piece ids`);
      else s.pieces.forEach(id => covered.add(id));
      if (!toolOk(s.tool ?? null)) e(`${at}.tool ${s.tool} is not in the design's tools list (or "hands")`);
      if (s.warning != null && !isStr(s.warning, LIMITS.text)) e(`${at}.warning must be text or null`);
    }
    const unused = [...ids].filter(id => !covered.has(id));
    if (unused.length) e(`pieces never used in a step: ${unused.join(', ')}`);
  }

  // no wiring, no lamps
  const text = [d.title, d.what_it_is, d.use?.holds, ...(Array.isArray(d.steps) ? d.steps.map(s => s?.text) : [])].filter(x => typeof x === 'string').join(' ');
  if (WIRING_RE.test(text)) e('the design needs wiring or mains power (lamps, bulbs, LEDs, plugs). Kitar3D designs never use electricity');

  if (d.changes != null && (!Array.isArray(d.changes) || d.changes.some(c => !isStr(c, LIMITS.text)))) e('changes must be a list of short sentences');
  return errors;
}

// Only the fields the AI may write. Anything else it sends is dropped, never trusted.
const AI_FIELDS = ['title', 'what_it_is', 'use', 'size_cm', 'pieces', 'joints', 'tools', 'steps', 'changes'];
export function designBody(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const out = {};
  for (const k of AI_FIELDS) if (k in raw) out[k] = structuredClone(raw[k]);
  if (Array.isArray(out.tools)) out.tools = [...new Set(out.tools.map(cleanItem))];
  return out;
}

export function designContext(model, split) {
  return { parts: model.links.map(l => l.name), electrical: split.electrical.map(x => x.part).concat(model.links.filter(l => !split.safe.some(s => s.part === l.name)).map(l => l.name)) };
}
