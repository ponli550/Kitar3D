// Upcycle ideas for an item Kitar3D has no parts file for. The AI is free to be inventive; code decides what is shown.
// With no parts file nothing inside the device is known to be safe, so every idea must keep it closed and unpowered.
// An idea that breaks a rule is dropped and listed with the reason. No price is ever given: the sell links are searches.
import { chatJson, llmMode } from './llm.js';
import { sellLinks } from './links.js';
import { HttpError } from './errors.js';
import { matchType, catalogueBasis } from './catalogue.js';

export const IDEA_RULES = [
  { id: 'stays_closed', text: 'The device is never opened or taken apart.', re: /\b(open(s|ed|ing)? (it|the|up)|dismantl|disassembl|take(s|n)? apart|taking apart|unscrew|pry|drill|screw(s|ed|ing)? (through|into)|remove (the )?(back|cover|casing|housing|panel|motor|board|element)|gut(s|ted)?\b|hollow(ed)? out|strip (it|the))/i },
  { id: 'stays_unpowered', text: 'It is never plugged in, powered or rewired.', re: /\b(plug(ged)? (it )?in|plug it|power(ed)? (it )?(on|up)|switch(ed)? (it )?on|turn(ed)? (it )?on|mains|socket|rewir|solder|wiring|electrif|working (lamp|light|heater)|led strip|light bulb|bulb|batter(y|ies)|recharg)/i },
  { id: 'no_food', text: 'It is not used for food, drink or animals.', re: /\b(food|drink|cook|boil|serve(?! as\b)|snack|spices?|utensils?|cutlery|kitchen counter|fruit bowl|ice bucket|aquarium|fish|pet (bowl|feeder|bed)|bird ?feeder|feeder)\b/i },
  { id: 'no_flame', text: 'Nothing burns or gets hot on or in it.', re: /\b(candle|tea ?light|incense|flame|fire|burner|lantern|oil lamp|ashtray|heat(s|ed|ing)? (it|up))\b/i },
];
const MAX_IDEAS = 4;
// What code can draw onto the item's outline. The AI picks from this list; anything else is ignored.
export const ADD_ONS = {
  plant: 'a plant growing out of the top', paint: 'a painted pattern on the body', rope: 'rope or twine wrapped around it',
  legs: 'short legs under it', hanging: 'hung from a cord', cushion: 'a cushion on top', stationery: 'pens and brushes standing in it',
  hooks: 'hooks on the front', label: 'a hand-written tag', shelf: 'a board on top as a small shelf',
};
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Checks one idea from the AI. Returns the cleaned idea, or the rule it broke. */
export function checkIdea(raw) {
  const idea = {
    title: str(raw?.title, 80), what_it_is: str(raw?.what_it_is, 240),
    steps: Array.isArray(raw?.steps) ? raw.steps.map(s => str(s, 240)).filter(Boolean).slice(0, 6) : [],
    materials: Array.isArray(raw?.materials) ? raw.materials.map(s => str(s, 60)).filter(Boolean).slice(0, 8) : [],
    could_sell: raw?.could_sell === true, sell_as: str(raw?.sell_as, 60),
    add_ons: [...new Set(Array.isArray(raw?.add_ons) ? raw.add_ons.filter(a => Object.hasOwn(ADD_ONS, a)) : [])].slice(0, 3),
  };
  if (!idea.title || !idea.what_it_is || idea.steps.length < 2) return { ok: false, title: idea.title || '(no title)', rule: 'incomplete', reason: 'The idea had no title, no description or fewer than two steps.' };
  const text = [idea.title, idea.what_it_is, ...idea.steps, ...idea.materials].join('\n');
  const broken = IDEA_RULES.find(r => r.re.test(text));
  if (broken) return { ok: false, title: idea.title, rule: broken.id, reason: broken.text };
  // The price is the seller's to set. The links are searches for similar things, built by code.
  return { ok: true, idea: { ...idea, links: idea.could_sell && idea.sell_as ? sellLinks(idea.sell_as) : [] } };
}

const prompt = (name, type) => `You invent upcycling ideas for a broken ${name}. Think like a product designer with a sense of humour: each idea should make someone say "I want that".
Start from the shape: what is this body good at (holding, standing, hanging, carrying, framing)? Give each idea one clear everyday job in a home, garden, classroom or shop, and let the shape be the reason it works. Four ideas, four different jobs; no two planters. Name each one so it can be said out loud.
Hard rules, because nobody has checked what is inside this device:
- It stays closed. Never open it, take it apart, or remove anything from inside.
- It stays unpowered. Never plug it in, power it, rewire it or add lights or batteries. The power cord may be cut off flush; that is the only cut.
- Not for food, drink or animals.
- Nothing burns or gets hot on or in it: no candles, incense or lamps.
- It must work in real life: stable, the right size for its job, built in an afternoon.
${type?.hazards.length ? `Known about this kind of device: ${type.hazards.map(h => h.text).join(' ')}\n` : ''}Use the whole body or its outside as it is, plus common household materials (paint, string, soil and plants, cloth, glue, cardboard, wood offcuts).
Reply with JSON only: {"ideas": [{"title": string, "what_it_is": string (one sentence), "steps": string[] (3 to 5 short steps),
"materials": string[], "add_ons": string[] (1 to 3 of: ${Object.entries(ADD_ONS).map(([k, v]) => `${k} = ${v}`).join('; ')}; pick the ones that show this idea), "could_sell": boolean (true only if a stranger might pay for it), "sell_as": string (2 to 4 words a buyer would search for)}]}
Give exactly 4 different ideas.`;

/** Ideas for the item of an analyze session. `session` is the stored session; the item's name comes from the identification step. */
export async function ideasFor(session) {
  if (!session) throw new HttpError(404, 'Unknown session_id. Call /api/analyze first.');
  const name = session.item?.category;
  if (!name || name === 'unknown') throw new HttpError(400, 'The item was not recognised, so there is nothing to base ideas on. Try a clearer photo or name the item.');
  const rules = IDEA_RULES.map(r => ({ id: r.id, text: r.text }));
  const type = matchType(name);
  const base = { item: name, type, basis: catalogueBasis(), rules, ideas: [], dropped: [], refused: null };
  // Some devices are not safe to keep at home even closed. Code refuses before the AI is asked.
  if (type && !type.reuse_whole) return { ...base, by: 'code', refused: { reason: 'This kind of device is not safe to keep or decorate, even closed. It goes whole to e-waste collection.', hazards: type.hazards }, message: null };
  if (llmMode() !== 'ilmu') return { ...base, by: 'mock', message: 'No AI key is set on the server, so no ideas were made. The stand-in AI does not invent ideas.' };
  const out = await chatJson([{ role: 'system', content: prompt(name, type) }, { role: 'user', content: `The item: ${name}. ${session.item.notes ? `Notes from the photo or the owner: ${String(session.item.notes).slice(0, 400)}` : ''}` }], { temperature: 0.8 });
  const list = Array.isArray(out?.ideas) ? out.ideas.slice(0, 8) : [];
  const checked = list.map(checkIdea);
  return {
    ...base, by: 'ilmu',
    ideas: checked.filter(c => c.ok).map(c => c.idea).slice(0, MAX_IDEAS),
    dropped: checked.filter(c => !c.ok).map(({ title, rule, reason }) => ({ title, rule, reason })),
    message: checked.some(c => c.ok) ? null : 'The AI gave no idea that passed the rules. Ask again for a new set.',
  };
}

/** The words sent to the picture model for one idea. Built here from an idea that passes the rules again, and from the
    item's name as the server stored it, so the browser cannot send its own description. The picture is a concept only. */
export function ideaPictureRequest(session, raw) {
  if (!session) throw new HttpError(404, 'Unknown session_id. Call /api/analyze first.');
  const name = String(session.item?.category ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 40);
  if (!name || name === 'unknown') throw new HttpError(400, 'The item was not recognised, so there is nothing to draw.');
  const type = matchType(name);
  if (type && !type.reuse_whole) throw new HttpError(400, 'This kind of device is not safe to keep or decorate, so it is not drawn as an upcycled object.');
  const c = checkIdea(raw);
  if (!c.ok) throw new HttpError(400, `This idea cannot be made: ${c.reason}`);
  const extras = c.idea.add_ons.map(a => ADD_ONS[a]);
  const prompt = `Product photograph of one handmade upcycled object, the whole object in frame, on a plain light studio background, soft daylight. The object is "${c.idea.title}": ${c.idea.what_it_is} It is made from one whole ${name}${extras.length ? `, with ${extras.join(', ')}` : ''}. The ${name} is complete, closed and recognisable, with nothing taken off it. No wires plugged in, no lights, no flame, no food, no people, no text or logos.`;
  return { prompt, title: c.idea.title };
}
