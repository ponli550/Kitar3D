// Talks to the ILMU API (OpenAI-compatible). With no ILMU_API_KEY set, a
// keyword-based mock answers instead so the pipeline can run offline.
//
// The AI is asked for small JSON objects:
//   perceive           -> what is in the photo
//   diagnose           -> which known fault ids fit, a short summary, search words
//   design             -> an upcycle design body (src/upcycle.js); code checks it with
//                         validateDesign before it is stored, and adds routes and links
//   checkConceptImage  -> what a concept image shows (code decides whether it matches)
// It is never asked for links or numbers. Code builds those.

const KEY = process.env.ILMU_API_KEY || '';
const BASE = (process.env.ILMU_BASE_URL || 'https://api.ilmu.ai/v1').replace(/\/$/, '');
const VISION_MODEL = process.env.ILMU_VISION_MODEL || 'ilmu-vision-v1.3';
const TEXT_MODEL = process.env.ILMU_TEXT_MODEL || 'ilmu-v3.1';

export const llmMode = () => (KEY ? 'ilmu' : 'mock');

// A count of every call to ILMU and the tokens it reported. A Map so the Worker can keep it in storage like a session.
// There is no price here: Kitar3D has no sourced price per token.
export const llmUsage = new Map();
function record(model, usage, ok) {
  const t = llmUsage.get('total') ?? { since: new Date().toISOString(), calls: 0, failed: 0, prompt_tokens: 0, completion_tokens: 0, calls_without_token_count: 0, by_model: {} };
  t.calls += 1; if (!ok) t.failed += 1;
  const counted = ok && Number.isFinite(usage?.prompt_tokens) && Number.isFinite(usage?.completion_tokens);
  if (counted) { t.prompt_tokens += usage.prompt_tokens; t.completion_tokens += usage.completion_tokens; } else if (ok) t.calls_without_token_count += 1;
  t.by_model[model] = (t.by_model[model] ?? 0) + 1;
  llmUsage.set('total', { ...t, by_model: { ...t.by_model } });
}
/** What has been recorded, for /api/llm/usage. */
export const llmUsageReport = () => ({ mode: llmMode(), recorded: llmUsage.get('total') ?? null, price_per_token: null, note: 'Calls and tokens as ILMU reported them. No price is applied: Kitar3D has no sourced price per token.' });

export async function chat(model, messages, { temperature = 0 } = {}) {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model, messages, temperature, response_format: { type: 'json_object' } }),
    signal: AbortSignal.timeout(30000),
  }).catch(e => { record(model, null, false); throw e; });
  if (!res.ok) { record(model, null, false); throw new Error(`ILMU ${res.status}: ${(await res.text()).slice(0, 200)}`); }
  const data = await res.json();
  record(model, data.usage, true);
  return parseJson(data.choices?.[0]?.message?.content ?? '');
}

// For agents that hold their own conversation (the upcycle designer).
export const chatJson = (messages, opts) => chat(TEXT_MODEL, messages, opts);

// Models sometimes wrap JSON in a code fence even in JSON mode.
export function parseJson(text) {
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('AI did not return JSON');
  return JSON.parse(text.slice(start, end + 1));
}

// The AI names the item in its own words first, and only then says whether that is one of the listed devices.
// Asking for the name first stops it from filing an unlisted device (a kettle, a television) under the nearest listed one.
const perceivePrompt = known => `You identify a household electrical item from a photo, the owner's words, or both.
Reply with JSON only, with the keys in this order:
{"name": string (what the item is, a short generic English name such as "electric kettle"; "unknown" if you cannot tell),
 "listed": string|null (exactly one of ${JSON.stringify(known)} only if "name" is that same kind of device, otherwise null),
 "brand": string|null, "model": string|null, "confidence": number 0..1, "visible_damage": string[], "notes": string}
"listed" is null for every device that is not on the list, however similar. A kettle, a rice cooker, a television or a router is not on the list.
Keep the kind the owner gives in "name": a table fan (kipas meja), a ceiling fan (kipas siling) or a wall fan is named as that, and it is not a standing fan. An iron (seterika) is an iron.
The owner's words count as much as the photo: if they name the item, that is its name.
If you are unsure, lower the confidence. Do not guess a brand or model you cannot read.`;

const WORDS_IGNORED = new Set(['electric', 'electrical', 'old', 'broken', 'the', 'and', 'for']);
const nameWords = v => String(v || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !WORDS_IGNORED.has(w));
export function pickListed(listed, name, known) {
  const hit = typeof listed === 'string' ? known.find(k => k.toLowerCase() === listed.toLowerCase()) : null;
  if (!hit) return null;
  if (!name) return hit;
  const a = nameWords(name), b = nameWords(hit);
  return a.some(x => b.some(y => x.includes(y) || y.includes(x))) ? hit : null;
}

export async function perceive({ imageBase64, mime = 'image/jpeg', text = '', known = [] }) {
  if (!KEY) return mockPerceive(text, !!imageBase64);
  const content = [{ type: 'text', text: text ? `The owner says: ${text}` : 'Identify this item.' }];
  if (imageBase64) content.push({ type: 'image_url', image_url: { url: `data:${mime};base64,${imageBase64}` } });
  const out = await chat(VISION_MODEL, [{ role: 'system', content: perceivePrompt(known) }, { role: 'user', content }]);
  // A listed device is used only when the AI picked it from the list AND its own name for the item shares a word with it
  // ("pedestal fan" and "standing fan"; not "electric kettle" and "microwave oven"). Anything else keeps the AI's own
  // name and matches no parts file. This check is code, so a wrong pick by the AI cannot put an item under the wrong device.
  const listed = pickListed(out.listed, out.name, known);
  return { category: String(listed || out.name || out.category || 'unknown').toLowerCase(), brand: out.brand ?? null, model: out.model ?? null,
    confidence: Number(out.confidence) || 0, visible_damage: Array.isArray(out.visible_damage) ? out.visible_damage.map(String) : [],
    notes: String(out.notes || ''), source: 'ilmu' };
}

export async function diagnose({ item, model, text }) {
  if (!KEY) return mockDiagnose(model, text);
  const faults = model.faults.map(f => ({ id: f.id, part: f.part, description: f.description }));
  const prompt = `You match a symptom to known faults of a ${model.category}.
Known faults: ${JSON.stringify(faults)}
Reply with JSON only:
{"suspects": [{"fault_id": one of the ids above, "confidence": number 0..1}] (best first, at most 3),
 "summary": string (one or two plain sentences, no prices, no numbers with units, no links),
 "questions": string[] (ask at most 2 if the symptom is unclear, else empty)}
Never invent a fault id. Never give repair steps, prices or links.`;
  const out = await chat(TEXT_MODEL, [{ role: 'system', content: prompt },
    { role: 'user', content: `Item: ${JSON.stringify({ category: item.category, visible_damage: item.visible_damage })}\nSymptom: ${text || '(none given)'}` }]);
  return { suspects: Array.isArray(out.suspects) ? out.suspects : [], summary: String(out.summary || ''),
    questions: Array.isArray(out.questions) ? out.questions.map(String) : [], patch: Array.isArray(out.patch) ? out.patch : [],
    links: Array.isArray(out.links) ? out.links : [], source: 'ilmu' };
}

// ---- agent loop (issue #3) ----

// One turn of the agent loop: the text model either calls one of the tools or answers in text.
// Tools are {name, description, inputSchema}; the same list the loop runs.
export async function chatTools(messages, tools) {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: TEXT_MODEL, messages, temperature: 0, tool_choice: 'auto',
      tools: tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } })),
    }),
    signal: AbortSignal.timeout(30000),
  }).catch(e => { record(TEXT_MODEL, null, false); throw e; });
  if (!res.ok) { record(TEXT_MODEL, null, false); throw new Error(`ILMU ${res.status}: ${(await res.text()).slice(0, 200)}`); }
  const data = await res.json();
  record(TEXT_MODEL, data.usage, true);
  const msg = data.choices?.[0]?.message || {};
  return { content: typeof msg.content === 'string' ? msg.content : '', tool_calls: Array.isArray(msg.tool_calls) ? msg.tool_calls : [] };
}

const VERDICTS = ['confirmed', 'not_confirmed', 'unclear'];

// A close photo of one part: does it show the suspected fault?
export async function verifyPart({ imageBase64, mime = 'image/jpeg', part, category, faults = [] }) {
  if (!KEY) return { verdict: 'unclear', seen: 'Mock: no vision model is connected, so the part photo was not read.', source: 'mock' };
  const prompt = `You check a close photo of one part of a ${category}: the ${String(part).replace(/_/g, ' ')}.
Faults this part can have: ${JSON.stringify(faults)}
Reply with JSON only: {"verdict": "confirmed" | "not_confirmed" | "unclear", "seen": string (one short sentence of what is visible)}
"confirmed" only if the photo clearly shows the fault. If the photo is blurred or shows another part, say "unclear".`;
  const out = await chat(VISION_MODEL, [{ role: 'system', content: prompt },
    { role: 'user', content: [{ type: 'text', text: 'Part photo.' }, { type: 'image_url', image_url: { url: `data:${mime};base64,${imageBase64}` } }] }]);
  return { verdict: VERDICTS.includes(out.verdict) ? out.verdict : 'unclear', seen: String(out.seen || '').slice(0, 300), source: 'ilmu' };
}

// For the offline agent policy: the same keyword match the mock diagnosis uses.
export const mockSuspects = (model, text) => mockDiagnose(model, text);

// ---- upcycle concept image (issue #7) ----

const checkPrompt = (design, partNames) => `You check a concept image of a handmade object against its design.
The object is "${design.title}", made only from: ${partNames.join('; ')}.
Reply with JSON only:
{"shows_object": boolean (the image shows one handmade object like this),
 "electrical_visible": boolean (true if you see any motor, power cord, plug, electrical wiring, switch, circuit board, battery, bulb or lamp; a metal fan guard or grille is not electrical),
 "unexpected_items": string[] (materials or objects in the object itself that are not in the list; ignore the plain background and what the object holds for its purpose: ${design.use?.holds || design.what_it_is || 'not given'}),
 "missing_parts": string[] (parts from the list you cannot see)}
Describe only what is visible. Do not judge style.`;

// Returns what the vision model saw. Whether that is a match is decided in code.
export async function checkConceptImage({ design, partNames, image }) {
  if (!KEY) return { source: 'mock', checked: false };
  const out = await chat(VISION_MODEL, [{ role: 'system', content: checkPrompt(design, partNames) },
    { role: 'user', content: [{ type: 'text', text: 'Check this concept image.' }, { type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.base64}` } }] }]);
  const list = v => (Array.isArray(v) ? v.map(String).slice(0, 10) : []);
  return { source: 'ilmu', checked: true, shows_object: out.shows_object !== false, electrical_visible: out.electrical_visible === true,
    unexpected_items: list(out.unexpected_items), missing_parts: list(out.missing_parts) };
}

// ---- mock ----

// Keyword at the start of a word, so "tik" does not match "elektrik".
const has = (t, k) => new RegExp(`(^|[^a-z])${k.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(t);

const CATEGORY_WORDS = [['standing fan', ['fan', 'kipas']]];

function mockPerceive(text, hasImage) {
  const t = text.toLowerCase();
  for (const [category, words] of CATEGORY_WORDS) {
    if (words.some(w => has(t, w))) {
      return { category, brand: null, model: null, confidence: 0.9, visible_damage: [], notes: 'Mock: recognised from the text, the photo was not read.', source: 'mock' };
    }
  }
  return { category: 'unknown', brand: null, model: null, confidence: hasImage ? 0.3 : 0.1, visible_damage: [],
    notes: 'Mock: no vision model is connected, so the photo was not read.', source: 'mock' };
}

function mockDiagnose(model, text = '') {
  const t = text.toLowerCase();
  const scored = model.faults
    .map(f => ({ f, hits: f.keywords.filter(k => has(t, k)).length }))
    .filter(x => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3);
  if (!scored.length) {
    return { suspects: [], summary: '', questions: ['What happens when you switch it on? For example: no sound at all, a hum, a smell, or shaking.'], patch: [], links: [], source: 'mock' };
  }
  const top = scored[0].hits;
  return {
    suspects: scored.map(x => ({ fault_id: x.f.id, confidence: Math.min(0.9, 0.5 + 0.2 * x.hits) * (x.hits === top ? 1 : 0.7) })),
    summary: scored[0].f.description, questions: [], patch: [], links: [], source: 'mock',
  };
}
