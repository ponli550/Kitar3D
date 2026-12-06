// Agent 2: the upcycle agent (plan.txt, "TWO AGENTS", section 03; issue #5).
//
//   start   split the device: electrical parts -> recovery, safe parts -> the agent
//           take the user's inventory (materials and tools they own) and preferences
//   agent   asks at most 2 questions, then writes a design JSON
//   check   validateDesign rejects a bad write; the agent retries (3 tries a turn)
//   revise  the user says what to change; the agent writes revision n+1
//
// Every step is appended to a trace that is returned with each answer.
// With no ILMU key, or when the model keeps failing the check, a fixed offline
// designer answers instead, and the trace and the design say so.
import { randomUUID } from 'node:crypto';
import { chatJson, llmMode } from './llm.js';
import { reviewDesign } from './design-review.js';
import { checkDesign } from './design-check.js';
import { stability } from './stability.js';
import { getModel } from './library.js';
import { getSession } from './pipeline.js';
import { HttpError } from './errors.js';
import {
  DESIGN_SCHEMA, PLACES, LIMITS, HANDS, splitParts, leftoverFor, normaliseInventory,
  validateDesign, designBody, designContext, defaultInventory, toolWarnings,
} from './design.js';
import { mockPropose, mockRevise, NoFitError, DEFAULT_OPTS } from './design-mock.js';

export const sessions = new Map();
const MAX_ATTEMPTS = 3;   // design writes per turn before falling back
const MAX_QUESTIONS = 2;  // questions the agent may ask in total
const MAX_REVISIONS = 10;
// Times the reviewer may send a first design back. Measured on 6 Dec 2026 with two allowed, over four real designs: the
// second redraft never raised the best score, and each one added about 8 seconds. One is kept.
const MAX_REDRAFTS = 1;
const REVIEW_BUDGET_MS = 60000; // no new redraft is started after this long in the review loop
const ORG_TYPES = ['household', 'government', 'school', 'company', 'ngo'];

export const inventoryDefaults = () => ({ ...defaultInventory(), note: 'Tick what you have and add your own. Hands are always available.' });

// ---- prompts (real model only) ----

function systemPrompt(sess, mode) {
  const safe = sess.split.safe.map(p => ({ part: p.part, material: p.material, size_cm: p.size_cm }));
  const blocked = sess.ctx.electrical;
  return `You are the Kitar3D upcycle designer. A broken ${sess.category} is not worth repairing.
${mode === 'revise' ? 'You revise an existing design the user wants changed.' : 'Design ONE simple, useful object a person can build at home.'}
Safe parts of the device (the only device parts you may use): ${JSON.stringify(safe)}
Parts you must never use or suggest reusing (electrical or sealed; they go to recovery): ${JSON.stringify(blocked)}
Materials the user owns: ${JSON.stringify(sess.inventory.materials)}
Tools the user owns: ${JSON.stringify(sess.inventory.tools)} (hands are always available: write "hands")
Design like a product designer, not like a recycling leaflet:
- Give it one clear everyday job, and let each part's shape be the reason it is used (a round guard frames or holds, a pole lifts, a wide base steadies).
- Make the proportions look intended, and give it a short name a person could say out loud.
- If the user has not asked for a particular thing, pass over the first idea that comes to mind and offer the one a stranger would want to own.
Rules:
- Use only the safe parts, owned materials and owned tools above. Do not add paint, nails, wood, screws or anything not listed.
- Nothing that needs electricity or wiring: no lamps, lights, LEDs, motors or plugs.
- 2 to ${LIMITS.steps} steps a beginner can follow. Sizes in centimetres, based on the part sizes given.
- A program computes whether the object stands up from each piece's size_cm, rests_on and offset_cm, and the part masses. Give all three for every piece, truthfully. At least one piece rests on "ground". Put the widest, heaviest piece lowest; a tall narrow piece on a small foot falls.
- Add a short warning to any step that uses a hot or sharp tool.
- No prices, no links, no brand names.
- Write the text in the language of the user's answers (Malay or English).
DESIGN is this JSON:
{"title": string, "what_it_is": one or two sentences,
 "use": {"place": one of ${JSON.stringify(PLACES)}, "holds": what it holds or does},
 "size_cm": {"w": number, "h": number, "d": number},
 "pieces": [{"id": snake_case, "source": "device_part" or "material", "ref": a safe part name or an owned material, "role": string, "qty": whole number, "size_cm": {"w","h","d"} as the piece is placed, where h is its vertical height, "rests_on": "ground" or the id of the piece it sits on, "offset_cm": optional {"x","y"} sideways shift of its centre from the centre of what it rests on}],
 "joints": [{"id": string, "a": piece id, "b": piece id, "fastener": string, "tool": an owned tool or "hands"}],
 "tools": [owned tools the design uses],
 "steps": [{"n": 1, "text": one instruction, "pieces": [piece ids], "tool": an owned tool, "hands" or null, "warning": string or null}]}
Every piece must appear in at least one step.
Reply with JSON only, ${mode === 'revise'
    ? 'either {"design": DESIGN (the whole revised design), "changes": [short sentences saying what changed]} or {"unchanged": "why the change cannot be made"} when it would break a rule.'
    : `either {"design": DESIGN} or, only if you do not know where it goes or what it should hold, {"questions": [at most ${MAX_QUESTIONS} short questions]}.`}`;
}

function userBrief(sess) {
  const lines = [];
  const p = sess.preferences;
  if (p.place) lines.push(`Place: ${p.place}`);
  if (p.holds) lines.push(`It should hold or do: ${p.holds}`);
  if (p.notes) lines.push(`Notes: ${p.notes}`);
  for (const a of sess.answers) lines.push(`Q: ${a.question}\nA: ${a.answer}`);
  if (sess.questions_asked >= MAX_QUESTIONS || sess.answers.length) lines.push('Do not ask more questions. Write the design now.');
  return lines.length ? lines.join('\n') : 'The user has not said anything yet.';
}

// ---- view ----

function fullDesign(sess, body, source, revision) {
  return {
    schema: DESIGN_SCHEMA,
    id: `${sess.id}:r${revision}`,
    upcycle_id: sess.id,
    revision,
    based_on: revision > 0 ? `${sess.id}:r${revision - 1}` : null,
    model_id: sess.model_id,
    category: sess.category,
    source,
    ...body,
    changes: revision > 0 ? (body.changes || []) : [],
    recovery: sess.split.electrical,
    leftover: leftoverFor(body, sess.split),
    safety_warnings: toolWarnings(body),
    caption: 'Guidance only. Your result will look rougher than any picture of it.',
  };
}

function view(sess, extra = {}) {
  const latest = sess.designs.at(-1) || null;
  return {
    upcycle_id: sess.id,
    status: sess.status,
    model_id: sess.model_id,
    llm: llmMode(),
    questions: sess.status === 'waiting_user' ? sess.pending_questions : [],
    design: latest,
    revisions: sess.designs.length,
    safe_parts: sess.split.safe,
    recovery: sess.split.electrical,
    inventory: sess.inventory,
    message: sess.message || null,
    trace: sess.trace,
    ...extra,
  };
}

function trace(sess, step) {
  sess.trace.push({ n: sess.trace.length + 1, ...step });
}

// ---- turns ----

const mockCtx = sess => ({ safe: sess.split.safe, inventory: sess.inventory, preferences: sess.preferences, answers: sess.answers });

// Run the model up to MAX_ATTEMPTS times. Each rejected write is sent back with the errors.
async function aiTurn(sess, mode, request) {
  const messages = [{ role: 'system', content: systemPrompt(sess, mode) }];
  if (mode === 'revise') {
    const { changes, ...current } = designBody(sess.designs.at(-1));
    messages.push({ role: 'user', content: `Current design: ${JSON.stringify(current)}\nThe user wants: ${request}` });
  }
  else messages.push({ role: 'user', content: userBrief(sess) });
  const tool = mode === 'revise' ? 'revise_design' : 'propose_design';
  for (let i = 1; i <= MAX_ATTEMPTS; i++) {
    const t0 = Date.now();
    let out;
    try { out = await chatJson(messages, { temperature: 0.4 }); }
    catch (err) { trace(sess, { tool, by: 'ilmu', attempt: i, ok: false, errors: [String(err.message).slice(0, 200)], ms: Date.now() - t0 }); continue; }
    const ms = Date.now() - t0;
    if (mode === 'propose' && Array.isArray(out.questions) && !out.design) {
      const qs = out.questions.filter(q => typeof q === 'string' && q.trim()).map(q => q.trim().slice(0, 200));
      const room = MAX_QUESTIONS - sess.questions_asked;
      if (qs.length && room > 0 && !sess.answers.length) {
        trace(sess, { tool: 'ask_user', by: 'ilmu', attempt: i, ok: true, result: qs.slice(0, room), ms });
        return { questions: qs.slice(0, room) };
      }
      const errors = ['You may not ask more questions. Write the design now.'];
      trace(sess, { tool: 'ask_user', by: 'ilmu', attempt: i, ok: false, errors, ms });
      messages.push({ role: 'assistant', content: JSON.stringify(out) }, { role: 'user', content: errors[0] });
      continue;
    }
    if (mode === 'revise' && typeof out.unchanged === 'string' && !out.design) {
      trace(sess, { tool, by: 'ilmu', attempt: i, ok: true, result: 'unchanged', ms });
      return { unchanged: out.unchanged.slice(0, LIMITS.text) };
    }
    // Models sometimes drop the {"design": ...} wrapper; a bare design is read the same way.
    const raw = out.design && typeof out.design === 'object' ? out.design : (Array.isArray(out.pieces) ? out : {});
    const body = designBody({ ...raw, ...(mode === 'revise' ? { changes: out.changes ?? raw.changes } : {}) });
    if (mode === 'revise' && !Array.isArray(body.changes)) body.changes = [];
    const errors = validateDesign(body, sess.ctx);
    trace(sess, { tool, by: 'ilmu', attempt: i, ok: !errors.length, ...(errors.length ? { errors } : { result: body.title }), ms });
    if (!errors.length) return { body, source: 'ilmu' };
    messages.push({ role: 'assistant', content: JSON.stringify(out) },
      { role: 'user', content: `The design checker rejected it:\n- ${errors.join('\n- ')}\nSend the whole corrected JSON.` });
  }
  return null;
}

// The offline designer: the only designer without a key, the fallback with one.
function mockTurn(sess, mode, request, fallback) {
  const by = fallback ? 'template_fallback' : 'mock';
  const tool = mode === 'revise' ? 'revise_design' : 'propose_design';
  const t0 = Date.now();
  try {
    const out = mode === 'revise' ? mockRevise(mockCtx(sess), sess.mock_opts || { ...DEFAULT_OPTS, place: sess.designs.at(-1)?.use?.place }, request) : mockPropose(mockCtx(sess));
    if (out.questions) {
      const qs = out.questions.slice(0, MAX_QUESTIONS - sess.questions_asked);
      if (qs.length) { trace(sess, { tool: 'ask_user', by, ok: true, result: qs, ms: Date.now() - t0 }); return { questions: qs }; }
      // Out of questions: design from what we have.
      const r = mockPropose({ ...mockCtx(sess), preferences: { ...sess.preferences, notes: sess.preferences.notes || ' ' } });
      return finishMock(sess, r, tool, by, t0);
    }
    if (out.unchanged) { trace(sess, { tool, by, ok: true, result: 'unchanged', ms: Date.now() - t0 }); return { unchanged: out.unchanged }; }
    return finishMock(sess, out, tool, by, t0);
  } catch (err) {
    if (!(err instanceof NoFitError)) throw err;
    trace(sess, { tool, by, ok: false, errors: [err.message], ms: Date.now() - t0 });
    return { nofit: err.message };
  }
}

function finishMock(sess, out, tool, by, t0) {
  const body = designBody(out.design);
  const errors = validateDesign(body, sess.ctx);
  trace(sess, { tool, by, ok: !errors.length, ...(errors.length ? { errors } : { result: body.title }), ms: Date.now() - t0 });
  if (errors.length) throw new Error(`Offline designer wrote an invalid design: ${errors.join('; ')}`);
  sess.mock_opts = out.opts;
  return { body, source: by };
}

/** What the user said they want, in their own words, for the reviewer. Null when they have said nothing. */
function intention(sess, request) {
  const p = sess.preferences, lines = [];
  if (p.place) lines.push(`Place: ${p.place}`);
  if (p.holds) lines.push(`It should hold or do: ${p.holds}`);
  if (p.notes) lines.push(`Notes: ${p.notes}`);
  for (const a of sess.answers) lines.push(`Asked "${a.question}", answered "${a.answer}"`);
  if (request) lines.push(`Their latest change request, which the design must keep: ${request}`);
  return lines.length ? lines.join('\n') : null;
}

/** One redraft asked for by the reviewer. Returns a design body that passes the code check, or null (the earlier draft stands). */
async function redraft(sess, body, review, wants, physics) {
  let t0 = Date.now();
  const { changes, ...current } = body;
  const messages = [{ role: 'system', content: systemPrompt(sess, 'revise') }, { role: 'user', content:
    `Current design: ${JSON.stringify(current)}\n${physics?.computed ? `A program computed its stability: ${physics.text}${physics.larger_than_part.length ? ` Pieces larger than the part they come from: ${physics.larger_than_part.map(l => l.piece).join(', ')}.` : ''}\n` : ''}A reviewer found these problems:\n${review.problems.map(p => `- (${p.about}) ${p.text}${p.fix ? ` Fix: ${p.fix}` : ''}`).join('\n') || `- Low scores for: ${review.low.join(', ')}.`}\nWhat the user asked for, which must stay true: ${wants || 'nothing stated'}\nFix the problems and send the whole revised design.` }];
  // Two tries: the second is told what the code check rejected in the first.
  for (let attempt = 1; attempt <= 2; attempt++) {
    let out;
    try { out = await chatJson(messages, { temperature: 0.4 }); }
    catch (err) { trace(sess, { tool: 'redraft_design', by: 'ilmu', attempt, ok: false, errors: [String(err.message).slice(0, 200)], ms: Date.now() - t0 }); return null; }
    const raw = out?.design && typeof out.design === 'object' ? out.design : (Array.isArray(out?.pieces) ? out : null);
    if (!raw) { trace(sess, { tool: 'redraft_design', by: 'ilmu', attempt, ok: true, result: 'unchanged', ms: Date.now() - t0 }); return null; }
    const next = designBody(raw);
    const errors = validateDesign(next, sess.ctx);
    trace(sess, { tool: 'redraft_design', by: 'ilmu', attempt, ok: !errors.length, ...(errors.length ? { errors } : { result: next.title }), ms: Date.now() - t0 });
    if (!errors.length) return next;
    messages.push({ role: 'assistant', content: JSON.stringify(out) }, { role: 'user', content: `The design checker rejected it:\n- ${errors.join('\n- ')}\nSend the whole corrected JSON.` });
    t0 = Date.now();
  }
  return null;
}

/**
 * The review loop for a design the AI wrote and code accepted. The reviewer scores it; when a score is low, code sends it
 * back to the designer, at most MAX_REDRAFTS times, and every redraft must pass the code check again before it is reviewed.
 * A change the user asked for is reviewed but never redrafted: the reviewer does not undo the user's request.
 * Returns the design body to keep and its review (null when the reviewer gave none).
 */
async function reviewLoop(sess, body, mode, request) {
  const wants = intention(sess, request), started = Date.now();
  const parts = sess.split.safe.map(p => ({ part: p.part, material: p.material, size_cm: p.size_cm }));
  // A redraft can come back worse. Every reviewed draft is kept and the best one is shown: fewest low scores, then the highest total.
  const drafts = [];
  const rank = d => [(d.physics.computed && d.physics.falls ? 10 : 0) + d.review.low.length, -Object.values(d.review.scores).reduce((a, n) => a + (n ?? 0), 0)];
  let review = null;
  for (let redrafts = 0; ; redrafts++) {
    const t0 = Date.now();
    const physics = stability(body, sess.split.safe);
    const r = await reviewDesign({ category: sess.category, design: body, checks: checkDesign(body, sess.ctx), physics, parts, withheld: sess.ctx.electrical, owned: sess.inventory, intention: wants });
    trace(sess, { tool: 'review_design', by: 'ilmu', ok: !!r, ...(r ? { result: { verdict: r.verdict, scores: r.scores, problems: r.problems.map(p => p.text) } } : { errors: ['The reviewer gave no usable review. The design stands unreviewed.'] }), ms: Date.now() - t0 });
    review = r && { ...r, by: 'ilmu', redrafts, stated: !!wants };
    if (r) drafts.push({ body, review, physics });
    // Sent back when the reviewer scored something low, or when code computed that it falls over.
    const sendBack = r && (r.verdict === 'revise' || (physics.computed && physics.falls));
    if (!sendBack || mode === 'revise' || redrafts >= MAX_REDRAFTS || Date.now() - started > REVIEW_BUDGET_MS) break;
    const next = await redraft(sess, body, r, wants, physics);
    if (!next) break;
    body = next;
  }
  // A last draft that got no review is not shown in place of one that did.
  if (!drafts.length) return { body, review: null };
  const best = drafts.reduce((b, d) => { const [x, y] = rank(d), [p, q] = rank(b); return x < p || (x === p && y < q) ? d : b; });
  const redrafts = drafts.at(-1).review.redrafts;
  return { body: best.body, review: { ...best.review, redrafts, kept: `draft ${drafts.indexOf(best) + 1} of ${drafts.length}` } };
}

async function designTurn(sess, mode, request) {
  let out = llmMode() === 'ilmu' ? await aiTurn(sess, mode, request) : null;
  if (!out) out = mockTurn(sess, mode, request, llmMode() === 'ilmu');
  sess.message = null;
  if (out.questions) {
    sess.status = 'waiting_user';
    sess.pending_questions = out.questions;
    sess.questions_asked += out.questions.length;
  } else if (out.unchanged) {
    sess.message = out.unchanged;
  } else if (out.nofit) {
    if (!sess.designs.length) sess.status = 'no_design';
    sess.message = out.nofit;
  } else {
    // Only a design the AI wrote is reviewed; the offline designer's fixed designs are shown as they are.
    const { body, review } = out.source === 'ilmu' ? await reviewLoop(sess, out.body, mode, request) : { body: out.body, review: null };
    if (mode === 'revise' && body !== out.body) body.changes = out.body.changes;
    // Stability is computed by code for every design, reviewed or not.
    sess.designs.push({ ...fullDesign(sess, body, out.source, sess.designs.length), review, stability: stability(body, sess.split.safe) });
    sess.status = 'design';
    if (out.source === 'template_fallback') sess.message = 'The AI designer could not write a valid design, so a fixed offline design is shown instead.';
    // The offline designer takes the first of its fixed designs that the user's materials allow, which may be for another place.
    const asked = sess.preferences.place, got = body.use?.place;
    if (out.source !== 'ilmu' && asked && got && got !== asked) sess.message = `${sess.message ? `${sess.message} ` : ''}It is made for "${got}", not for the "${asked}" you asked for: the fixed designs for that place need materials or tools you did not tick.`;
  }
  return out;
}

// ---- public ----

function readPreferences(p = {}) {
  if (typeof p !== 'object' || p === null) throw new HttpError(400, 'preferences must be an object.');
  const out = {};
  if (p.place != null) {
    if (!PLACES.includes(p.place)) throw new HttpError(400, `preferences.place must be one of ${PLACES.join(', ')}.`);
    out.place = p.place;
  }
  for (const [k, max] of [['holds', LIMITS.short], ['notes', LIMITS.text]]) if (p[k] != null) out[k] = String(p[k]).trim().slice(0, max);
  return out;
}

export async function startUpcycle({ session_id, model_id, inventory, preferences, org_type } = {}) {
  let model, org = org_type || 'household';
  if (session_id) {
    const s = getSession(session_id);
    if (!s) throw new HttpError(404, 'Unknown session_id. Call /api/analyze first.');
    if (!s.model_id) throw new HttpError(409, 'No model matched this item, so its parts are not known.');
    model = getModel(s.model_id); org = org_type || s.org_type || 'household';
  } else if (model_id) {
    model = getModel(model_id);
    if (!model) throw new HttpError(404, `No model ${model_id}.`);
  } else throw new HttpError(400, 'Send session_id (from /api/analyze) or model_id.');
  if (!ORG_TYPES.includes(org)) throw new HttpError(400, `org_type must be one of ${ORG_TYPES.join(', ')}.`);
  if (inventory === undefined) throw new HttpError(400, 'Send inventory: {materials: [...], tools: [...]}. GET /api/upcycle/inventory gives the default lists to tick.');
  const inv = normaliseInventory(inventory);
  if (inv.errors.length) throw new HttpError(400, inv.errors.join('; '));

  const split = splitParts(model, org);
  const sess = {
    id: randomUUID(), model_id: model.id, category: model.category, org_type: org,
    split, ctx: { ...designContext(model, split), inventory: inv.inventory }, inventory: inv.inventory, preferences: readPreferences(preferences),
    answers: [], questions_asked: 0, pending_questions: [], designs: [], trace: [], mock_opts: null, status: 'starting', message: null,
  };
  sessions.set(sess.id, sess);
  trace(sess, { tool: 'split_parts', by: 'code', ok: true, result: { safe: split.safe.map(p => p.part), recovery: split.electrical.map(p => `${p.part} -> ${p.where}`) } });
  trace(sess, { tool: 'list_inventory', by: 'code', ok: true, result: { materials: sess.inventory.materials, tools: [...sess.inventory.tools, HANDS] } });

  if (!split.safe.length) {
    sess.status = 'not_offered';
    sess.message = split.sealed
      ? `A ${model.category} holds a dangerous charge and is not opened. Nothing is upcycled; take it whole to licensed recovery.`
      : `No part of a ${model.category} is safe to upcycle. Everything goes to recovery.`;
    return view(sess);
  }
  await designTurn(sess, 'propose');
  return view(sess);
}

export async function replyUpcycle({ upcycle_id, answers } = {}) {
  const sess = sessions.get(upcycle_id);
  if (!sess) throw new HttpError(404, 'Unknown upcycle_id. Call /api/upcycle/start first.');
  if (sess.status !== 'waiting_user') throw new HttpError(409, 'The agent is not waiting for an answer.');
  const list = (Array.isArray(answers) ? answers : [answers]).map(a => String(a ?? '').trim().slice(0, LIMITS.text));
  if (!list.some(Boolean)) throw new HttpError(400, 'Send answers: one string per question.');
  sess.pending_questions.forEach((q, i) => sess.answers.push({ question: q, answer: list[i] || '' }));
  trace(sess, { tool: 'user_reply', by: 'user', ok: true, result: list });
  sess.pending_questions = [];
  await designTurn(sess, 'propose');
  return view(sess);
}

export async function reviseUpcycle({ upcycle_id, request } = {}) {
  const sess = sessions.get(upcycle_id);
  if (!sess) throw new HttpError(404, 'Unknown upcycle_id. Call /api/upcycle/start first.');
  if (sess.status !== 'design') throw new HttpError(409, 'There is no design to revise yet.');
  const text = String(request ?? '').trim();
  if (text.length < 2 || text.length > 500) throw new HttpError(400, 'Send request: what to change, in your own words (up to 500 characters).');
  if (sess.designs.length > MAX_REVISIONS) throw new HttpError(409, `At most ${MAX_REVISIONS} revisions.`);
  trace(sess, { tool: 'user_request', by: 'user', ok: true, result: text });
  const before = sess.designs.length;
  await designTurn(sess, 'revise', text);
  return view(sess, { changed: sess.designs.length > before });
}

export function getUpcycle(upcycle_id) {
  const sess = sessions.get(upcycle_id);
  if (!sess) throw new HttpError(404, 'Unknown upcycle_id.');
  return { ...view(sess), history: sess.designs };
}
