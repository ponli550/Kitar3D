// check_design (issue #6): a clean design passes; each of the three failures is rejected with its reason.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';

delete process.env.ILMU_API_KEY;
process.env.FEEDBACK_FILE = path.join(os.tmpdir(), `kitar3d-feedback-${process.pid}.jsonl`);

const { checkDesign, assertDesignOk, isElectrical } = await import('../src/design-check.js');
const { runHooks } = await import('../src/hooks.js');
const { getModel } = await import('../src/library.js');
const { emptySuggestion } = await import('../src/contracts.js');
const { analyze, designCheck } = await import('../src/pipeline.js');

const fan = () => getModel('standing-fan');
const inventory = { materials: ['Plastic jar', 'string', 'old cloth'], tools: ['scissors', 'Hot glue gun', 'screwdriver'] };

// Fan guard and a plastic jar as a hanging planter: only owned items, no electrical part, nothing sealed opened.
const planter = () => ({
  title: 'Hanging planter',
  parts: ['front_guard', { part: 'rear_guard', opens: false }],
  materials: ['plastic jar', 'string'],
  tools: ['scissors', 'hot glue gun'],
  opens: [],
  steps: [
    { n: 1, text: 'Cut the top off the jar.', materials: ['plastic jar'], tools: ['scissors'] },
    { n: 2, text: 'Set the jar inside the rear guard and close the front guard over it.', parts: ['front_guard', 'rear_guard'], tools: ['hands'] },
    { n: 3, text: 'Tie string to the guard rim to hang it.', materials: ['string'] },
  ],
});
const rules = r => r.reasons.map(x => x.rule);

test('design check: a clean design passes every rule', () => {
  const r = checkDesign(planter(), { model: fan(), inventory });
  assert.equal(r.ok, true, JSON.stringify(r.reasons));
  assert.deepEqual(r.reasons, []);
  assert.deepEqual(r.log.map(l => l.decision), ['approve', 'approve', 'approve', 'approve']);
  assert.doesNotThrow(() => assertDesignOk(planter(), { model: fan(), inventory }));
});

test('design check: an item the user did not list is rejected and named', () => {
  const d = planter();
  d.materials.push('tin can');                                           // not owned
  d.steps.push({ n: 4, text: 'Sand the edges.', tools: ['sandpaper'] }); // tool slipped into a step
  const r = checkDesign(d, { model: fan(), inventory });
  assert.equal(r.ok, false);
  assert.deepEqual([...new Set(rules(r))], ['owned_items_only']);
  const tin = r.reasons.find(x => x.item === 'tin can');
  const sand = r.reasons.find(x => x.item === 'sandpaper');
  assert.match(tin.reason, /material "tin can" .* not in the user's inventory/);
  assert.match(sand.reason, /tool "sandpaper" \(step 4\) is not in the user's inventory/);
  assert.equal(r.log.find(l => l.rule === 'owned_items_only').decision, 'reject');
});

test('design check: a part the device does not have is rejected as not owned', () => {
  const d = planter(); d.parts.push('lamp_shade');
  const r = checkDesign(d, { model: fan(), inventory });
  assert.equal(r.ok, false);
  assert.match(r.reasons.find(x => x.item === 'lamp_shade').reason, /not a part of this standing fan/);
});

test('design check: an electrical part is rejected with its reason', () => {
  for (const part of ['motor', 'capacitor', 'power_cord', 'switch_panel', 'thermal_fuse']) {
    const d = planter(); d.steps[1].parts.push(part);
    const r = checkDesign(d, { model: fan(), inventory });
    assert.equal(r.ok, false, part);
    assert.deepEqual(rules(r), ['no_electrical_parts'], part);
    assert.match(r.reasons[0].reason, new RegExp(`"${part}" \\(step 2\\) is an electrical part`));
  }
});

test('design check: opening a do-not-open part is rejected with its reason', () => {
  // A fan has no sealed part, so mark a non-electrical one to test the rule on its own.
  const m = fan(); m.links.find(l => l.name === 'motor_housing').do_not_open = true;
  const d = planter(); d.steps.push({ n: 4, text: 'Split the housing.', parts: ['motor_housing'], opens: 'motor_housing', tools: ['screwdriver'] });
  const r = checkDesign(d, { model: m, inventory });
  assert.equal(r.ok, false);
  assert.deepEqual(rules(r), ['no_opening_sealed_parts']);
  assert.match(r.reasons[0].reason, /"motor_housing" \(step 4\) is marked do-not-open/);
  // Using the same part whole is fine.
  const whole = planter(); whole.parts.push('motor_housing');
  assert.equal(checkDesign(whole, { model: m, inventory }).ok, true);
  // Real device file: a laptop battery is sealed (and electrical); both reasons are given.
  const laptop = getModel('laptop');
  const cells = { parts: ['casing'], materials: [], tools: [], opens: ['battery'], steps: [] };
  const lr = checkDesign(cells, { model: laptop, inventory });
  assert.ok(rules(lr).includes('no_opening_sealed_parts'));
  assert.throws(() => assertDesignOk(cells, { model: laptop, inventory }), e => e.status === 422 && e.reasons.length >= 1);
});

test('design check: every failure is reported at once, and a malformed design is refused', () => {
  const d = planter(); d.tools.push('soldering iron'); d.parts.push('capacitor');
  assert.deepEqual(rules(checkDesign(d, { model: fan(), inventory })).sort(), ['no_electrical_parts', 'owned_items_only']);
  for (const bad of [null, [], { parts: [], materials: [], tools: [], steps: [] }, { parts: ['blade'] }]) {
    const r = checkDesign(bad, { model: fan(), inventory });
    assert.equal(r.ok, false); assert.equal(r.reasons[0].rule, 'valid_design');
  }
});

test('design check: parts without an electrical flag are judged from their route and name', () => {
  const laptop = getModel('laptop');
  const by = n => laptop.links.find(l => l.name === n);
  assert.equal(isElectrical(by('casing')), false);
  assert.equal(isElectrical(by('mainboard')), true);
  assert.equal(isElectrical(by('storage_drive')), true);
});

test('hooks: a suggestion carrying a rejected design is denied and the design removed', () => {
  const s = { ...emptySuggestion('upcycle'), design: { ...planter(), parts: ['motor'] } };
  const out = runHooks({ suggestion: s, item: { category: 'standing fan', confidence: 0.9 }, model: fan(), inventory });
  assert.equal(out.decision, 'deny');
  assert.equal(out.suggestion.design, null);
  assert.equal(out.suggestion.design_check.ok, false);
  assert.match(out.log.find(l => l.rule === 'checkedDesignOnly').reason, /electrical part/);

  const ok = runHooks({ suggestion: { ...emptySuggestion('upcycle'), design: planter() }, item: { category: 'standing fan', confidence: 0.9 }, model: fan(), inventory });
  assert.equal(ok.log.find(l => l.rule === 'checkedDesignOnly').decision, 'approve');
  assert.equal(ok.suggestion.design_check.ok, true);
  assert.ok(ok.suggestion.design);
});

test('api: /api/design/check uses the session model and saved inventory', async () => {
  const a = await analyze({ text: 'kipas berdiri tak berpusing' });
  const pass = designCheck({ session_id: a.session_id, design: planter(), inventory });
  assert.equal(pass.ok, true);
  const fail = designCheck({ session_id: a.session_id, design: { ...planter(), materials: ['glass jar'] } });
  assert.equal(fail.ok, false); // the inventory saved on the session is used
  assert.throws(() => designCheck({ model_id: 'no-such-thing', design: planter() }), e => e.status === 404);
});
