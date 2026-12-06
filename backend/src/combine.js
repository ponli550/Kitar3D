// Several photos, one idea: the AI names each item, code decides which may be used, and the AI then invents things that
// join the allowed items. Nothing is stored: the photos are read, the answer is returned, and that is all.
//
// Code decides, not the AI:
//   - an item the AI is unsure of (below 0.6) or cannot name is left out;
//   - an item whose device file says high voltage or holds a battery, or whose catalogue type may not be kept, is refused;
//   - an idea must use at least two allowed items, by photo number, and pass the same rules as single-item ideas
//     plus one more: every item stays whole.
import { perceive, chatJson, llmMode } from './llm.js';
import { matchType, catalogueBasis } from './catalogue.js';
import { matchModel, categories } from './library.js';
import { checkIdea, IDEA_RULES } from './ideas.js';
import { improve } from './improve.js';
import { HttpError } from './errors.js';

export const MIN_PHOTOS = 2, MAX_PHOTOS = 6;
const MAX_PHOTO_CHARS = 1_600_000; // about 1.2 MB a photo as base64, so six fit in one request
const MIN_CONFIDENCE = 0.6;
const MAX_IDEAS = 4;
const MIMES = ['image/jpeg', 'image/png', 'image/webp'];

/** Joining items tempts the AI to take pieces off them. With no check of what is inside, every item stays whole. */
export const WHOLE_RULE = { id: 'stays_whole', text: 'Every item stays whole: no piece is taken off any of them.',
  re: /\b((detach|saw off|remove|take off|pull off|pop off|pry off|snap off|unclip|strip)\b[^.\n]{0,40}\b(guards?|grills?|grilles?|blades?|keys|keycaps?|lids?|plates?|knobs?|dials?|antennas?|handles?|poles?|covers?|panels?|trays?|bowls?|doors?|housing|motor|base)\b|empty (fan |motor )?housing|key wells|inside the (fan |motor )?housing|without (its|the) (guard|blades?|lid|keys)|\b(lid|cover|guard|grill|grille|blades?)\b[^.\n]{0,30}\b(removed|taken off)\b|\b(fill|pack|stuff)\b[^.\n]{0,40}\b(motor|housing)\b|\binside (the |its )?([a-z]+('s)? )?(case|casing)\b)/i };
export const COMBINE_RULES = [...IDEA_RULES, WHOLE_RULE].map(r => ({ id: r.id, text: r.text })).concat([{ id: 'joins_two', text: 'An idea joins at least two of the allowed items, named by photo number.' }]);

/** What code allows for one named item. */
export function allowItem(seen) {
  const name = seen?.category;
  if (!name || name === 'unknown' || !(seen.confidence >= MIN_CONFIDENCE)) return { state: 'not_recognised', reason: 'The AI could not name this item with enough confidence, so it is left out.', hazards: [] };
  const { model } = matchModel(seen);
  if (model?.high_voltage) return { state: 'refused', reason: 'This appliance holds dangerous voltage even when unplugged. It goes whole to a technician or licensed recovery.', hazards: [] };
  if (model?.links?.some(p => /batter/i.test(p.name))) return { state: 'refused', reason: 'This device holds a battery. It is not safe to glue, paint or keep as decoration; it goes to e-waste collection.', hazards: [] };
  const type = matchType(name);
  if (type && !type.reuse_whole) return { state: 'refused', reason: 'This kind of device is not safe to keep or decorate, even closed. It goes whole to e-waste collection.', hazards: type.hazards };
  return { state: 'allowed', reason: null, hazards: type?.hazards ?? [] };
}

const prompt = items => `You invent upcycling ideas that COMBINE several broken household items into ONE new object.
Think like a product designer with a sense of humour: the result should make someone say "I want that". Give it a clear job in a home, a garden, a classroom or a shop, and a form where each item's shape is the reason it is there (a round body holds, a flat body carries, a tall body lifts).
The items, by photo number:
${items.map(x => `${x.n}. ${x.name}`).join('\n')}
Hard rules, because nobody has checked what is inside these devices:
- Every item stays whole and closed. Never open one, take it apart, or take any piece off it.
- Everything stays unpowered. Never plug in, power or rewire anything, and add no lights or batteries. A power cord may be cut off flush; that is the only cut.
- Not for food, drink or animals.
- Nothing burns or gets hot on or in it: no candles, incense or lamps.
- It must stand up in real life: heavy items low, light items high, every joint something glue, rope or cable ties can really hold.
Join the items with common household materials (rope, cable ties, glue, paint, wood offcuts, cloth, soil and plants).
Reply with JSON only: {"ideas": [{"title": string (short, memorable), "what_it_is": string (one sentence: what it is and what it is for), "uses": number[] (photo numbers of the items it joins, at least 2), "roles": [{"n": number, "becomes": string (what that item becomes, a few words)}], "steps": string[] (3 to 5 short steps), "materials": string[], "could_sell": boolean (true only if a stranger might pay for it), "sell_as": string (2 to 4 words a buyer would search for)}]}
Give exactly 4 different ideas with different jobs. At least one must use every item.`;

/** Checks one combined idea. `allowed` is the set of photo numbers the idea may use. */
export function checkCombined(raw, allowed) {
  const uses = [...new Set(Array.isArray(raw?.uses) ? raw.uses.filter(Number.isInteger) : [])];
  const title = typeof raw?.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 80) : '(no title)';
  if (uses.length < 2 || uses.some(n => !allowed.has(n))) return { ok: false, title, rule: 'joins_two', reason: 'The idea did not join at least two of the allowed items.' };
  const roles = (Array.isArray(raw?.roles) ? raw.roles : []).filter(r => uses.includes(r?.n) && typeof r?.becomes === 'string' && r.becomes.trim()).map(r => ({ n: r.n, becomes: r.becomes.trim().slice(0, 80) }));
  const text = [raw?.title, raw?.what_it_is, ...(Array.isArray(raw?.steps) ? raw.steps : []), ...roles.map(r => r.becomes)].filter(s => typeof s === 'string').join('\n');
  if (WHOLE_RULE.re.test(text)) return { ok: false, title, rule: WHOLE_RULE.id, reason: WHOLE_RULE.text };
  const c = checkIdea({ ...raw, add_ons: [] });
  if (!c.ok) return c;
  const { add_ons, ...idea } = c.idea;
  return { ok: true, idea: { ...idea, uses: uses.sort((a, b) => a - b), roles } };
}

/** `photos`: [{ image_base64, mime }]. Returns the items with what code decided for each, and the ideas that passed. */
export async function combine({ photos }) {
  if (!Array.isArray(photos) || photos.length < MIN_PHOTOS || photos.length > MAX_PHOTOS) throw new HttpError(400, `Send ${MIN_PHOTOS} to ${MAX_PHOTOS} photos.`);
  for (const p of photos) {
    if (typeof p?.image_base64 !== 'string' || !p.image_base64) throw new HttpError(400, 'Each photo needs image_base64.');
    if (p.image_base64.length > MAX_PHOTO_CHARS) throw new HttpError(413, 'A photo is too large. Send photos of about 1 MB or less.');
    if (!MIMES.includes(p.mime ?? 'image/jpeg')) throw new HttpError(400, `mime must be one of ${MIMES.join(', ')}.`);
  }
  const base = { items: [], rules: COMBINE_RULES, basis: catalogueBasis(), ideas: [], dropped: [] };
  if (llmMode() !== 'ilmu') return { ...base, by: 'mock', message: 'No AI key is set on the server, so the photos were not read and no ideas were made.' };
  const seen = await Promise.allSettled(photos.map(p => perceive({ imageBase64: p.image_base64, mime: p.mime ?? 'image/jpeg', known: categories() })));
  const items = seen.map((s, i) => {
    if (s.status !== 'fulfilled') return { n: i + 1, name: null, confidence: null, state: 'not_read', reason: 'The AI service did not read this photo.', hazards: [] };
    return { n: i + 1, name: s.value.category === 'unknown' ? null : s.value.category, confidence: s.value.confidence, ...allowItem(s.value) };
  });
  const allowed = items.filter(x => x.state === 'allowed');
  if (allowed.length < 2) return { ...base, items, by: 'code', message: 'Fewer than two of the items may be used, so there is nothing to combine.' };
  const out = await chatJson([{ role: 'system', content: prompt(allowed) }, { role: 'user', content: 'Combine them.' }], { temperature: 0.8 });
  const ok = new Set(allowed.map(x => x.n));
  const checked = (Array.isArray(out?.ideas) ? out.ideas.slice(0, 8) : []).map(r => checkCombined(r, ok));
  return {
    ...base, items, by: 'ilmu',
    ideas: checked.filter(c => c.ok).map(c => c.idea).slice(0, MAX_IDEAS),
    dropped: checked.filter(c => !c.ok).map(({ title, rule, reason }) => ({ title, rule, reason })),
    message: checked.some(c => c.ok) ? null : 'The AI gave no idea that passed the rules. Ask again for a new set.',
  };
}

/** The words sent to the picture model. Built here from an idea that has already passed the rules, so the browser cannot
    send its own description. The picture is a concept: it can show an arrangement that would not stand up. */
export function picturePrompt(idea, items) {
  const name = n => items.find(x => x.n === n)?.name ?? 'household item';
  const parts = idea.uses.map(n => { const r = idea.roles.find(x => x.n === n); return `a whole ${name(n)}${r ? ` used as ${r.becomes.toLowerCase()}` : ''}`; });
  return `Product photograph of one handmade upcycled object, the whole object in frame, on a plain light studio background, soft daylight. The object is "${idea.title}": ${idea.what_it_is} It is made of ${parts.join(', ')}, joined with glue, rope or cable ties. Each of those items is complete, closed and recognisable, with nothing taken off it. No wires plugged in, no lights, no flame, no food. No text, no people, no hands.`.slice(0, 1900);
}

/** Step 1 of making a chosen idea: a concept picture, paid from the user's own Hi3D credits after they repeat the price. */
export function pictureRequest({ items, idea }) {
  const allowed = (Array.isArray(items) ? items : []).filter(x => Number.isInteger(x?.n) && x.n >= 1 && x.n <= MAX_PHOTOS && cleanName(x.name)).map(x => ({ n: x.n, name: cleanName(x.name) })).slice(0, MAX_PHOTOS);
  const c = checkCombined(idea, new Set(allowed.map(x => x.n)));
  if (!c.ok) throw new HttpError(400, `This idea cannot be made: ${c.reason}`);
  return { prompt: picturePrompt(c.idea, allowed), title: c.idea.title };
}

const SHAPE = '{"ideas": [{"title", "what_it_is", "uses": number[], "roles": [{"n", "becomes"}], "steps": string[], "materials": string[], "could_sell": boolean, "sell_as"}]}';
const cleanName = v => (typeof v === 'string' ? v.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim().slice(0, 40) : '');

/** The improver, asked for by the user: a second AI call criticises and rewrites ideas that already passed. Code checks the
    rewritten ideas with the same rules. What is sent back in is cleaned first, because it comes from the browser. */
export async function improveCombined({ items, ideas }) {
  const allowed = (Array.isArray(items) ? items : []).filter(x => Number.isInteger(x?.n) && x.n >= 1 && x.n <= MAX_PHOTOS && cleanName(x.name)).map(x => ({ n: x.n, name: cleanName(x.name) })).slice(0, MAX_PHOTOS);
  if (allowed.length < 2) throw new HttpError(400, 'Send the allowed items (n and name), at least two.');
  const ok = new Set(allowed.map(x => x.n));
  const draft = (Array.isArray(ideas) ? ideas.slice(0, MAX_IDEAS) : []).map(r => checkCombined(r, ok)).filter(c => c.ok).map(c => { const { links, ...idea } = c.idea; return idea; });
  if (!draft.length) throw new HttpError(400, 'Send the ideas to improve.');
  const base = { rules: COMBINE_RULES, ideas: [], dropped: [] };
  if (llmMode() !== 'ilmu') return { ...base, by: 'mock', improved: false, message: 'No AI key is set on the server, so nothing was improved.' };
  const context = `The ideas combine several broken household items into one object. The items, by photo number: ${allowed.map(x => `${x.n}. ${x.name}`).join('; ')}. Hard rules: every item stays whole and closed (no piece taken off, nothing drilled), nothing is powered or lit, nothing burns or gets hot, not for food, drink or animals; a power cord may be cut off flush.`;
  const out = await improve({ draft, context, shape: SHAPE });
  const checked = out.ideas.map(r => checkCombined(r, ok));
  return {
    ...base, by: 'ilmu', improved: out.improved,
    ideas: checked.filter(c => c.ok).map(c => c.idea).slice(0, MAX_IDEAS),
    dropped: checked.filter(c => !c.ok).map(({ title, rule, reason }) => ({ title, rule, reason })),
    message: !out.improved ? 'The second look did not answer, so the ideas are unchanged.' : checked.some(c => c.ok) ? null : 'None of the rewritten ideas passed the rules. The first set stands.',
  };
}
