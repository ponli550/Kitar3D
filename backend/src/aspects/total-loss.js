// Paths for a device that is written off (not worth repairing).
// Two options are offered: sell the parts, or upcycle. Licensed recovery takes
// whatever is left. Burning and landfill appear only as a what-if simulation.
// No AI here: everything comes from the device file, the recipes and the factors.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { emptySuggestion } from '../contracts.js';
import { factors, DATA_DIR } from '../library.js';
import { sellLinks, recycleLinks } from '../links.js';
import { optionNumbers, burnWhatIf, hazardFlags, totalMass, unweighed } from '../simulate.js';

const recipes = JSON.parse(readFileSync(path.join(DATA_DIR, 'upcycle.json'), 'utf8')).recipes;
const tag = (arr, extra) => arr.map(x => ({ ...x, ...extra }));
const nice = s => s.replace(/_/g, ' ');
// Organisations that must follow their own disposal procedure instead of an open marketplace.
const PROCEDURE_BOUND = ['government', 'school'];

export async function sellParts({ model, org_type }) {
  const s = emptySuggestion('sell_parts');
  s.source = 'code';
  // A high-voltage device is not opened, so none of its parts are offered.
  const parts = model.high_voltage ? [] : model.links.filter(l => l.sellable);
  const whole = model.links.filter(l => l.level !== 'material').length;
  s.parts = parts.map(l => ({ part: l.name, mass_kg: l.mass_kg, resale_rm: l.resale_rm, resale_source: l.resale_source, data_bearing: l.data_bearing, sell_whole: l.do_not_open }));
  s.summary = model.high_voltage
    ? `A ${model.category} holds a dangerous charge and is not opened. No parts are offered; the whole unit goes to licensed recovery.`
    : `${parts.length} of ${whole} parts of a ${model.category} can be removed and sold. The rest goes to licensed recovery.`;
  if (PROCEDURE_BOUND.includes(org_type)) {
    // AM 2.7 does not list an open-marketplace sale of parts. What it does say is quoted, not interpreted.
    const g = factors.legal.government;
    const cite = k => ({ text: `AM 2.7 para ${g[k].para}: "${g[k].text}"`, source: `${g.document} (${g.url})` });
    if (!model.high_voltage) s.summary = `${parts.length} of ${whole} parts of a ${model.category} can be removed for reuse. Sale on an open marketplace is not a method in the government disposal procedure, so no marketplace links are shown. Confirm the method with your asset officer.`;
    s.notes = [cite('spare_parts'), cite('gift'), cite('e_waste'), cite('scrap_sale')];
    s.procedure = { methods: g.methods, forms: g.forms, deadline: g.deadline };
  } else {
    s.links = tag(parts.flatMap(l => sellLinks(`${nice(l.name)} ${model.category}`).slice(0, 1).map(x => ({ ...x, label: `${x.label}: ${nice(l.name)}` }))), { from_template: true });
  }
  s.next_aspect = 'recycle';
  return s;
}

export async function upcycle({ model }) {
  const s = emptySuggestion('upcycle');
  s.source = 'code';
  const names = new Set(model.links.map(l => l.name));
  s.recipes = recipes.filter(r => r.devices.includes(model.category) && r.uses.every(p => names.has(p))).map(r => structuredClone(r));
  s.summary = s.recipes.length ? `${s.recipes.length} ways to give parts of this ${model.category} a second use. Upcycled items are not always sold.` : `No upcycling recipe for a ${model.category} yet.`;
  s.next_aspect = 'recycle';
  return s;
}

// Licensed recovery: the legal default, and where everything left over ends up.
export async function recovery({ model }) {
  const s = emptySuggestion('recycle');
  s.source = 'code';
  const by = {};
  for (const l of model.links) (by[l.route] ||= []).push(l);
  s.routes = Object.entries(by).map(([route, ps]) => ({ route, parts: ps.map(p => p.name), mass_kg: Math.round(ps.reduce((a, p) => a + (p.mass_kg ?? 0), 0) * 100) / 100 }));
  s.summary = 'Send the device, or what is left of it, to a registered e-waste collection centre or a licensed recovery facility.';
  s.links = tag(recycleLinks().slice(0, 1), { from_template: true });
  s.notes = [{ text: factors.legal.landfill, source: factors.legal.source }];
  s.next_aspect = null;
  return s;
}

// What if it were burned or dumped. Never a recommendation.
export async function whatIf({ model }) {
  const s = emptySuggestion('end_of_life');
  s.source = 'code';
  s.simulation_only = true;
  s.recommended = false;
  s.summary = 'Simulation only. This shows what burning or dumping would cause. Kitar3D does not recommend either.';
  s.numbers = tag(burnWhatIf(model), { from_table: true });
  s.hazards = hazardFlags(model);
  s.notes = [
    { text: factors.legal.landfill, source: factors.legal.source },
    { text: factors.landfill.text, source: `${factors.landfill.source} (${factors.landfill.url})` },
  ];
  s.next_aspect = null;
  return s;
}

// One answer for a written-off device: both options side by side, the leftover route, and the what-if.
export function assess(model, { withhold = [], usedParts } = {}) {
  const names = new Set(model.links.map(l => l.name));
  const fits = recipes.filter(r => r.devices.includes(model.category) && r.uses.every(p => names.has(p)));
  const noOpen = new Set(model.links.filter(l => l.do_not_open).map(l => l.name));
  const allowed = model.high_voltage ? [] : fits.filter(r => !r.opens.some(p => noOpen.has(p)));
  const used = usedParts || [...new Set(allowed.flatMap(r => r.uses))];
  const sell = optionNumbers(model, 'sell_parts', { withhold });
  const up = optionNumbers(model, 'upcycle', { usedParts: used, withhold });
  return {
    total_mass_kg: totalMass(model),
    parts_without_mass: unweighed(model),
    mass_source: [...new Set(model.links.map(l => l.mass_source).filter(Boolean))],
    mass_check: model.mass_check || null,
    options: [
      { option: 'sell_parts', label: 'Sell the parts', ...sell },
      { option: 'upcycle', label: 'Upcycle', recipes: allowed.map(r => r.id), ...up },
    ],
    comparison_note: 'Do not rank the options by CO2e. A part kept in use has no carbon figure here: no published per-kg figure for reused parts was found, so only material recovery is credited.',
    leftover_route: 'licensed_recovery',
    what_if: { simulation_only: true, recommended: false, burn: burnWhatIf(model), hazards: hazardFlags(model), legal: factors.legal },
  };
}
