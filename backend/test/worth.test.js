// Repair-worth rule (issue #4): the three tiers, the missing-price case, and
// a source on every price in the data files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

delete process.env.ILMU_API_KEY;
const { repairWorth, handoverFor, whatIf, TYPED_SOURCE } = await import('../src/worth.js');
const { runHooks } = await import('../src/hooks.js');
const { getModel, DATA_DIR } = await import('../src/library.js');
const { emptySuggestion } = await import('../src/contracts.js');
const { addRepairPlan } = await import('../src/aspects/repair.js');

const item = { category: 'standing fan', brand: null, model: null, confidence: 0.9, visible_damage: [] };
const fan = () => getModel('standing-fan');
const fault = (m, id) => m.faults.find(f => f.id === id);
const withLabour = (rm = 30) => ({ ...fan(), labour_rm: rm, labour_source: 'Test figure, not a real quote' });
// A repair suggestion for one fault, built the way the repair aspect builds it, then checked by the hooks.
const checked = (m, faultId) => {
  const s = addRepairPlan({ ...emptySuggestion('repair'), suspects: [{ fault_id: faultId, confidence: 0.8 }], summary: 'x' }, m);
  return runHooks({ suggestion: s, item, model: m, confirm: { unplugged: true } });
};
const worthLog = out => out.log.find(l => l.rule === 'repairWorthIt');

test('worth: DIY repair when the part is safe to replace and costs under 50% of a new unit', () => {
  const m = fan();
  const w = repairWorth(m, fault(m, 'capacitor_failed'));
  assert.equal(w.tier, 'diy_repair');
  assert.equal(w.repair_cost_rm, 15); // upper part cost
  assert.equal(w.ratio_pct, 11.6); // 15 / 129
  assert.deepEqual(w.missing, []);
  assert.ok(w.working.some(l => l.includes('RM15 / RM129 = 11.6%')));
  assert.equal(w.headline, 'Fixing it yourself costs 12% of a new standing fan.', 'a sentence the page can show as it is');
  assert.ok(w.inputs.new_price_rm.source && w.inputs.part_cost_rm.source);

  const out = checked(m, 'capacitor_failed');
  assert.equal(worthLog(out).decision, 'approve');
  assert.ok(out.suggestion.steps.length > 0, 'DIY tier keeps the teardown guide');
  const n = out.suggestion.numbers.find(x => x.id === 'repair_ratio_pct');
  assert.equal(n.value, 11.6);
  assert.ok(n.source && n.from_table);
});

test('worth: shop repair when the part is not DIY-safe and part + labour is under 50%', () => {
  const m = withLabour(30);
  const w = repairWorth(m, fault(m, 'thermal_fuse_blown'));
  assert.equal(w.tier, 'shop_repair');
  assert.equal(w.repair_cost_rm, 38); // 8 + 30
  assert.equal(w.ratio_pct, 29.5); // 38 / 129
  assert.equal(w.headline, 'A shop repair costs 30% of a new standing fan.');
  assert.ok(w.working.some(l => l.includes('(RM8 + RM30) / RM129')));

  const out = checked(m, 'thermal_fuse_blown');
  assert.equal(worthLog(out).decision, 'rewrite');
  assert.equal(out.suggestion.steps.length, 0, 'no DIY teardown for a part that is not safe to replace');
  assert.ok(out.suggestion.patch.every(p => p.target !== 'joint'));
  assert.equal(out.suggestion.job_card.fault_id, 'thermal_fuse_blown');
  assert.equal(out.suggestion.job_card.ratio_pct, 29.5);
});

test('worth: not worth fixing in every way the line can be crossed', () => {
  const m = fan();
  // Shop part alone over the line: labour is not needed to decide.
  const motor = repairWorth(m, fault(m, 'motor_coil_burnt'));
  assert.equal(motor.tier, 'not_worth_fixing');
  assert.deepEqual(motor.missing, []);
  assert.ok(motor.ratio > 2);
  assert.match(motor.headline, /at least 233% of a new standing fan.*Not worth fixing/);
  assert.deepEqual(handoverFor(motor, 'sid-1'), { to: 'upcycle', session_id: 'sid-1', fault_id: 'motor_coil_burnt', tier: 'not_worth_fixing', ratio_pct: motor.ratio_pct, reason: motor.headline });
  assert.equal(handoverFor(repairWorth(m, fault(m, 'capacitor_failed')), 'sid-1'), null);
  // Shop part + labour over the line.
  const sw = repairWorth(withLabour(50), fault(m, 'switch_faulty'));
  assert.equal(sw.tier, 'not_worth_fixing');
  assert.equal(sw.ratio_pct, 58.1); // (25 + 50) / 129
  // DIY part over the line on a cheaper unit.
  const cheap = { ...m, new_price_rm: 40, new_price_source: 'Test figure' };
  assert.equal(repairWorth(cheap, fault(m, 'blade_damaged')).tier, 'not_worth_fixing'); // 25 / 40

  const out = checked(m, 'motor_coil_burnt');
  assert.equal(out.decision, 'deny');
  assert.equal(out.suggestion.steps.length, 0);
  assert.equal(out.suggestion.next_aspect, 'upcycle');
});

test('worth: a missing price returns cannot_decide, names the figure, and does not guess', () => {
  const m = { ...fan(), new_price_rm: null };
  const w = repairWorth(m, fault(m, 'capacitor_failed'));
  assert.equal(w.tier, 'cannot_decide');
  assert.deepEqual(w.missing, ['new_price_rm']);
  assert.equal(w.ratio, null);
  assert.equal(w.repair_cost_rm, null);

  // The real fan file has no sourced labour figure yet, so the shop case cannot be decided.
  const f = fan();
  const sw = repairWorth(f, fault(f, 'switch_faulty'));
  assert.equal(sw.tier, 'cannot_decide');
  assert.deepEqual(sw.missing, ['labour_rm']);
  assert.equal(sw.headline, 'Cannot say yet whether fixing is worth it: a shop labour cost is missing.');
  const out = checked(f, 'switch_faulty');
  assert.match(worthLog(out).reason, /missing labour_rm/);
  assert.equal(out.suggestion.steps.length, 0, 'not DIY-safe: no teardown even when the tier is unknown');

  const noPart = repairWorth(f, { ...fault(f, 'capacitor_failed'), part_cost_rm: null });
  assert.deepEqual(noPart.missing, ['part_cost_rm']);
  assert.equal(repairWorth(f, null).tier, 'cannot_decide');
});

test('worth: every fault says whether it is DIY-safe; verdict is gone', () => {
  for (const f of fan().faults) {
    assert.equal(typeof f.diy_ok, 'boolean', f.id);
    assert.equal(f.verdict, undefined, f.id);
  }
});

test('data: every price in the data files carries a source', () => {
  const files = [];
  const scan = dir => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) scan(path.join(dir, e.name));
      else if (e.name.endsWith('.json')) files.push(path.join(dir, e.name));
    }
  };
  scan(DATA_DIR);
  let prices = 0;
  const check = (o, where) => {
    if (Array.isArray(o)) return o.forEach((x, i) => check(x, `${where}[${i}]`));
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (k.endsWith('_rm') && v != null) {
        prices++;
        const srcKey = k === 'part_cost_rm' ? 'cost_source' : k.replace(/_rm$/, '_source');
        assert.ok(typeof o[srcKey] === 'string' && o[srcKey].trim(), `${where}.${k} has no ${srcKey}`);
      }
      check(v, `${where}.${k}`);
    }
  };
  for (const f of files) check(JSON.parse(readFileSync(f, 'utf8')), path.basename(f));
  assert.ok(prices >= 7, `expected the fan prices to be found, saw ${prices}`);
});

test('what-if: typed prices run the same rule, are marked as typed, and leave the real verdict alone', () => {
  const m = getModel('standing-fan');
  const f = m.faults.find(x => x.id === 'motor_coil_burnt');
  const before = JSON.stringify(m);
  // A cheaper part and a typed labour cost bring the shop repair under the line.
  const flips = whatIf(m, f, { part_cost_rm: 30, labour_rm: 20 });
  assert.equal(flips.base.tier, 'not_worth_fixing');
  assert.equal(flips.changed.tier, 'shop_repair');
  assert.equal(flips.verdict_changes, true);
  assert.equal(flips.changed.inputs.part_cost_rm.source, TYPED_SOURCE);
  assert.equal(flips.changed.ratio_pct, Math.round((50 / m.new_price_rm) * 1000) / 10);
  assert.deepEqual(flips.base, repairWorth(m, f));
  assert.equal(JSON.stringify(m), before);
  // Doubling the new price is not enough: the part alone is still over half.
  const holds = whatIf(m, f, { new_price_rm: m.new_price_rm * 2 });
  assert.equal(holds.changed.tier, 'not_worth_fixing');
  assert.equal(holds.verdict_changes, false);
  // Nothing typed, a negative price, and a zero new price are all refused.
  assert.match(whatIf(m, f, {}).errors[0], /at least one/);
  assert.match(whatIf(m, f, { part_cost_rm: -1 }).errors[0], /part_cost_rm/);
  assert.match(whatIf(m, f, { new_price_rm: 0 }).errors[0], /more than 0/);
  assert.match(whatIf(m, f, { labour_rm: '20' }).errors[0], /labour_rm/);
});
