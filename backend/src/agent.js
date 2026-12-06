// Diagnosis agent loop (issue #3). Design: docs/agent-loop.md.
//
// The model picks the next tool, code checks and runs it, the result goes back
// to the model, and every step is written to a trace. The model chooses the
// order; code only stops the loop (step cap, two failed part checks, a finished
// report or a hand-off). The final answer passes through the same hooks as the
// two-call path, so every rule in hooks.js still applies.
import { randomUUID } from 'node:crypto';
import { perceive, chatTools, verifyPart, mockSuspects, llmMode } from './llm.js';
import { matchModel, getModel, categories } from './library.js';
import { emptySuggestion, validateItem } from './contracts.js';
import { addRepairPlan, repair } from './aspects/repair.js';
import { runHooks, applyPatch } from './hooks.js';
import { openSession } from './pipeline.js';
import { HttpError } from './errors.js';
import { handoverFor } from './worth.js';

export const MAX_STEPS = 8;
const MIN_ITEM_CONFIDENCE = 0.6;
const MAX_NOT_CONFIRMED = 2;
const UNPLUG_QUESTION = 'Is the plug out of the wall socket? Confirm before any step is shown.';
export const runs = new Map();

// ---- tools: one list, passed to the model and run by code ----

const why = { type: 'string', description: 'One short sentence: why this tool now.' };
const schema = (properties, required = []) => ({ type: 'object', properties: { why, ...properties }, required: ['why', ...required] });
const modelOf = r => (r.model_id ? getModel(r.model_id) : null);
const userText = r => [r.text, ...r.answers.map(a => a.answer)].filter(Boolean).join('. ');

export const TOOLS = [
  {
    name: 'identify_appliance',
    description: 'Read the photo and the owner\'s words to find what the item is. Returns the category, confidence, and the known faults for it.',
    inputSchema: schema({}),
    async run(r) {
      const item = await perceive({ imageBase64: r.photo?.base64, mime: r.photo?.mime, text: userText(r), known: categories() });
      const errors = validateItem(item);
      if (errors.length) return { error: `The vision step returned an invalid item: ${errors.join('; ')}` };
      r.item = item;
      const { model } = matchModel(item);
      r.model_id = model?.id ?? null;
      if (model) r.session_id = openSession({ item, model_id: model.id, text: userText(r) });
      const note = !model ? 'There is no 3D model for this item. Hand off.'
        : model.kind === 'total_loss' ? 'This device is written off; repair is not offered. Hand off.'
          : model.high_voltage ? 'High-voltage appliance: it must not be opened. Hand off.'
            : item.confidence < MIN_ITEM_CONFIDENCE ? `Confidence is under ${MIN_ITEM_CONFIDENCE}: ask the owner what the item is before reporting a fault.` : null;
      return { result: {
        category: item.category, brand: item.brand, model: item.model, confidence: item.confidence, visible_damage: item.visible_damage,
        model_id: r.model_id, faults: model && model.kind !== 'total_loss' ? model.faults.map(f => ({ id: f.id, part: f.part, description: f.description })) : [],
        parts: model ? model.links.map(l => l.name) : [], note } };
    },
  },
  {
    name: 'ask_user',
    description: 'Ask the owner one short question, in their language, and wait for the answer.',
    inputSchema: schema({ question: { type: 'string', description: 'One question, under 200 characters.' } }, ['question']),
    async run(r, { question }) {
      if (question.length > 200) return { error: 'The question is longer than 200 characters.' };
      return { pause: { kind: 'answer', question } };
    },
  },
  {
    name: 'check_part_photo',
    description: 'Ask the owner for a close photo of one part, then check it for the suspected fault. Returns confirmed, not_confirmed or unclear.',
    inputSchema: schema({ part: { type: 'string', description: 'A part name from identify_appliance.' } }, ['part']),
    async run(r, { part }) {
      const model = modelOf(r);
      if (!model.links.some(l => l.name === part)) return { error: `No part named ${part}. Parts: ${model.links.map(l => l.name).join(', ')}.` };
      return { pause: { kind: 'part_photo', part,
        question: `Unplug the ${model.category} first. Then take a close, sharp photo of the ${part.replace(/_/g, ' ')} and send it.` } };
    },
  },
  {
    name: 'report_fault',
    description: 'Finish: name the one known fault that fits. Code then adds the steps, links, numbers and the repair-worth tier.',
    inputSchema: schema({
      fault_id: { type: 'string', description: 'One fault id from identify_appliance.' },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
      summary: { type: 'string', description: 'One or two plain sentences. No prices, numbers with units or links.' },
    }, ['fault_id', 'confidence']),
    async run(r, { fault_id, confidence, summary = '' }) {
      const model = modelOf(r);
      if (model.kind === 'total_loss') return { error: 'This device is written off; repair is not offered. Hand off instead.' };
      if (!model.faults.some(f => f.id === fault_id)) return { error: `Unknown fault id ${fault_id}. Known: ${model.faults.map(f => f.id).join(', ')}.` };
      const s = emptySuggestion('repair');
      s.source = r.mode;
      s.suspects = [{ fault_id, confidence }];
      s.summary = summary; s.ai_summary = true;
      addRepairPlan(s, model);
      s.patch.push(...r.patch); // what the part checks found
      r.proposed = s;
      const out = finalize(r);
      const w = out.suggestion.worth;
      return { end: 'done', result: { decision: out.decision, fault_id, tier: w?.tier ?? null,
        ratio_pct: w?.ratio_pct ?? null, headline: w?.headline ?? null, missing: w?.missing ?? [], needs_confirm: out.suggestion.needs_confirm || [] },
      model_change: out.suggestion.patch, rule_decisions: notable(out.log) };
    },
  },
  {
    name: 'handoff',
    description: 'Finish without a fault: write a job card for a person (repair shop or volunteer) with what was tried.',
    inputSchema: schema({ reason: { type: 'string' } }, ['reason']),
    async run(r, { reason }) {
      r.job_card = jobCard(r, reason);
      return { end: 'handoff', result: { job_card: r.job_card } };
    },
  },
];
const TOOL = Object.fromEntries(TOOLS.map(t => [t.name, t]));

// Minimal JSON-schema check: required fields, types, number range.
function validateArgs(s, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return ['arguments must be an object'];
  const errors = [];
  for (const k of s.required) if (args[k] === undefined || args[k] === null || args[k] === '') errors.push(`${k} is required`);
  for (const [k, p] of Object.entries(s.properties)) {
    const v = args[k];
    if (v === undefined) continue;
    if (p.type === 'string' && typeof v !== 'string') errors.push(`${k} must be a string`);
    if (p.type === 'number' && (typeof v !== 'number' || !Number.isFinite(v))) errors.push(`${k} must be a number`);
    else if (p.type === 'number' && ((p.minimum != null && v < p.minimum) || (p.maximum != null && v > p.maximum))) errors.push(`${k} must be ${p.minimum}..${p.maximum}`);
  }
  return errors;
}

// Rules in code, not in the prompt.
function gate(r, name) {
  if (['check_part_photo', 'report_fault'].includes(name)) {
    if (!r.item) return 'Identify the appliance first.';
    if (!r.model_id) return 'There is no model for this item. Hand off.';
  }
  if (name === 'report_fault' && r.item.confidence < MIN_ITEM_CONFIDENCE) {
    return `Item confidence ${r.item.confidence} is under ${MIN_ITEM_CONFIDENCE}. Only ask_user, check_part_photo, identify_appliance or handoff are allowed.`;
  }
  if (name === 'check_part_photo' && modelOf(r).high_voltage) return 'High-voltage appliance: no part may be opened for a photo. Hand off.';
  return null;
}

const notable = log => log.filter(l => l.decision !== 'approve' || l.reason !== 'ok');

function jobCard(r, reason) {
  return {
    category: r.item?.category ?? 'unknown', brand: r.item?.brand ?? null, model: r.item?.model ?? null, model_id: r.model_id,
    symptom: r.text || null, answers: r.answers, part_checks: r.part_checks,
    tools_used: r.trace.map(t => t.tool), steps_used: r.steps_used, reason,
  };
}

function finalize(r) {
  const model = modelOf(r);
  const out = runHooks({ suggestion: r.proposed, item: r.item, model, confirm: r.confirm });
  r.final = { decision: out.decision, suggestion: out.suggestion, hook_log: out.log, model: applyPatch(model, out.suggestion.patch) };
  return out;
}

function addTrace(r, entry) {
  const e = { n: r.trace.length + 1, tool: null, why: '', input: null, result: null, model_change: [], rule_decisions: [], ms: 0, ...entry };
  r.trace.push(e);
  return e;
}

// Code ends the loop: step cap or two failed part checks.
function forceHandoff(r, reason) {
  r.job_card = jobCard(r, reason);
  addTrace(r, { tool: 'handoff', why: reason, forced: true, result: { job_card: r.job_card } });
  r.status = 'handoff';
  r.pending = null;
}

// The tool result goes back to the model; extra tool calls in the same turn get an error.
function respond(r, call, content) {
  if (r.mode !== 'agent') return;
  r.messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(content) });
  for (const id of call.extras || []) {
    r.messages.push({ role: 'tool', tool_call_id: id, content: JSON.stringify({ error: 'Only one tool call is run per step. This one was not run.' }) });
  }
}

// ---- who picks the next tool ----

const systemPrompt = max => `You diagnose a broken household appliance for Kitar3D. Work in steps: call exactly one tool per turn, read its result, then choose the next tool.
- Start with identify_appliance.
- If the symptom does not clearly fit one known fault, use ask_user with one short question, in the owner's language (Malay or English).
- If a part can be checked by eye, use check_part_photo for that part.
- When one known fault clearly fits, call report_fault with its id. Never invent a fault id.
- If you cannot finish (no model, a written-off or high-voltage device, nothing fits), call handoff with the reason.
- Every call has "why": one short sentence on why you chose it.
Never write repair steps, prices, links or numbers; code adds them. You have at most ${max} tool calls.`;

async function modelTurn(r) {
  const msg = await chatTools(r.messages, TOOLS);
  if (!msg.tool_calls.length) {
    r.messages.push({ role: 'assistant', content: msg.content });
    return null;
  }
  r.messages.push({ role: 'assistant', content: msg.content || null, tool_calls: msg.tool_calls });
  const tc = msg.tool_calls[0];
  let args;
  try { args = JSON.parse(tc.function?.arguments || '{}'); } catch { args = undefined; }
  return { id: tc.id, name: tc.function?.name, args, extras: msg.tool_calls.slice(1).map(x => x.id) };
}

// Offline policy (no ILMU key): a fixed, labelled stand-in so the page and the
// tests can run the loop without the model. The trace says mode "mock".
function mockPolicy(r) {
  const m = r.mock;
  const call = (name, args) => ({ name, args });
  if (!r.item) return call('identify_appliance', { why: 'Find out what the item is first.' });
  if (r.item.confidence < MIN_ITEM_CONFIDENCE) {
    if (!m.askedItem) { m.askedItem = true; return call('ask_user', { why: 'Not sure what the item is.', question: 'What is this item? Is there a brand or model label?' }); }
    if (!m.reidentified) { m.reidentified = true; return call('identify_appliance', { why: 'Identify again with the owner\'s answer.' }); }
    return call('handoff', { why: 'Still not sure what the item is.', reason: 'Could not tell what the item is.' });
  }
  const model = modelOf(r);
  if (!model) return call('handoff', { why: 'No model for this item.', reason: 'No 3D model for this kind of item yet.' });
  if (model.kind === 'total_loss' || model.high_voltage) return call('handoff', { why: 'Repair is not offered for this device.', reason: 'Written off or high voltage: repair is not offered.' });
  const d = mockSuspects(model, userText(r));
  if (d.suspects.length) {
    const top = d.suspects[0];
    return call('report_fault', { why: 'The symptom matches one known fault.', fault_id: top.fault_id, confidence: top.confidence, summary: d.summary });
  }
  if (!m.askedSymptom) { m.askedSymptom = true; return call('ask_user', { why: 'The symptom does not match a known fault yet.', question: d.questions[0] }); }
  return call('handoff', { why: 'The answers did not match a known fault.', reason: 'The symptom did not match a known fault.' });
}

// The existing two-call path, used when the model will not call tools.
async function singleCall(r, reason) {
  const t0 = Date.now();
  r.mode = 'single_call';
  if (!r.item) {
    const item = await perceive({ imageBase64: r.photo?.base64, mime: r.photo?.mime, text: userText(r), known: categories() });
    if (validateItem(item).length) throw new HttpError(502, 'The AI returned an invalid item.');
    r.item = item;
    const { model } = matchModel(item);
    r.model_id = model?.id ?? null;
    if (model) r.session_id = openSession({ item, model_id: model.id, text: userText(r) });
  }
  const model = modelOf(r);
  if (!model || model.kind === 'total_loss') return forceHandoff(r, `${reason} Fell back to the two-call path, which has no repair for this item.`);
  r.proposed = await repair({ item: r.item, model, text: userText(r) });
  const out = finalize(r);
  addTrace(r, { tool: 'single_call', why: `${reason} Fell back to the fixed two-call path; this is not an agent loop.`, forced: true,
    result: { decision: out.decision, fault_id: out.suggestion.suspects[0]?.fault_id ?? null, tier: out.suggestion.worth?.tier ?? null },
    model_change: out.suggestion.patch, rule_decisions: notable(out.log), ms: Date.now() - t0 });
  r.status = 'done';
  afterDone(r);
}

// A finished report may still need the unplug confirmation before steps are shown.
function afterDone(r) {
  if (r.status === 'done' && r.final?.suggestion.needs_confirm?.includes('unplugged')) {
    r.status = 'waiting_user';
    r.pending = { kind: 'unplugged', question: UNPLUG_QUESTION };
  }
}

async function step(r, call) {
  const t0 = Date.now();
  r.steps_used++;
  const { why: reason = '', ...input } = call.args && typeof call.args === 'object' ? call.args : {};
  const entry = addTrace(r, { tool: call.name ?? null, why: String(reason), input });
  const tool = TOOL[call.name];
  let out =
    !tool ? { error: `Unknown tool ${call.name}. Tools: ${TOOLS.map(t => t.name).join(', ')}.` }
      : call.args === undefined ? { error: 'The arguments are not valid JSON.' }
        : null;
  if (!out) { const errs = validateArgs(tool.inputSchema, call.args); if (errs.length) out = { error: `Invalid arguments: ${errs.join('; ')}.` }; }
  if (!out) { const g = gate(r, tool.name); if (g) out = { error: g }; }
  if (!out) { try { out = await tool.run(r, call.args); } catch (e) { out = { error: `The tool failed: ${e.message}` }; } }
  entry.ms = Date.now() - t0;
  if (out.error) { entry.result = { error: out.error }; respond(r, call, { error: out.error }); return; }
  if (out.pause) {
    entry.result = { waiting_for: out.pause.kind };
    r.pending = { ...out.pause, call, entry };
    r.status = 'waiting_user';
    return;
  }
  entry.result = out.result;
  entry.model_change = out.model_change || [];
  entry.rule_decisions = out.rule_decisions || [];
  respond(r, call, out.result);
  if (out.end) { r.status = out.end; afterDone(r); }
}

async function drive(r) {
  while (r.status === 'running') {
    if (r.steps_used >= r.max_steps) { forceHandoff(r, `Reached the step cap of ${r.max_steps}.`); break; }
    let call;
    try { call = r.mode === 'mock' ? mockPolicy(r) : await modelTurn(r); }
    catch (e) { await singleCall(r, `The model call failed (${e.message}).`); break; }
    if (call) { await step(r, call); continue; }
    r.steps_used++;
    r.no_call++;
    addTrace(r, { result: { error: 'The model answered in text without calling a tool.' } });
    if (r.no_call >= 2) { await singleCall(r, 'The model answered twice without calling a tool.'); break; }
    r.messages.push({ role: 'user', content: 'Call one of the tools. Do not answer in text.' });
  }
}

// ---- HTTP-facing ----

function readPhoto(body) {
  const raw = body.photo ?? body.image_base64;
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string') throw new HttpError(400, 'photo must be a base64 string or a data URL.');
  const m = /^data:([\w/+.-]+);base64,(.*)$/s.exec(raw);
  return m ? { base64: m[2], mime: m[1] } : { base64: raw, mime: typeof body.mime === 'string' ? body.mime : 'image/jpeg' };
}

const MOOD = { waiting_user: 'curious', handoff: 'thinking', done: 'proud', running: 'thinking' };

function view(r) {
  const f = r.final;
  return {
    agent_id: r.id, session_id: r.session_id, status: r.status, mode: r.mode,
    steps_used: r.steps_used, max_steps: r.max_steps,
    waiting_for: r.status === 'waiting_user' ? r.pending.kind : null,
    question: r.status === 'waiting_user' ? r.pending.question : null,
    part: r.status === 'waiting_user' ? (r.pending.part ?? null) : null,
    item: r.item, model_id: r.model_id, trace: r.trace,
    decision: f?.decision ?? null, suggestion: f?.suggestion ?? null, hook_log: f?.hook_log ?? null, model: f?.model ?? null,
    // The found fault goes through the 50% rule; "not worth fixing" hands over to the upcycle agent.
    worth: f?.suggestion.worth ?? null, handover: handoverFor(f?.suggestion.worth, r.session_id),
    job_card: r.status === 'handoff' ? r.job_card : null,
    face: { mood: f?.decision === 'deny' ? 'warning' : MOOD[r.status] || 'idle' },
  };
}

export async function startAgent(body = {}) {
  const photo = readPhoto(body);
  const text = typeof body.text === 'string' ? body.text.slice(0, 2000) : '';
  if (!photo && !text) throw new HttpError(400, 'Send photo, text, or both.');
  let max = body.max_steps == null ? MAX_STEPS : Number(body.max_steps);
  if (!Number.isFinite(max)) throw new HttpError(400, 'max_steps must be a number.');
  max = Math.min(MAX_STEPS, Math.max(1, Math.floor(max)));
  const r = {
    id: randomUUID(), status: 'running', mode: llmMode() === 'ilmu' ? 'agent' : 'mock',
    photo, text, max_steps: max, steps_used: 0, no_call: 0, not_confirmed: 0,
    item: null, model_id: null, session_id: null, answers: [], part_checks: [], patch: [],
    confirm: { unplugged: body.unplugged === true }, trace: [], pending: null, final: null, job_card: null,
    mock: {}, messages: [],
  };
  r.messages.push({ role: 'system', content: systemPrompt(max) },
    { role: 'user', content: `The owner says: ${text || '(nothing)'}\nA photo of the item is ${photo ? 'attached; identify_appliance reads it.' : 'not attached.'}` });
  runs.set(r.id, r);
  await drive(r);
  return view(r);
}

export async function replyAgent(body = {}) {
  const r = runs.get(body.agent_id);
  if (!r) throw new HttpError(404, 'Unknown agent_id. Call /api/agent/start first.');
  if (r.status !== 'waiting_user') throw new HttpError(409, `Nothing to reply to: the agent is ${r.status}.`);
  const p = r.pending;
  const t0 = Date.now();
  const answer = typeof body.answer === 'string' ? body.answer.trim().slice(0, 1000) : '';

  if (p.kind === 'unplugged') {
    if (body.unplugged !== true) throw new HttpError(400, 'Send unplugged: true once the plug is out.');
    r.confirm.unplugged = true;
    const out = finalize(r);
    addTrace(r, { tool: 'confirm_unplugged', why: 'The owner confirmed the plug is out.', by_user: true,
      result: { decision: out.decision, steps: out.suggestion.steps.length }, model_change: out.suggestion.patch, rule_decisions: notable(out.log), ms: Date.now() - t0 });
    r.pending = null;
    r.status = 'done';
    return view(r);
  }

  let result;
  if (p.kind === 'answer') {
    if (!answer) throw new HttpError(400, 'Send answer: the reply to the question.');
    r.answers.push({ question: p.question, answer });
    result = { answer };
  } else {
    const photo = readPhoto(body);
    if (photo) {
      const model = modelOf(r);
      const faults = model.faults.filter(f => f.part === p.part).map(f => ({ id: f.id, description: f.description }));
      const v = await verifyPart({ imageBase64: photo.base64, mime: photo.mime, part: p.part, category: model.category, faults });
      result = { part: p.part, verdict: v.verdict, seen: v.seen };
      r.part_checks.push(result);
      if (v.verdict === 'confirmed') {
        const change = [{ target: 'link', name: p.part, field: 'status', value: 'faulty' }, { target: 'link', name: p.part, field: 'highlight', value: true }];
        r.patch.push(...change);
        p.entry.model_change = change;
      }
      if (v.verdict === 'not_confirmed') r.not_confirmed++;
    } else if (answer) {
      result = { part: p.part, verdict: 'unclear', seen: null, owner_said: answer };
      r.part_checks.push(result);
    } else throw new HttpError(400, 'Send photo of the part, or answer if you cannot take one.');
  }
  p.entry.result = result;
  p.entry.ms += Date.now() - t0;
  respond(r, p.call, result);
  r.pending = null;
  r.status = 'running';
  if (r.not_confirmed >= MAX_NOT_CONFIRMED) forceHandoff(r, `${MAX_NOT_CONFIRMED} part photos did not confirm the fault.`);
  else await drive(r);
  return view(r);
}
