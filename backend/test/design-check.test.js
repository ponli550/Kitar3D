// check_design (issue #6): a clean design passes; each failure is rejected with its reason; hot tools get a warning.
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

// Fan guard and a plastic jar as a hanging planter, in the design JSON the upcycle agent writes (#5):
// only owned items, no electrical part, nothing sealed opened.
const planter = () => ({
  title: 'Hanging planter',
  what_it_is: 'A planter made from the two fan guards and a plastic jar, hung on string.',
  use: { place: 'hanging', holds: 'a small plant' },
  size_cm: { w: 42, h: 20, d: 42 },
  pieces: [
    { id: 'basket', source: 'device_part', ref: 'front_guard', role: 'basket', qty: 1 },
    { id: 'back', source: 'device_part', ref: 'rear_guard', role: 'base', qty: 1 },
    { id: 'pot', source: 'material', ref: 'plastic jar', role: 'pot', qty: 1 },
    { id: 'hanger', source: 'material', ref: 'string', role: 'hanger', qty: 1 },
  ],
  joints: [
    { id: 'j1', a: 'pot', b: 'back', fastener: 'hot glue', tool: 'hot glue gun' },
    { id: 'j2', a: 'hanger', b: 'basket', fastener: 'knot', tool: 'hands' },
  ],
  tools: ['scissors', 'hot glue gun'],
  steps: [
    { n: 1, text: 'Cut the top off the jar.', pieces: ['pot'], tool: 'scissors', warning: null },
    { n: 2, text: 'Glue the jar inside the rear guard and close the front guard over it.', pieces: ['pot', 'back', 'basket'], tool: 'hot glue gun', warning: null },
    { n: 3, text: 'Tie string to the guard rim to hang it.', pieces: ['hanger', 'basket'], tool: 'hands', warning: null },
  ],
});
const rules = r => r.reasons.map(x => x.rule);
const piece = (id, ref, source = 'device_part') => ({ id, source, ref, role: 'extra', qty: 1 });

test('design check: a clean design passes every rule, with a safety note for the glue gun', () => {
  const r = checkDesign(planter(), { model: fan(), inventory });
  assert.equal(r.ok, true, JSON.stringify(r.reasons));
  assert.deepEqual(r.reasons, []);
  assert.deepEqual(r.log.map(l => l.decision), ['approve', 'approve', 'approve', 'approve']);
  assert.equal(r.warnings.length, 1);
  assert.deepEqual(r.warnings[0].steps, [2]);
  assert.match(r.warnings[0].text, /glue gun/i);
  assert.doesNotThrow(() => assertDesignOk(planter(), { model: fan(), inventory }));
});

test('design check: an item the user did not list is rejected and named', () => {
  const d = planter();
  d.pieces.push(piece('tin', 'tin can', 'material'));                                                     // not owned
  d.steps.push({ n: 4, text: 'Sand the edges.', pieces: ['tin'], tool: 'sandpaper', warning: null }); // tool slipped into a step
  const r = checkDesign(d, { model: fan(), inventory });
  assert.equal(r.ok, false);
  assert.deepEqual([...new Set(rules(r))], ['owned_items_only']);
  assert.match(r.reasons.find(x => x.item === 'tin can').reason, /material "tin can" \(piece tin\) is not in the user's inventory/);
  assert.match(r.reasons.find(x => x.item === 'sandpaper').reason, /tool "sandpaper" \(step 4\) is not in the user's inventory/);
  assert.equal(r.log.find(l => l.rule === 'owned_items_only').decision, 'reject');
});

test('design check: a part the device does not have is rejected as not owned', () => {
  const d = planter(); d.pieces.push(piece('shade', 'lamp_shade'));
  const r = checkDesign(d, { model: fan(), inventory });
  assert.equal(r.ok, false);
  assert.match(r.reasons.find(x => x.item === 'lamp_shade').reason, /not a part of this standing fan/);
});

test('design check: an electrical part is rejected with its reason', () => {
  for (const part of ['motor', 'capacitor', 'power_cord', 'switch_panel', 'thermal_fuse']) {
    const d = planter(); d.pieces.push(piece('x', part)); d.steps[1].pieces.push('x');
    const r = checkDesign(d, { model: fan(), inventory });
    assert.equal(r.ok, false, part);
    assert.deepEqual(rules(r), ['no_electrical_parts'], part);
    assert.match(r.reasons[0].reason, new RegExp(`"${part}" \\(piece x\\) is an electrical part`));
  }
});

test('design check: a design that needs wiring is rejected', () => {
  const d = planter(); d.title = 'Fan guard lamp';
  const r = checkDesign(d, { model: fan(), inventory });
  assert.deepEqual(rules(r), ['no_electrical_parts']);
  assert.match(r.reasons[0].reason, /wiring or mains power \("lamp"\)/);
  assert.deepEqual(r.warnings, []);
});

test('design check: opening a do-not-open part is rejected with its reason', () => {
  // A fan has no sealed part, so mark a non-electrical one to test the rule on its own.
  const m = fan(); m.links.find(l => l.name === 'motor_housing').do_not_open = true;
  const d = planter(); d.pieces.push(piece('housing', 'motor_housing'));
  d.steps.push({ n: 4, text: 'Split the housing.', pieces: ['housing'], opens: 'motor_housing', tool: 'screwdriver', warning: null });
  const r = checkDesign(d, { model: m, inventory });
  assert.equal(r.ok, false);
  assert.deepEqual(rules(r), ['no_opening_sealed_parts']);
  assert.match(r.reasons[0].reason, /"motor_housing" \(step 4\) is marked do-not-open/);
  // Using the same part whole is fine.
  const whole = planter(); whole.pieces.push(piece('housing', 'motor_housing'));
  assert.equal(checkDesign(whole, { model: m, inventory }).ok, true);
  // Real device file: a laptop battery is sealed (and electrical).
  const laptop = getModel('laptop');
  const cells = { pieces: [piece('c', 'casing')], tools: [], steps: [], opens: ['battery'] };
  const lr = checkDesign(cells, { model: laptop, inventory });
  assert.ok(rules(lr).includes('no_opening_sealed_parts'));
  assert.throws(() => assertDesignOk(cells, { model: laptop, inventory }), e => e.status === 422 && e.reasons.length >= 1);
});

test('design check: every failure is reported at once, and a malformed design is refused', () => {
  const d = planter(); d.tools.push('soldering iron'); d.pieces.push(piece('cap', 'capacitor'));
  assert.deepEqual(rules(checkDesign(d, { model: fan(), inventory })).sort(), ['no_electrical_parts', 'owned_items_only']);
  for (const bad of [null, [], { pieces: [], tools: [], steps: [] }, { pieces: [piece('b', 'blade')] }]) {
    const r = checkDesign(bad, { model: fan(), inventory });
    assert.equal(r.ok, false); assert.equal(r.reasons[0].rule, 'valid_design');
  }
});

test('design check: a soldering iron the user owns gets a fumes warning, not a rejection', () => {
  const d = planter(); d.tools.push('soldering iron');
  d.steps.push({ n: 4, text: 'Melt two drain holes in the jar bottom.', pieces: ['pot'], tool: 'soldering iron', warning: null });
  const r = checkDesign(d, { model: fan(), inventory: { ...inventory, tools: [...inventory.tools, 'soldering iron'] } });
  assert.equal(r.ok, true, JSON.stringify(r.reasons));
  const solder = r.warnings.find(w => w.tools.includes('soldering iron'));
  assert.deepEqual(solder.steps, [4]);
  assert.match(solder.text, /fumes/);
});

test('design check: parts without an electrical flag are judged from their route and name', () => {
  const laptop = getModel('laptop');
  const by = n => laptop.links.find(l => l.name === n);
  assert.equal(isElectrical(by('casing')), false);
  assert.equal(isElectrical(by('mainboard')), true);
  assert.equal(isElectrical(by('storage_drive')), true);
});

test('hooks: a suggestion carrying a rejected design is denied and the design removed', () => {
  const bad = planter(); bad.pieces.push(piece('m', 'motor'));
  const s = { ...emptySuggestion('upcycle'), design: bad };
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
  const other = planter(); other.pieces[2].ref = 'glass jar';
  const fail = designCheck({ session_id: a.session_id, design: other });
  assert.equal(fail.ok, false); // the inventory saved on the session is used
  assert.throws(() => designCheck({ model_id: 'no-such-thing', design: planter() }), e => e.status === 404);
});
