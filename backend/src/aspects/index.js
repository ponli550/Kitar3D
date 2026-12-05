// Aspect registry. The order is the circular path an item walks:
// each aspect that does not work out hands over to the next one.
import { emptySuggestion } from '../contracts.js';
import { factors } from '../library.js';
import { sellLinks, recycleLinks } from '../links.js';
import { burnVsFix } from '../numbers.js';
import { optionNumbers } from '../simulate.js';
import { repair } from './repair.js';
import { splitParts } from '../design.js';
import { sellParts, upcycle as upcycleParts, recovery, whatIf } from './total-loss.js';

export const ORDER = ['repair', 'sell', 'upcycle', 'recycle'];
// A written-off device is never offered a repair.
export const TOTAL_LOSS_ORDER = ['sell_parts', 'upcycle', 'recycle'];
export const WHAT_IF = ['end_of_life'];
export const pathsFor = model => (model?.kind === 'total_loss' ? TOTAL_LOSS_ORDER : ORDER);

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
  s.numbers = tag(optionNumbers(model, 'recycle').numbers, { from_table: true });
  s.next_aspect = null; // licensed recovery is the last recommended step
  return s;
}

// End of life: what happens if it is burned or dumped. Numbers from the table only.
async function endOfLife({ model }) {
  const s = emptySuggestion('end_of_life');
  s.source = 'code';
  s.summary = `If it is thrown away: ${factors.landfill.text} Burning recovers a little electricity and releases the carbon.`;
  s.simulation_only = true;
  s.recommended = false;
  s.numbers = tag(burnVsFix(model, null), { from_table: true });
  s.notes = [{ text: factors.landfill.text, source: `${factors.landfill.source} (${factors.landfill.url})` }];
  s.next_aspect = null;
  return s;
}

// Upcycle (household): no AI here. It splits the parts and points to the upcycle
// agent, which takes the user's inventory and writes the design (src/upcycle.js).
async function upcycle({ model, org_type }) {
  const s = emptySuggestion('upcycle');
  s.source = 'code';
  const split = splitParts(model, org_type);
  s.safe_parts = split.safe.map(p => p.part);
  s.recovery = split.electrical;
  s.summary = split.safe.length
    ? `Electrical parts never go into an upcycle: they go to recovery. The ${s.safe_parts.length} safe parts can become something new with materials and tools you already have.`
    : `No part of this ${model.category} is safe to upcycle. Everything goes to recovery.`;
  s.agent = split.safe.length ? { start: '/api/upcycle/start', inventory: '/api/upcycle/inventory' } : null;
  s.next_aspect = 'recycle';
  return s;
}

const forKind = (totalLoss, other) => ctx => (ctx.model.kind === 'total_loss' ? totalLoss(ctx) : other(ctx));
export const aspects = {
  repair, sell,
  sell_parts: sellParts,
  upcycle: forKind(upcycleParts, upcycle),
  recycle: forKind(recovery, recycle),
  end_of_life: forKind(whatIf, endOfLife),
};

// Where an item goes next when an aspect did not work out.
export function nextAspect(current, suggested, order = ORDER) {
  if (suggested && order.includes(suggested)) return suggested;
  const i = order.indexOf(current);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : null;
}
