// Repair-worth rule (the "50% rule"). Code decides the tier, never the AI.
//
//   ratio = repair cost / price of a comparable new unit
//   DIY repair        the part is safe to replace yourself AND part cost < 50%
//   Shop repair       not safe to DIY AND part + labour < 50%
//   Not worth fixing  anything else -> Agent 2 (upcycle)
//
// The upper part cost is used, so the ratio is the worst case. A missing price
// is never guessed: the result is "cannot_decide" with the missing figure named.

export const THRESHOLD = 0.5;
export const TIERS = ['diy_repair', 'shop_repair', 'not_worth_fixing', 'cannot_decide'];

const pct = r => Math.round(r * 1000) / 10;
const isPrice = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;

export function repairWorth(model, fault) {
  const working = [];
  const missing = [];
  const newPrice = model?.new_price_rm;
  const partCost = Array.isArray(fault?.part_cost_rm) ? fault.part_cost_rm[1] : undefined;
  const labour = model?.labour_rm;
  const diyOk = fault?.diy_ok === true;
  const inputs = {
    new_price_rm: isPrice(newPrice) ? { value: newPrice, source: model.new_price_source } : null,
    part_cost_rm: isPrice(partCost) ? { value: partCost, source: fault.cost_source, estimated: !!fault.cost_estimated } : null,
    labour_rm: isPrice(labour) ? { value: labour, source: model.labour_source } : null,
    diy_ok: diyOk,
  };
  const result = (tier, cost, ratio, atLeast = false) => ({
    tier, fault_id: fault?.id ?? null, threshold: THRESHOLD,
    repair_cost_rm: cost ?? null, ratio: ratio ?? null, ratio_pct: ratio == null ? null : pct(ratio),
    headline: headline(tier, ratio, model?.category || 'unit', missing, atLeast),
    working, missing, inputs,
  });

  if (!fault) { missing.push('fault'); working.push('No confirmed fault, so there is no repair to price.'); return result('cannot_decide'); }
  if (!isPrice(newPrice)) missing.push('new_price_rm');
  if (!isPrice(partCost)) missing.push('part_cost_rm');
  if (missing.length) {
    working.push(`Missing ${missing.join(' and ')}. The rule does not guess a price.`);
    return result('cannot_decide');
  }

  working.push(`New ${model.category}: RM${newPrice} (${model.new_price_source}).`);
  working.push(`Part (${fault.part.replace(/_/g, ' ')}), upper cost: RM${partCost} (${fault.cost_source}).`);
  working.push(fault.diy_ok === true ? 'The part is safe to replace yourself.'
    : fault.diy_ok === false ? 'The part is not safe to replace yourself; a shop should do it.'
      : 'The data does not say whether this part is safe to replace yourself, so it is treated as shop only.');

  if (diyOk) {
    const ratio = partCost / newPrice;
    working.push(`RM${partCost} / RM${newPrice} = ${pct(ratio)}% of a new unit, ${ratio < THRESHOLD ? 'under' : 'not under'} the ${THRESHOLD * 100}% line.`);
    return result(ratio < THRESHOLD ? 'diy_repair' : 'not_worth_fixing', partCost, ratio);
  }

  // Shop repair. If the part alone is already at or over the line, labour cannot bring it under.
  const partOnly = partCost / newPrice;
  if (partOnly >= THRESHOLD) {
    working.push(`The part alone is RM${partCost} / RM${newPrice} = ${pct(partOnly)}% of a new unit. Labour only adds to that, so it is not worth fixing.`);
    return result('not_worth_fixing', partCost, partOnly, true);
  }
  if (!isPrice(labour)) {
    missing.push('labour_rm');
    working.push(`The part alone is ${pct(partOnly)}% of a new unit, but there is no sourced shop labour figure, so the shop case cannot be decided.`);
    return result('cannot_decide', partCost, partOnly);
  }
  const cost = partCost + labour;
  const ratio = cost / newPrice;
  working.push(`Shop labour: RM${labour} (${model.labour_source}).`);
  working.push(`(RM${partCost} + RM${labour}) / RM${newPrice} = ${pct(ratio)}% of a new unit, ${ratio < THRESHOLD ? 'under' : 'not under'} the ${THRESHOLD * 100}% line.`);
  return result(ratio < THRESHOLD ? 'shop_repair' : 'not_worth_fixing', cost, ratio);
}

// "What if the prices were different": the same rule, run again with prices the user typed.
// The typed prices are marked as such in every line of working, and the real verdict is returned beside it untouched.
export const TYPED_SOURCE = 'typed in for this what-if, not a sourced price';
const WHAT_IF_FIELDS = ['new_price_rm', 'part_cost_rm', 'labour_rm'];
const MAX_RM = 1_000_000;

export function whatIf(model, fault, changes = {}) {
  const errors = [];
  const given = {};
  for (const f of WHAT_IF_FIELDS) {
    const v = changes[f];
    if (v === undefined || v === null || v === '') continue;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > MAX_RM) errors.push(`${f} must be a number from 0 to ${MAX_RM}.`);
    else if (f === 'new_price_rm' && v === 0) errors.push('new_price_rm must be more than 0.');
    else given[f] = v;
  }
  if (!errors.length && !Object.keys(given).length) errors.push(`Send at least one of ${WHAT_IF_FIELDS.join(', ')}.`);
  if (errors.length) return { errors };
  const m = { ...model }, f = { ...fault };
  if ('new_price_rm' in given) { m.new_price_rm = given.new_price_rm; m.new_price_source = TYPED_SOURCE; }
  if ('labour_rm' in given) { m.labour_rm = given.labour_rm; m.labour_source = TYPED_SOURCE; }
  if ('part_cost_rm' in given) { f.part_cost_rm = [given.part_cost_rm, given.part_cost_rm]; f.cost_source = TYPED_SOURCE; f.cost_estimated = false; }
  const base = repairWorth(model, fault), changed = repairWorth(m, f);
  return { simulation_only: true, base, changed, changed_fields: Object.keys(given), verdict_changes: base.tier !== changed.tier };
}

const MISSING_LABEL = { new_price_rm: 'the price of a new unit', part_cost_rm: 'the part cost', labour_rm: 'a shop labour cost', fault: 'a confirmed fault' };

// One sentence the page can show as it is, e.g. "Fixing it costs 12% of a new standing fan."
// Written by code from the ratio, never by the AI.
function headline(tier, ratio, category, missing, atLeast) {
  const n = ratio == null ? null : Math.round(pct(ratio)); // from the shown ratio_pct, so the two never disagree
  if (tier === 'cannot_decide') return `Cannot say yet whether fixing is worth it: ${missing.map(m => MISSING_LABEL[m] || m).join(' and ')} is missing.`;
  if (tier === 'diy_repair') return `Fixing it yourself costs ${n}% of a new ${category}.`;
  if (tier === 'shop_repair') return `A shop repair costs ${n}% of a new ${category}.`;
  return `Fixing it costs ${atLeast ? 'at least ' : ''}${n}% of a new ${category}, over half the price of a new one. Not worth fixing.`;
}

// Where an item goes when it is not worth fixing: Agent 2, the upcycle agent.
// The session id lets the page call /api/aspect/upcycle on the same item.
export function handoverFor(worth, session_id) {
  if (worth?.tier !== 'not_worth_fixing') return null;
  return { to: 'upcycle', session_id: session_id ?? null, fault_id: worth.fault_id, tier: worth.tier, ratio_pct: worth.ratio_pct, reason: worth.headline };
}

// The ratio as a number for the page, with every input's source.
export function worthNumbers(worth) {
  if (worth.ratio == null) return [];
  const sources = [worth.inputs.part_cost_rm, worth.inputs.labour_rm, worth.inputs.new_price_rm].filter(Boolean).map(x => x.source);
  return [
    { id: 'repair_cost_rm', label: 'Repair cost (upper)', value: worth.repair_cost_rm, unit: 'RM', estimated: !!worth.inputs.part_cost_rm?.estimated, source: sources.slice(0, -1).join('; ') },
    { id: 'repair_ratio_pct', label: 'Repair cost as a share of a new unit', value: worth.ratio_pct, unit: '%', estimated: !!worth.inputs.part_cost_rm?.estimated, source: `50% rule; ${sources.join('; ')}` },
  ];
}
