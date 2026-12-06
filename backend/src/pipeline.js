// The pipeline, without HTTP: perceive -> match a model -> run an aspect ->
// hooks -> patched model. The server and the tests both call these.
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { validateItem, validateSuggestion, ASPECTS } from './contracts.js';
import { perceive } from './llm.js';
import { matchModel, getModel, categories, factors, DATA_DIR } from './library.js';
import { recycleLinks } from './links.js';
import { aspects, nextAspect, pathsFor, WHAT_IF } from './aspects/index.js';
import { assess } from './aspects/total-loss.js';
import { runHooks, applyPatch } from './hooks.js';
import { handoverFor, whatIf } from './worth.js';
import { checkDesign } from './design-check.js';
import { HttpError } from './errors.js';
import { matchType, catalogueSize, catalogueBasis } from './catalogue.js';

export const sessions = new Map();
const FEEDBACK_FILE = process.env.FEEDBACK_FILE || path.join(DATA_DIR, 'feedback.jsonl');

// Mood for the mascot the front end will draw. One word, decided by code.
function face(decision) {
  return { mood: { approve: 'happy', rewrite: 'happy', ask: 'curious', deny: 'warning', unknown: 'confused', done: 'proud', next: 'thinking' }[decision] || 'idle' };
}

export { HttpError };

const ORG_TYPES = ['household', 'government', 'school', 'company', 'ngo'];

// An item with no parts file still gets an answer: what is safe to do with any e-waste, written by code.
// No parts, masses or prices are given, because there is no sourced file to take them from.
function unknownItem(item) {
  return {
    type: matchType(item?.category), catalogue: { size: catalogueSize(), basis: catalogueBasis() },
    known: categories(),
    steps: [
      { title: 'Do not open it', text: 'Kitar3D has no parts file for this kind of device, so it cannot say which parts are safe to touch. Some devices hold a charge or contain mercury, lead or lithium.' },
      { title: 'Do not bin it or burn it', text: factors.legal.landfill },
      { title: 'Take it whole to e-waste collection', text: 'A registered collection centre or a licensed recovery facility takes whole devices, working or not.' },
    ],
    law_source: factors.legal.source,
    link: recycleLinks()[0],
  };
}

export async function analyze({ image_base64, mime, text, org_type = 'household' }) {
  if (!ORG_TYPES.includes(org_type)) throw new HttpError(400, `org_type must be one of ${ORG_TYPES.join(', ')}.`);
  if (!image_base64 && !text) throw new HttpError(400, 'Send image_base64, text, or both.');
  const item = await perceive({ imageBase64: image_base64, mime, text, known: categories() });
  const errors = validateItem(item);
  if (errors.length) throw new HttpError(502, `The AI returned an invalid item: ${errors.join('; ')}`);
  const { model, match } = matchModel(item);
  const session_id = randomUUID();
  sessions.set(session_id, { item, model_id: model?.id ?? null, text: text || '', org_type, history: [] });
  return {
    session_id, item, model_id: model?.id ?? null, match,
    kind: model?.kind ?? null,
    aspects: model ? pathsFor(model) : [],
    what_if: model ? WHAT_IF : [],
    message: model ? null : 'No 3D model for this kind of item yet.',
    unknown: model ? null : unknownItem(item),
    face: face(model ? 'next' : 'unknown'),
  };
}

export async function runAspect(name, { session_id, text, confirm, inventory }) {
  if (!ASPECTS.includes(name)) throw new HttpError(404, `Unknown aspect ${name}.`);
  const session = sessions.get(session_id);
  if (!session) throw new HttpError(404, 'Unknown session_id. Call /api/analyze first.');
  if (!session.model_id) throw new HttpError(409, 'No model matched this item, so no aspect can run.');
  if (text) session.text = text;
  if (inventory && typeof inventory === 'object') session.inventory = inventory;
  const model = getModel(session.model_id);
  if (name === 'repair' && model.kind === 'total_loss') throw new HttpError(409, 'This device is written off. Repair is not offered.');
  const proposed = await aspects[name]({ item: session.item, model, text: session.text, org_type: session.org_type });
  const errors = validateSuggestion(proposed);
  if (errors.length) throw new HttpError(502, `Invalid suggestion: ${errors.join('; ')}`);
  const { decision, suggestion, log } = runHooks({ suggestion: proposed, item: session.item, model, confirm: confirm || {}, inventory: session.inventory || {} });
  session.history.push({ aspect: name, decision });
  const overview = model.kind === 'total_loss' ? assess(model, { withhold: suggestion.withheld_parts || [], usedParts: suggestion.recipes ? [...new Set(suggestion.recipes.flatMap(r => r.uses))] : undefined }) : undefined;
  // Repair only: the 50% rule's result, and the hand-over to the upcycle agent when it is not worth fixing.
  const worth = suggestion.worth ?? null;
  return { overview, session_id, aspect: name, decision, suggestion, worth, handover: handoverFor(worth, session_id), hook_log: log, model: applyPatch(model, suggestion.patch), face: face(decision) };
}

const OUTCOMES = ['worked', 'not_worked', 'skipped'];

export function feedback({ session_id, aspect, outcome, note }) {
  const session = sessions.get(session_id);
  if (!session) throw new HttpError(404, 'Unknown session_id.');
  if (!ASPECTS.includes(aspect) || !OUTCOMES.includes(outcome)) throw new HttpError(400, `aspect must be a known aspect and outcome one of ${OUTCOMES.join(', ')}.`);
  appendFileSync(FEEDBACK_FILE, JSON.stringify({ at: new Date().toISOString(), category: session.item.category, model_id: session.model_id, aspect, outcome, note: String(note || '').slice(0, 500) }) + '\n');
  const next = outcome === 'worked' ? null : nextAspect(aspect, null, pathsFor(getModel(session.model_id)));
  return { saved: true, next_aspect: next, face: face(outcome === 'worked' ? 'done' : 'next') };
}

// The agent loop opens a session once it has identified the item, so the
// other aspects (/api/aspect/upcycle and the rest) work on the same item.
export function openSession({ item, model_id, text = '', org_type = 'household' }) {
  const session_id = randomUUID();
  sessions.set(session_id, { item, model_id, text, org_type, history: [] });
  return session_id;
}

// Read-only view of an analyze session, for agents that start from one (the upcycle agent).
export function getSession(session_id) {
  const s = sessions.get(session_id);
  return s ? { item: s.item, model_id: s.model_id, org_type: s.org_type, text: s.text } : null;
}

// Test seam: point a session at a device without going through the AI.
export function __setModelForTest(session_id, model_id, item) {
  const s = sessions.get(session_id);
  s.model_id = model_id; if (item) s.item = item;
}

// POST /api/design/check: the same check the hooks run, for the upcycle agent and the page.
export function designCheck({ session_id, model_id, design, inventory }) {
  const session = session_id ? sessions.get(session_id) : null;
  if (session_id && !session) throw new HttpError(404, 'Unknown session_id.');
  const id = session ? session.model_id : model_id;
  const model = id ? getModel(id) : null;
  if (!model) throw new HttpError(404, 'Give a session_id with a matched model, or a known model_id.');
  const inv = inventory || session?.inventory || {};
  if (session && inventory) session.inventory = inventory;
  return checkDesign(design, { model, inventory: inv });
}

// The 50% rule run again with prices the user typed. Code only: no AI call, and no session is changed.
export function worthWhatIf({ model_id, fault_id, ...changes } = {}) {
  const model = typeof model_id === 'string' ? getModel(model_id) : null;
  if (!model) throw new HttpError(404, 'Unknown model_id.');
  const fault = model.faults.find(f => f.id === fault_id);
  if (!fault) throw new HttpError(404, `No fault ${fault_id} in ${model.id}.`);
  const out = whatIf(model, fault, changes);
  if (out.errors) throw new HttpError(400, out.errors.join(' '));
  return { model_id: model.id, ...out };
}
