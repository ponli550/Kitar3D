// 2D concept image and revise loop for an upcycle design (issue #7).
//
//   design JSON (from the upcycle agent, #5) --check (#6)--> image prompt (built in code, from the JSON only)
//     --> image service --> vision check (code decides match / mismatch)
//     --> mismatch: redraw once, then withhold the picture
//   user's typed change --> upcycle agent revises the JSON --> check --> new image
//
// The user's words never reach the image model: they go to the upcycle agent
// (reviseUpcycle), which writes a new design; the design is checked; the prompt is
// built from the checked JSON. There is one design format (src/design.js), one check
// (src/design-check.js) and one revise loop (src/upcycle.js); this file only draws.
// A missing, failing or slow image service gives a clear state, never an error.
import { randomUUID } from 'node:crypto';
import { getModel } from './library.js';
import { validateDesign, designBody, designContext, splitParts, normaliseInventory } from './design.js';
import { getUpcycle, reviseUpcycle } from './upcycle.js';
import { makeImage, imageConfigured } from './image.js';
import { checkConceptImage, llmMode } from './llm.js';
import { HttpError } from './errors.js';

export const CAPTION = 'Concept image. Your result will look rougher.';
const MAX_ATTEMPTS = 2;      // a picture that fails the vision check is redrawn once
const MAX_REVISIONS = 8;     // each revision costs AI calls and maybe an image
const MAX_CHANGE = 300;
const KEEP_IMAGES = 4;       // older versions keep their design but drop the picture, to bound memory
const MAX_CONCEPTS = 30;
export const concepts = new Map();

// Text that goes into the image prompt: letters, digits and simple punctuation only.
const clean = (s, max = 60) => String(s ?? '').replace(/[^\p{L}\p{N} ,.'()-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const label = s => clean(String(s ?? '').replace(/_/g, ' '));
const cm = s => (s ? `about ${s.w} cm wide, ${s.h} cm tall, ${s.d} cm deep` : '');

const MATERIAL = { steel: 'metal', PP: 'plastic', ABS: 'plastic', 'PC+ABS': 'plastic', aluminium: 'aluminium', glass: 'glass' };
const PLACE = { desk: 'standing on a desk', shelf: 'standing on a shelf', wall: 'mounted on a wall', floor: 'standing on the floor', hanging: 'hanging from a hook', outdoor: 'standing outdoors' };
const STRICT = 'Use strictly no materials or objects other than those listed.';

const linkOf = (model, ref) => model.links.find(l => l.name === ref);
const pieceName = p => label(p.ref);
const pieceSize = (p, model) => p.size_cm || (p.source === 'device_part' ? linkOf(model, p.ref)?.size_cm : null) || null;

function describePiece(p, model) {
  const qty = p.qty > 1 ? `${p.qty} x ` : '';
  const size = cm(pieceSize(p, model));
  if (p.source === 'device_part') {
    const link = linkOf(model, p.ref);
    const mat = MATERIAL[link?.material] || label(link?.material);
    return `${qty}the ${pieceName(p)} of an old ${label(model.category)}${mat ? ` (${mat})` : ''}${size ? `, ${size}` : ''}`;
  }
  return `${qty}${p.qty > 1 ? '' : 'a '}${pieceName(p)}${size ? `, ${size}` : ''}`;
}

// The only place an image prompt is made. Input: a design that passed validateDesign.
export function buildImagePrompt(design, model) {
  const name = Object.fromEntries(design.pieces.map(p => [p.id, pieceName(p)]));
  const joints = (design.joints || []).map(j => `${name[j.a]} joined to ${name[j.b]} with ${clean(j.fastener)}`);
  const title = clean(design.title);
  return [
    `One handmade upcycled object: a ${title.charAt(0).toLowerCase()}${title.slice(1)}, ${PLACE[design.use?.place] || 'on its own'}. Its use: holds ${clean(design.use?.holds, 80)}.`,
    `Made only from: ${design.pieces.map(p => describePiece(p, model)).join('; ')}.`,
    joints.length ? `Put together like this: ${joints.join('; ')}.` : '',
    'Style: realistic photo of a home-made object, rough handmade finish with visible cuts and knots, true to the sizes given, plain light background, soft daylight, the whole object in view.',
    'Do not show: motors, power cords, plugs, electrical wiring, switches, circuit boards, lamps or bulbs, text, logos, people or hands.',
  ].filter(Boolean).join('\n');
}

// What the vision model saw, turned into a verdict by code.
function judge(seen) {
  if (!seen?.checked) return { verdict: 'not_checked', problems: [], missing: [], note: seen?.note || 'No vision model is set up, so the picture was not checked against the design.' };
  const problems = [];
  if (!seen.shows_object) problems.push('the picture does not show the designed object');
  if (seen.electrical_visible) problems.push('the picture shows an electrical part');
  for (const x of seen.unexpected_items) problems.push(`the picture shows something not in the design: ${clean(x)}`);
  return { verdict: problems.length ? 'mismatch' : 'match', problems, missing: seen.missing_parts.map(x => clean(x)) };
}

async function step(trace, tool, run, summarise) {
  const t0 = Date.now();
  const out = await run();
  trace.push({ n: trace.length + 1, tool, result: summarise(out), ms: Date.now() - t0 });
  return out;
}

async function render(design, model, trace) {
  const base = buildImagePrompt(design, model);
  trace.push({ n: trace.length + 1, tool: 'build_prompt', result: 'built from the checked design JSON', ms: 0 });
  const partNames = design.pieces.map(p => (p.source === 'device_part' ? `${pieceName(p)} of a ${label(model.category)}` : pieceName(p)));
  let last = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const prompt = attempt === 1 ? base : `${base}\n${STRICT}`;
    const img = await step(trace, 'make_image', () => makeImage(prompt), r => (r.ok ? `${r.mime} from ${r.model}` : `${r.state}: ${r.message}`));
    if (!img.ok) return { state: img.state, message: img.message, prompt, attempts: attempt };
    const check = await step(trace, 'verify_image', async () => {
      try { return judge(await checkConceptImage({ design, partNames, image: img })); }
      catch { return judge({ checked: false, note: 'The vision check failed, so the picture was not checked against the design.' }); }
    }, c => (c.problems.length ? `${c.verdict}: ${c.problems.join('; ')}` : c.verdict));
    last = { check, prompt };
    if (check.verdict !== 'mismatch') return { state: 'ready', mime: img.mime, base64: img.base64, caption: CAPTION, prompt, attempts: attempt, check };
  }
  return { state: 'check_failed', attempts: MAX_ATTEMPTS, prompt: last.prompt, check: last.check,
    message: `${MAX_ATTEMPTS} pictures did not match the design, so none is shown. The design is saved: type a change, or carry on without a picture.` };
}

// A plain drawing made by code from the design, for when there is no picture.
export function sketchSvg(design, model) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const sizes = design.pieces.map(p => pieceSize(p, model) || { w: 10, h: 10, d: 10 });
  const scale = Math.min(3, 160 / Math.max(...sizes.map(s => Math.max(s.w, s.h))));
  let x = 20; const boxes = [];
  design.pieces.forEach((p, i) => {
    const w = Math.max(24, sizes[i].w * scale), h = Math.max(16, sizes[i].h * scale);
    boxes.push(`<rect x="${x}" y="${190 - h}" width="${w}" height="${h}" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>`
      + `<text x="${x}" y="210" font-size="12">${esc(p.id)}</text><text x="${x}" y="225" font-size="10" opacity="0.7">${esc(pieceName(p))}</text>`);
    x += w + 24;
  });
  const joints = design.joints || [];
  const joins = joints.map((j, i) => `<text x="20" y="${250 + i * 16}" font-size="11">${esc(`${j.a} joined to ${j.b} (${clean(j.fastener)})`)}</text>`);
  const width = Math.max(320, x), height = 262 + joints.length * 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="sans-serif" fill="currentColor">`
    + `<text x="20" y="20" font-size="14">${esc(design.title)} (sketch drawn from the design, not to scale)</text>${boxes.join('')}${joins.join('')}</svg>`;
}

function view(c, extra = {}) {
  const v = c.versions.at(-1);
  const model = getModel(c.model_id);
  return {
    concept_id: c.id, upcycle_id: c.upcycle_id, model_id: c.model_id, version: v.version, design: v.design, inventory: c.inventory,
    image: v.image, revision: extra.revision ?? null, sketch_svg: sketchSvg(v.design, model),
    history: c.versions.map(h => ({ version: h.version, change: h.change, summary: h.summary, image_state: h.image.state, has_image: !!h.image.base64 })),
    revisions_left: c.upcycle_id ? MAX_REVISIONS - c.revisions : 0,
    services: { image: imageConfigured(), ai: llmMode() },
    trace: extra.trace ?? [],
  };
}

function pushVersion(c, design, image, change = null, summary = null) {
  c.versions.push({ version: c.versions.length + 1, design, image, change, summary });
  for (const old of c.versions.slice(0, -KEEP_IMAGES)) if (old.image.base64) old.image = { ...old.image, base64: null, dropped: true };
}

function loadModel(id) {
  const model = id ? getModel(id) : null;
  if (!model) throw new HttpError(404, 'Unknown model_id. Send the appliance model the design is made from.');
  return model;
}

function newConcept(fields) {
  if (concepts.size >= MAX_CONCEPTS) concepts.delete(concepts.keys().next().value);
  const c = { id: randomUUID(), revisions: 0, versions: [], ...fields };
  concepts.set(c.id, c);
  return c;
}

// Start from the upcycle agent's latest design (upcycle_id), which is how the app uses it.
// A design JSON can also be sent directly (with model_id and inventory) to draw it once;
// such a concept cannot be revised, because revisions go through the agent.
export async function startConcept({ upcycle_id, design, inventory, model_id } = {}) {
  if (upcycle_id) {
    const u = getUpcycle(upcycle_id);
    if (!u.design) throw new HttpError(409, 'The upcycle agent has no design yet. Answer its questions first.');
    const model = loadModel(u.model_id);
    const trace = [{ n: 1, tool: 'check_design', result: 'passed (checked by the upcycle agent when stored)', ms: 0 }];
    const c = newConcept({ upcycle_id, model_id: model.id, inventory: u.inventory });
    pushVersion(c, u.design, await render(u.design, model, trace));
    return view(c, { trace });
  }
  const model = loadModel(model_id ?? design?.model_id);
  const inv = normaliseInventory(inventory ?? { materials: [], tools: [] });
  if (inv.errors.length) throw new HttpError(400, inv.errors.join('; '));
  const body = designBody(design);
  const errors = validateDesign(body, { ...designContext(model, splitParts(model)), inventory: inv.inventory });
  const trace = [{ n: 1, tool: 'check_design', result: errors.length ? `rejected: ${errors.join('; ')}` : 'passed', ms: 0 }];
  if (errors.length) throw new HttpError(422, `The design failed the checks: ${errors.join('; ')}`);
  const c = newConcept({ upcycle_id: null, model_id: model.id, inventory: inv.inventory });
  pushVersion(c, body, await render(body, model, trace));
  return view(c, { trace });
}

export async function reviseConcept({ concept_id, change } = {}) {
  const c = concepts.get(concept_id);
  if (!c) throw new HttpError(404, 'Unknown concept_id. Call POST /api/concept first.');
  const text = typeof change === 'string' ? change.trim() : '';
  if (!text || text.length > MAX_CHANGE) throw new HttpError(400, `change must be 1-${MAX_CHANGE} characters.`);
  if (!c.upcycle_id) throw new HttpError(409, 'This concept was drawn from a design sent directly. Start it from an upcycle session (upcycle_id) to revise it.');
  if (c.revisions >= MAX_REVISIONS) throw new HttpError(429, `This design has had ${MAX_REVISIONS} revisions, the most allowed. Start a new one.`);
  const model = getModel(c.model_id);
  const trace = [];
  const keep = revision => view(c, { revision: { change: text, ...revision }, trace });

  c.revisions++; // every revision that reaches the agent counts, applied or not
  let u;
  try {
    u = await step(trace, 'revise_design', () => reviseUpcycle({ upcycle_id: c.upcycle_id, request: text }),
      r => (r.changed ? `revision ${r.design.revision} by ${r.design.source}` : `unchanged: ${r.message || 'no change made'}`));
  } catch (err) {
    return keep({ state: 'failed', message: err.status && err.status < 500 ? err.message : 'The agent could not revise the design just now. Try again. The current design and picture are kept.' });
  }
  if (!u.changed) {
    return keep({ state: 'unchanged', message: u.message || 'That change could not be made within the rules (only parts that are not electrical, and only what you have). The current design and picture are kept.' });
  }
  const summary = (u.design.changes || []).join(' ');
  pushVersion(c, u.design, await render(u.design, model, trace), text, summary);
  return view(c, { revision: { state: 'applied', change: text, summary }, trace });
}

// One version, with its picture if still kept: for the history strip, and for Hi3D once the user approves a picture.
export function getConcept({ concept_id, version } = {}) {
  const c = concepts.get(concept_id);
  if (!c) throw new HttpError(404, 'Unknown concept_id.');
  const v = version == null ? c.versions.at(-1) : c.versions.find(x => x.version === Number(version));
  if (!v) throw new HttpError(404, `No version ${version}.`);
  return { concept_id: c.id, upcycle_id: c.upcycle_id, model_id: c.model_id, version: v.version, design: v.design, image: v.image, change: v.change, summary: v.summary, sketch_svg: sketchSvg(v.design, getModel(c.model_id)) };
}
