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
  const result = (tier, cost, ratio) => ({
    tier, fault_id: fault?.id ?? null, threshold: THRESHOLD,
    repair_cost_rm: cost ?? null, ratio: ratio ?? null, ratio_pct: ratio == null ? null : pct(ratio),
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
    return result('not_worth_fixing', partCost, partOnly);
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

// The ratio as a number for the page, with every input's source.
export function worthNumbers(worth) {
  if (worth.ratio == null) return [];
  const sources = [worth.inputs.part_cost_rm, worth.inputs.labour_rm, worth.inputs.new_price_rm].filter(Boolean).map(x => x.source);
  return [
    { id: 'repair_cost_rm', label: 'Repair cost (upper)', value: worth.repair_cost_rm, unit: 'RM', estimated: !!worth.inputs.part_cost_rm?.estimated, source: sources.slice(0, -1).join('; ') },
    { id: 'repair_ratio_pct', label: 'Repair cost as a share of a new unit', value: worth.ratio_pct, unit: '%', estimated: !!worth.inputs.part_cost_rm?.estimated, source: `50% rule; ${sources.join('; ')}` },
  ];
}
