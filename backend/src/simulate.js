// The one calculator. Every figure about what happens to a device's materials
// is worked out here, from the device file and the factors table. Where the
// table has no sourced figure, the result is null with a note, never a guess.
import { factors } from './library.js';

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const M = () => factors.materials;
const NO_FIGURE = 'No sourced figure entered yet';

// "PC+ABS" -> its own row if there is one, else the generic plastic row.
export function factorFor(material) {
  const m = M();
  if (m[material] && typeof m[material] === 'object') return m[material];
  if (/^(PC|PA6|LDPE|HDPE|PBT|PC\+ABS|plastic)/i.test(material)) return m.plastic;
  if (/steel|iron/i.test(material)) return m.steel;
  if (/alumin/i.test(material)) return m.aluminium;
  if (/copper/i.test(material)) return m.copper;
  return m.mixed;
}

export const isFlameRetardant = link => /FR/.test(link.marking || '') || (link.hazards || []).includes('bfr');
// A part whose mass is not in the source has mass_kg null: it is listed, never weighed or guessed.
const kg = l => l.mass_kg ?? 0;
export const totalMass = model => round(model.links.reduce((a, l) => a + kg(l), 0), 3);
export const unweighed = model => model.links.filter(l => l.mass_kg == null).map(l => l.name);
// A category template describes a typical device, not the one in front of the user.
const anyEstimated = (links, model) => links.some(l => l.mass_estimated) || !!model?.is_category_template;

// Where each part goes under one option. Every part has exactly one destination.
//   sell_parts: sellable parts are kept in use, the rest go to licensed recovery
//   upcycle:    parts used by the chosen recipes are kept in use, the rest go to recovery
//   recycle:    everything goes to licensed recovery
// `withhold` lists parts that may not leave yet (e.g. an unwiped drive); they go to recovery.
export function allocate(model, option, { usedParts = [], withhold = [] } = {}) {
  const used = new Set(usedParts), held = new Set(withhold);
  return model.links.map(l => {
    const keep = !held.has(l.name) && ((option === 'sell_parts' && l.sellable) || (option === 'upcycle' && used.has(l.name)));
    return { part: l.name, material: l.material, mass_kg: kg(l), weighed: l.mass_kg != null, destination: keep ? 'kept_in_use' : 'licensed_recovery', stream: l.route };
  });
}

const sum = (rows, dest) => round(rows.filter(r => r.destination === dest).reduce((a, r) => a + r.mass_kg, 0), 3);

// Figures for one option: mass kept in use, mass to recovery, money back, carbon avoided by recovery.
export function optionNumbers(model, option, opts = {}) {
  const rows = allocate(model, option, opts);
  const est = anyEstimated(model.links, model);
  const out = [
    { id: 'kept_in_use_kg', label: 'Kept in use', value: sum(rows, 'kept_in_use'), unit: 'kg', estimated: est, source: 'Part masses in the device file' },
    { id: 'to_recovery_kg', label: 'Sent to licensed recovery', value: sum(rows, 'licensed_recovery'), unit: 'kg', estimated: est, source: 'Part masses in the device file' },
  ];
  const keptNoMass = rows.filter(r => r.destination === 'kept_in_use' && !r.weighed).length;
  if (keptNoMass) out.push({ id: 'kept_parts_without_mass', label: 'Parts kept in use whose mass is not in the source', value: keptNoMass, unit: 'parts', estimated: false, source: 'Device file' });
  // Kept parts with no mass still sit in the material rows, so recovery figures are then an upper bound.
  const bound = keptNoMass ? { upper_bound: true, note: 'Upper bound: parts kept in use have no sourced mass, so their materials are still counted here.' } : {};
  Object.assign(out[1], bound);
  if (option === 'sell_parts') {
    const kept = new Set(rows.filter(r => r.destination === 'kept_in_use').map(r => r.part));
    const sold = model.links.filter(l => kept.has(l.name));
    const priced = sold.filter(l => Array.isArray(l.resale_rm));
    const src = [...new Set(priced.map(l => l.resale_source).filter(Boolean))].join('; ') || NO_FIGURE;
    out.push(
      { id: 'resale_rm_min', label: 'Money back from parts, low', value: priced.length ? round(priced.reduce((a, l) => a + l.resale_rm[0], 0), 0) : null, unit: 'RM', estimated: true, source: src },
      { id: 'resale_rm_max', label: 'Money back from parts, high', value: priced.length ? round(priced.reduce((a, l) => a + l.resale_rm[1], 0), 0) : null, unit: 'RM', estimated: true, source: src },
      { id: 'parts_without_price', label: 'Sellable parts with no price found', value: sold.length - priced.length, unit: 'parts', estimated: false, source: 'Device file' },
    );
  }
  // Carbon avoided by recovering the materials that go to recovery.
  let lo = 0, hi = 0, covered = 0, uncovered = 0; const srcs = new Set();
  for (const r of rows.filter(x => x.destination === 'licensed_recovery')) {
    const f = factorFor(r.material), range = f.recycle_co2e_avoided_kg_per_kg;
    if (!range) { uncovered += r.mass_kg; continue; }
    lo += r.mass_kg * range[0]; hi += r.mass_kg * range[1]; covered += r.mass_kg; srcs.add(f.recycle_source || f.source);
  }
  const rs = [...srcs].filter(Boolean).join('; ') || NO_FIGURE;
  out.push(
    { id: 'recovery_co2e_avoided_min', label: 'CO2e avoided by recovering materials, low', value: covered ? round(lo) : null, unit: 'kg CO2e', estimated: true, source: rs, ...bound },
    { id: 'recovery_co2e_avoided_max', label: 'CO2e avoided by recovering materials, high', value: covered ? round(hi) : null, unit: 'kg CO2e', estimated: true, source: rs, ...bound },
    { id: 'recovery_mass_without_factor_kg', label: 'Recovered mass not counted (no factor yet)', value: round(uncovered, 3), unit: 'kg', estimated: est, source: 'Factors table' },
  );
  return { allocation: rows, numbers: out };
}

// What would happen if the device were burned. A simulation, never a recommendation.
// Flame-retardant plastic is reported separately, not added to the energy figure.
export function burnWhatIf(model) {
  const eff = factors.burn.plant_efficiency;
  let mj = 0, co2 = 0, kg = 0, frKg = 0, unknownKg = 0; const srcs = new Set();
  for (const l of model.links) {
    const f = factorFor(l.material);
    if (l.mass_kg == null) continue;
    if (f.group === 'plastic' && isFlameRetardant(l)) { frKg += l.mass_kg; continue; }
    if (f.heat_mj_per_kg == null || f.burn_co2_kg_per_kg == null) { unknownKg += l.mass_kg; continue; }
    if (f.heat_mj_per_kg === 0) continue; // does not burn
    mj += l.mass_kg * f.heat_mj_per_kg; co2 += l.mass_kg * f.burn_co2_kg_per_kg; kg += l.mass_kg;
    if (f.source) srcs.add(f.source);
  }
  const kwh = mj * eff / 3.6;
  const src = [...srcs].join('; ') || factors.burn.source;
  const est = anyEstimated(model.links, model);
  const numbers = [
    { id: 'burn_energy_kwh', label: 'Electricity from burning the plastic', value: round(kwh), unit: 'kWh', estimated: true, source: src },
    { id: 'burn_run_hours', label: 'Hours that would run this appliance', value: model.rated_power_w ? Math.round((kwh * 1000) / model.rated_power_w) : null, unit: 'hours', estimated: true, source: src },
    { id: 'burn_co2_kg', label: 'CO2 released by burning it', value: round(co2), unit: 'kg CO2', estimated: true, source: src },
    { id: 'burnable_plastic_kg', label: 'Plastic that could be burned', value: round(kg, 2), unit: 'kg', estimated: est, source: 'Part masses in the model file' },
    { id: 'flame_retardant_plastic_kg', label: 'Flame-retardant plastic left out (must not be burned)', value: round(frKg, 2), unit: 'kg', estimated: est, source: 'Part markings in the model file' },
  ];
  if (unknownKg) numbers.push({ id: 'burn_mass_without_factor_kg', label: 'Mass not counted (no burn factor yet)', value: round(unknownKg, 3), unit: 'kg', estimated: est, source: 'Factors table' });
  // Dioxins: the only pollutant with a published figure per kg, and only for circuit boards.
  const boards = model.links.filter(l => factorFor(l.material).group === 'pcb' && l.mass_kg != null).reduce((a, l) => a + l.mass_kg, 0);
  const dx = factors.pollutants?.dioxin_ng_teq_per_kg;
  if (boards && dx) numbers.push(
    { id: 'open_burn_dioxin_ng_teq', label: 'Dioxins to air if the circuit boards are burned in the open', value: round(boards * dx.open_burn_circuit_boards.value), unit: 'ng TEQ', estimated: true, source: dx.open_burn_circuit_boards.source },
    { id: 'controlled_burn_dioxin_ng_teq', label: 'Dioxins to air for the same mass in a modern incinerator', value: round(boards * dx.controlled_incinerator.value, 2), unit: 'ng TEQ', estimated: true, source: `${dx.controlled_incinerator.source}. ${dx.controlled_incinerator.note}` },
  );
  if (factors.grid.co2e_kg_per_kwh != null) numbers.push({ id: 'burn_grid_credit_kg', label: 'CO2e of grid electricity that burning would replace', value: round(kwh * factors.grid.co2e_kg_per_kwh), unit: 'kg CO2e', estimated: true, source: factors.grid.source });
  return numbers;
}

// Hazards as plain flags: which parts, what they do when burned or dumped.
export function hazardFlags(model) {
  const by = {};
  for (const l of model.links) for (const h of l.hazards || []) (by[h] ||= []).push(l.name);
  if (model.links.some(l => isFlameRetardant(l))) by.bfr ||= model.links.filter(isFlameRetardant).map(l => l.name);
  return Object.entries(by).map(([hazard, parts]) => ({ hazard, parts: [...new Set(parts)], text: factors.hazards[hazard] || hazard }));
}
