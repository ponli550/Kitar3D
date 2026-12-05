// Aspect registry. The order is the circular path an item walks:
// each aspect that does not work out hands over to the next one.
import { emptySuggestion } from '../contracts.js';
import { factors } from '../library.js';
import { sellLinks, recycleLinks } from '../links.js';
import { burnVsFix } from '../numbers.js';
import { repair } from './repair.js';

export const ORDER = ['repair', 'sell', 'upcycle', 'recycle', 'end_of_life'];

const tag = (arr, extra) => arr.map(x => ({ ...x, ...extra }));
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

// Sell: no AI. Search links built from the item, opened in the user's browser.
async function sell({ item, model }) {
  const s = emptySuggestion('sell');
  s.source = 'code';
  const words = [item.brand, item.model, model.category].filter(Boolean).join(' ');
  s.summary = `Check what a used ${model.category} goes for, then list it as working or "for parts".`;
  s.links = tag(sellLinks(words), { from_template: true });
  s.next_aspect = 'upcycle';
  return s;
}

// Recycle: no AI. Sorts every part into a route using the model file.
async function recycle({ model }) {
  const s = emptySuggestion('recycle');
  s.source = 'code';
  const by = {};
  for (const l of model.links) (by[l.route] ||= []).push(l);
  s.routes = Object.entries(by).map(([route, parts]) => ({ route, parts: parts.map(p => p.name), mass_kg: round(parts.reduce((a, p) => a + p.mass_kg, 0)) }));
  s.summary = 'Take it apart and sort the parts: metal to a scrap buyer, marked plastic to recycling, capacitor and fuse to an e-waste collection centre.';
  s.steps = model.joints.filter(j => j.type !== 'fixed').map((j, i) => ({ n: i + 1, joint: j.name, part: j.child, tool: j.tool, fastener: j.fastener, text: j.action, joint_value: j.limits.upper }));
  s.patch = s.steps.map(st => ({ target: 'joint', name: st.joint, field: 'value', value: st.joint_value }));
  s.links = tag(recycleLinks(), { from_template: true });
  const plasticKg = (by.plastic || []).reduce((a, p) => a + p.mass_kg, 0);
  const [lo, hi] = factors.recycle.co2e_saved_kg_per_kg;
  const src = `${factors.recycle.source} (${factors.recycle.url})`;
  s.numbers = tag([
    { id: 'recycle_plastic_kg', label: 'Plastic that can be recycled', value: round(plasticKg), unit: 'kg', estimated: true, source: 'Part masses in the model file' },
    { id: 'recycle_co2e_saved_min', label: 'CO2e saved by recycling the plastic, low', value: round(plasticKg * lo, 1), unit: 'kg CO2e', estimated: true, source: src },
    { id: 'recycle_co2e_saved_max', label: 'CO2e saved by recycling the plastic, high', value: round(plasticKg * hi, 1), unit: 'kg CO2e', estimated: true, source: src },
  ], { from_table: true });
  s.next_aspect = 'end_of_life';
  return s;
}

// End of life: what happens if it is burned or dumped. Numbers from the table only.
async function endOfLife({ model }) {
  const s = emptySuggestion('end_of_life');
  s.source = 'code';
  s.summary = `If it is thrown away: ${factors.landfill.text} Burning recovers a little electricity and releases the carbon.`;
  s.numbers = tag(burnVsFix(model, null), { from_table: true });
  s.notes = [{ text: factors.landfill.text, source: `${factors.landfill.source} (${factors.landfill.url})` }];
  s.next_aspect = null;
  return s;
}

async function upcycle() {
  const s = emptySuggestion('upcycle');
  s.source = 'code';
  s.summary = 'Not built yet.';
  s.not_built = true;
  s.next_aspect = 'recycle';
  return s;
}

export const aspects = { repair, sell, upcycle, recycle, end_of_life: endOfLife };

// Where an item goes next when an aspect did not work out.
export function nextAspect(current, suggested) {
  if (suggested && ORDER.includes(suggested)) return suggested;
  const i = ORDER.indexOf(current);
  return i >= 0 && i < ORDER.length - 1 ? ORDER[i + 1] : null;
}
