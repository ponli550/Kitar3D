import { factors } from './library.js';
import { optionNumbers } from './simulate.js';
// A list of written-off assets in, one report out. For organisations that
// dispose of many devices at once. No AI: rows are matched by name against
// the device library, and rows that match nothing are listed, never guessed.
import { matchModel } from './library.js';
import { assess } from './aspects/total-loss.js';
import { HttpError } from './errors.js';

const MAX_ROWS = 5000;
const COLS = {
  category: ['category', 'description', 'item', 'type', 'jenis', 'keterangan', 'perihal', 'aset', 'asset'],
  quantity: ['quantity', 'qty', 'kuantiti', 'bilangan', 'bil', 'unit'],
  asset_id: ['asset_id', 'id', 'asset no', 'no siri', 'no. siri', 'serial', 'no pendaftaran', 'tag'],
};

// Small CSV reader: commas, quoted fields, one header row.
export function parseCsv(text) {
  const rows = [];
  for (const line of String(text).split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',' || c === ';' || c === '\t') { cells.push(cur.trim()); cur = ''; }
      else cur += c;
    }
    cells.push(cur.trim()); rows.push(cells);
  }
  if (rows.length < 2) throw new HttpError(400, 'The CSV needs a header row and at least one data row.');
  const head = rows[0].map(h => h.toLowerCase());
  const find = names => head.findIndex(h => names.includes(h));
  const ci = find(COLS.category), qi = find(COLS.quantity), ai = find(COLS.asset_id);
  if (ci < 0) throw new HttpError(400, `The CSV needs a column named one of: ${COLS.category.join(', ')}.`);
  return rows.slice(1).map(r => ({ category: r[ci], quantity: qi >= 0 ? r[qi] : 1, asset_id: ai >= 0 ? r[ai] : null,
    // More filled cells than the header has: a comma inside a value split the row, so no cell can be trusted.
    ...(r.slice(head.length).some(c => c) ? { split: r.slice(Math.max(qi, 0)).join(',') } : {}) }));
}

// How many devices a row stands for. Nothing given means one device per row. "1,200" and "1 200" are read as 1200.
// Anything else that is not a whole number above zero gives null: the row is listed, not counted.
export function readQuantity(value) {
  const s = String(value ?? '').trim();
  if (!s) return 1;
  if (!/^(\d+|\d{1,3}([, ]\d{3})+)(\.0{1,2})?$/.test(s)) return null;
  const n = Number(s.replace(/[, ]/g, ''));
  return n > 0 && Number.isSafeInteger(n) ? n : null;
}

const pick = (numbers, id) => numbers.find(n => n.id === id)?.value ?? null;
const add = (a, b) => (b == null ? a : (a ?? 0) + b);
const r1 = n => (n == null ? null : Math.round(n * 10) / 10);

export function fleet({ items, csv, org_type = 'government' }) {
  const list = csv ? parseCsv(csv) : items;
  if (!Array.isArray(list) || !list.length) throw new HttpError(400, 'Send items (a list) or csv (text).');
  if (list.length > MAX_ROWS) throw new HttpError(413, `At most ${MAX_ROWS} rows.`);

  const groups = new Map(); const unmatched = [], unread = [];
  for (const row of list) {
    const qty = row.split ? null : readQuantity(row.quantity);
    if (qty === null) { unread.push({ category: row.category ?? null, quantity: String(row.split ?? row.quantity), asset_id: row.asset_id ?? null }); continue; }
    const { model } = matchModel({ category: row.category });
    if (!model) { unmatched.push({ category: row.category ?? null, quantity: qty, asset_id: row.asset_id ?? null }); continue; }
    const g = groups.get(model.id) || { model, quantity: 0, asset_ids: [] };
    g.quantity += qty; if (row.asset_id) g.asset_ids.push(row.asset_id);
    groups.set(model.id, g);
  }

  const t = { devices: 0, mass_kg: 0, sell: { kept_kg: 0, rm_min: null, rm_max: null, parts_without_price: 0 }, upcycle: { kept_kg: 0 },
    recovery: { co2e_avoided_min_kg: 0, co2e_avoided_max_kg: 0, mass_without_factor_kg: 0 },
    what_if_burn: { co2_kg: 0, energy_kwh: 0, grid_credit_kg: 0, open_burn_dioxin_ng_teq: 0, mass_without_factor_kg: 0, flame_retardant_plastic_kg: 0 }, hazards: {} };
  const by_device = [];
  for (const { model, quantity, asset_ids } of groups.values()) {
    const a = assess(model);
    const sell = a.options[0].numbers, up = a.options[1].numbers, burn = a.what_if.burn;
    const rec = optionNumbers(model, 'recycle').numbers; // everything to licensed recovery
    const q = id => r1((pick(burn, id) || 0) * quantity);
    const row = {
      model_id: model.id, category: model.category, quantity, asset_ids: asset_ids.slice(0, 50),
      mass_kg: r1(a.total_mass_kg * quantity),
      sell_parts: { kept_in_use_kg: r1(pick(sell, 'kept_in_use_kg') * quantity), resale_rm_min: pick(sell, 'resale_rm_min') == null ? null : pick(sell, 'resale_rm_min') * quantity,
        resale_rm_max: pick(sell, 'resale_rm_max') == null ? null : pick(sell, 'resale_rm_max') * quantity, parts_without_price: pick(sell, 'parts_without_price') },
      upcycle: { kept_in_use_kg: r1(pick(up, 'kept_in_use_kg') * quantity), recipes: a.options[1].recipes },
      recovery: { co2e_avoided_min_kg: r1((pick(rec, 'recovery_co2e_avoided_min') || 0) * quantity), co2e_avoided_max_kg: r1((pick(rec, 'recovery_co2e_avoided_max') || 0) * quantity), mass_without_factor_kg: r1(pick(rec, 'recovery_mass_without_factor_kg') * quantity) },
      what_if_burn: { co2_kg: q('burn_co2_kg'), energy_kwh: q('burn_energy_kwh'), grid_credit_kg: q('burn_grid_credit_kg'), open_burn_dioxin_ng_teq: q('open_burn_dioxin_ng_teq'), mass_without_factor_kg: q('burn_mass_without_factor_kg'), flame_retardant_plastic_kg: q('flame_retardant_plastic_kg') },
      hazards: a.what_if.hazards.map(h => h.hazard),
    };
    by_device.push(row);
    t.devices += quantity; t.mass_kg += row.mass_kg;
    t.sell.kept_kg += row.sell_parts.kept_in_use_kg; t.sell.rm_min = add(t.sell.rm_min, row.sell_parts.resale_rm_min); t.sell.rm_max = add(t.sell.rm_max, row.sell_parts.resale_rm_max);
    t.sell.parts_without_price += row.sell_parts.parts_without_price * quantity;
    t.upcycle.kept_kg += row.upcycle.kept_in_use_kg;
    for (const k of Object.keys(t.what_if_burn)) t.what_if_burn[k] += row.what_if_burn[k];
    for (const k of Object.keys(t.recovery)) t.recovery[k] += row.recovery[k];
    for (const h of row.hazards) t.hazards[h] = (t.hazards[h] || 0) + quantity;
  }
  for (const o of [t, t.sell, t.upcycle, t.recovery, t.what_if_burn]) for (const k of Object.keys(o)) if (typeof o[k] === 'number') o[k] = r1(o[k]);
  // The same carbon figure in everyday terms, from one published conversion. Rounded down, so it never overstates.
  const tree = factors.equivalents.tree_seedling_10y;
  t.recovery.put_another_way = {
    tree_seedlings_10y_min: Math.floor(t.recovery.co2e_avoided_min_kg / tree.kg_co2_per_tree), tree_seedlings_10y_max: Math.floor(t.recovery.co2e_avoided_max_kg / tree.kg_co2_per_tree),
    kg_co2_per_tree: tree.kg_co2_per_tree, source: tree.source, note: tree.note,
  };

  return {
    org_type,
    totals: { ...t, what_if_burn: { simulation_only: true, recommended: false, ...t.what_if_burn } },
    by_device,
    unmatched: { rows: unmatched.length, devices: unmatched.reduce((a, u) => a + u.quantity, 0), items: unmatched.slice(0, 200) },
    unread_quantity: { rows: unread.length, items: unread.slice(0, 200) },
    caveats: ['Masses and prices marked as estimates in the device files carry through to these totals.', 'Unmatched rows, and rows whose quantity could not be read, are not counted in any total.',
      'Device masses are those of one typical published device per type, not of the listed assets.',
      'Parts whose mass is not in the source are listed but not weighed, so mass kept in use is a lower bound.', 'Burning and landfill figures are a simulation, not a recommendation.',
      'Carbon figures cover plastics, steel, aluminium, copper and plain glass only. Circuit boards, batteries and display panels have no published factor per kg and are reported as mass not counted.',
      'Recovery credits are US figures (EPA WARM); the grid figure is Peninsular Malaysia 2024, provisional.',
      'The dioxin figure is for circuit boards burned in the open; burn CO2 is for a controlled incinerator.'],
    sources: { grid: factors.grid, equivalents: factors.equivalents, burn: factors.burn.source, pollutants: factors.pollutants, legal: factors.legal },
  };
}
