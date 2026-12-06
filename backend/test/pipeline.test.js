// Runs the pipeline with the mock AI (no ILMU key). node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';

delete process.env.ILMU_API_KEY;
process.env.FEEDBACK_FILE = path.join(os.tmpdir(), `kitar3d-feedback-${process.pid}.jsonl`);

const { analyze, runAspect, feedback } = await import('../src/pipeline.js');
const { runHooks, applyPatch } = await import('../src/hooks.js');
const { getModel } = await import('../src/library.js');
const { emptySuggestion, validateSuggestion } = await import('../src/contracts.js');
const { burnVsFix } = await import('../src/numbers.js');
const { isAllowedUrl } = await import('../src/links.js');

const item = { category: 'standing fan', brand: null, model: null, confidence: 0.9, visible_damage: [] };
const base = () => ({ ...emptySuggestion('repair'), suspects: [{ fault_id: 'capacitor_failed', confidence: 0.8 }], summary: 'Capacitor.' });
const rule = (out, name) => out.log.find(l => l.rule === name);

test('model file is consistent: joints and access point at real parts', () => {
  const m = getModel('standing-fan');
  const links = new Set(m.links.map(l => l.name));
  const joints = new Set(m.joints.map(j => j.name));
  for (const j of m.joints) assert.ok(links.has(j.parent) && links.has(j.child), j.name);
  for (const [part, path] of Object.entries(m.access)) {
    assert.ok(links.has(part), part);
    for (const j of path) assert.ok(joints.has(j), `${part} -> ${j}`);
  }
  for (const f of m.faults) assert.ok(links.has(f.part) && m.access[f.part], f.id);
});

test('repair: steps are withheld until the user confirms it is unplugged', async () => {
  const a = await analyze({ text: 'kipas berdiri, motor dengung tapi tak berpusing' });
  assert.equal(a.model_id, 'standing-fan');
  const r1 = await runAspect('repair', { session_id: a.session_id });
  assert.equal(r1.decision, 'ask');
  assert.equal(r1.suggestion.steps.length, 0);
  assert.deepEqual(r1.suggestion.needs_confirm, ['unplugged']);
  assert.ok(r1.model.joints.every(j => j.value === 0), 'no joint moves before confirmation');
  assert.equal(r1.model.links.find(l => l.name === 'capacitor').highlight, true);

  const r2 = await runAspect('repair', { session_id: a.session_id, confirm: { unplugged: true } });
  assert.equal(r2.decision, 'approve');
  assert.equal(r2.suggestion.suspects[0].fault_id, 'capacitor_failed');
  assert.deepEqual(r2.suggestion.steps.map(s => s.joint), ['housing_screws', 'capacitor_mount', null]);
  assert.equal(r2.model.joints.find(j => j.name === 'housing_screws').value, 0.12);
  assert.ok(r2.suggestion.links.length > 0 && r2.suggestion.links.every(l => isAllowedUrl(l.url)));
  assert.deepEqual(validateSuggestion(r2.suggestion), []);
  assert.equal(r2.suggestion.worth.tier, 'diy_repair');
  assert.equal(r2.worth.headline, 'Fixing it yourself costs 12% of a new standing fan.');
  assert.equal(r2.handover, null);
  assert.equal(r2.suggestion.numbers.find(n => n.id === 'repair_ratio_pct').value, 11.6);
});

test('repair: a burnt motor is not worth fixing and is handed over to upcycle (Agent 2)', async () => {
  const a = await analyze({ text: 'fan has a burning smell and smoke' });
  const r = await runAspect('repair', { session_id: a.session_id, confirm: { unplugged: true } });
  assert.equal(r.decision, 'deny');
  assert.equal(r.suggestion.steps.length, 0);
  assert.equal(r.suggestion.next_aspect, 'upcycle');
  assert.equal(r.suggestion.worth.tier, 'not_worth_fixing');
  assert.equal(r.worth.tier, 'not_worth_fixing');
  assert.deepEqual([r.handover.to, r.handover.session_id, r.handover.fault_id], ['upcycle', a.session_id, 'motor_coil_burnt']);
  const up = await runAspect(r.handover.to, { session_id: r.handover.session_id });
  assert.equal(up.aspect, 'upcycle');
});

test('unknown item: no model, no aspects', async () => {
  const a = await analyze({ text: 'my thing is broken' });
  assert.equal(a.model_id, null);
  // An unknown item is not a dead end: safe steps and a collection link, and no invented parts or prices.
  assert.equal(a.unknown.steps.length, 3);
  assert.match(a.unknown.link.url, /^https:\/\/www\.google\.com\/maps\//);
  assert.ok(a.unknown.known.includes('standing fan'));
  assert.deepEqual(a.aspects, []);
  await assert.rejects(runAspect('repair', { session_id: a.session_id }), /No model matched/);
});

test('unclear symptom: the AI asks instead of guessing', async () => {
  const a = await analyze({ text: 'kipas rosak' });
  const r = await runAspect('repair', { session_id: a.session_id, confirm: { unplugged: true } });
  assert.equal(r.suggestion.suspects.length, 0);
  assert.equal(r.suggestion.steps.length, 0);
  assert.ok(r.suggestion.questions.length > 0);
});

test('hook: low item confidence asks and shows no steps', () => {
  const s = { ...base(), steps: [{ n: 1, text: 'x' }] };
  const out = runHooks({ suggestion: s, item: { ...item, confidence: 0.4 }, model: getModel('standing-fan'), confirm: { unplugged: true } });
  assert.equal(out.decision, 'ask');
  assert.equal(out.suggestion.steps.length, 0);
});

test('hook: AI-written links and URLs in text are removed', () => {
  const s = { ...base(), summary: 'Buy at https://evil.example/cap now',
    links: [{ label: 'x', url: 'https://evil.example/cap' }, { label: 'y', url: 'https://shopee.com.my/search?keyword=a' },
      { label: 'ok', url: 'https://shopee.com.my/search?keyword=a', from_template: true }, { label: 'z', url: 'https://evil.example', from_template: true }] };
  const out = runHooks({ suggestion: s, item, model: getModel('standing-fan'), confirm: { unplugged: true } });
  assert.equal(out.decision, 'rewrite');
  assert.equal(out.suggestion.links.length, 1);
  assert.ok(!out.suggestion.summary.includes('http'));
});

test('hook: numbers with no source and AI prices in the summary are removed', () => {
  const s = { ...base(), ai_summary: true, summary: 'A new capacitor costs RM 3 and saves 500 kWh.',
    numbers: [{ id: 'made_up', value: 450, unit: 'years' }, { id: 'ok', value: 1, unit: 'kg', source: 'table', from_table: true }] };
  const out = runHooks({ suggestion: s, item, model: getModel('standing-fan'), confirm: { unplugged: true } });
  assert.equal(rule(out, 'sourcedNumbersOnly').decision, 'rewrite');
  assert.deepEqual(out.suggestion.numbers.map(n => n.id), ['ok']);
  assert.ok(!/RM|kWh/.test(out.suggestion.summary));
});

test('hook: the AI can only change status, highlight and joint value inside limits', () => {
  const m = getModel('standing-fan');
  const s = { ...base(), patch: [
    { target: 'link', name: 'motor', field: 'mass_kg', value: 99 },
    { target: 'link', name: 'motor', field: 'route', value: 'energy' },
    { target: 'link', name: 'ghost', field: 'highlight', value: true },
    { target: 'joint', name: 'housing_screws', field: 'value', value: 5 },
    { target: 'joint', name: 'housing_screws', field: 'axis', value: [1, 0, 0] },
    { target: 'link', name: 'motor', field: 'status', value: 'exploded' },
    { target: 'link', name: 'motor', field: 'highlight', value: true },
    { target: 'joint', name: 'housing_screws', field: 'value', value: 0.1 },
  ] };
  const out = runHooks({ suggestion: s, item, model: m, confirm: { unplugged: true } });
  assert.equal(out.suggestion.patch.length, 2);
  const patched = applyPatch(m, out.suggestion.patch);
  assert.equal(patched.links.find(l => l.name === 'motor').mass_kg, 1.4);
  assert.equal(patched.joints.find(j => j.name === 'housing_screws').value, 0.1);
});

test('hook: unknown fault ids are removed', () => {
  const s = { ...base(), suspects: [{ fault_id: 'flux_capacitor', confidence: 0.9 }], steps: [{ n: 1, text: 'x' }] };
  const out = runHooks({ suggestion: s, item, model: getModel('standing-fan'), confirm: { unplugged: true } });
  assert.equal(out.suggestion.suspects.length, 0);
  assert.equal(out.suggestion.steps.length, 0);
});

test('hook: high-voltage appliances are never opened', () => {
  const m = { ...getModel('standing-fan'), high_voltage: true };
  const out = runHooks({ suggestion: { ...base(), steps: [{ n: 1, text: 'open it' }] }, item, model: m, confirm: { unplugged: true } });
  assert.equal(out.decision, 'deny');
  assert.equal(out.suggestion.steps.length, 0);
});

test('hook and numbers: flame-retardant plastic is never burned', () => {
  const m = getModel('standing-fan');
  m.links.find(l => l.name === 'motor_housing').marking = '>ABS-FR<';
  const s = { ...emptySuggestion('end_of_life'), routes: [{ route: 'energy', parts: ['base', 'motor_housing'] }] };
  const out = runHooks({ suggestion: s, item, model: m });
  assert.deepEqual(out.suggestion.routes[0].parts, ['base']);
  const n = Object.fromEntries(burnVsFix(m, null).map(x => [x.id, x.value]));
  assert.equal(n.flame_retardant_plastic_kg, 0.25);
  assert.equal(n.burnable_plastic_kg, 1.35);
});

test('numbers: burn figures follow the table', () => {
  const m = getModel('standing-fan');
  const n = Object.fromEntries(burnVsFix(m, m.faults[0]).map(x => [x.id, x.value]));
  // PP 1.12 kg x 46.3 + ABS 0.48 kg x 39.6 = 70.86 MJ (HHV); x 0.178 / 3.6 = 3.5 kWh; / 55 W = 64 h
  assert.equal(n.burn_energy_kwh, 3.5);
  assert.equal(n.burn_run_hours, 64);
  // PP 1.12 x 3.08 + ABS 0.48 x 3.16 = 4.97 kg CO2; grid 3.5 kWh x 0.74 = 2.6 kg CO2e
  assert.equal(n.burn_co2_kg, 5);
  assert.equal(n.burn_grid_credit_kg, 2.6);
  assert.equal(n.fix_cost_rm_max, 15);
});

test('circular path: sell, recycle and end of life run, feedback hands over', async () => {
  const a = await analyze({ text: 'kipas lama' });
  const sell = await runAspect('sell', { session_id: a.session_id });
  assert.equal(sell.decision, 'approve');
  assert.ok(sell.suggestion.links.every(l => isAllowedUrl(l.url)));

  const rec = await runAspect('recycle', { session_id: a.session_id });
  assert.equal(rec.decision, 'ask', 'teardown still needs the unplug confirmation');
  const rec2 = await runAspect('recycle', { session_id: a.session_id, confirm: { unplugged: true } });
  assert.equal(rec2.decision, 'approve');
  assert.deepEqual(rec2.suggestion.routes.find(r => r.route === 'hazardous').parts, ['capacitor', 'thermal_fuse']);

  const eol = await runAspect('end_of_life', { session_id: a.session_id });
  assert.equal(eol.decision, 'approve');
  assert.ok(eol.suggestion.numbers.every(n => n.source));

  const f = feedback({ session_id: a.session_id, aspect: 'repair', outcome: 'not_worked' });
  assert.equal(f.next_aspect, 'sell');
  assert.equal(feedback({ session_id: a.session_id, aspect: 'repair', outcome: 'worked' }).next_aspect, null);
  assert.equal(readFileSync(process.env.FEEDBACK_FILE, 'utf8').trim().split('\n').length, 2);
});

test('identify: a listed device is accepted only when the AI\'s own name for the item agrees with it', async () => {
  const { pickListed } = await import('../src/llm.js');
  const known = ['standing fan', 'microwave oven', 'laptop', 'smartphone', 'desktop pc', 'printer'];
  assert.equal(pickListed('microwave oven', 'electric kettle', known), null); // a kettle is not filed as a microwave
  assert.equal(pickListed('standing fan', 'pedestal fan', known), 'standing fan');
  assert.equal(pickListed('Smartphone', 'mobile phone', known), 'smartphone');
  assert.equal(pickListed('microwave oven', 'microwave', known), 'microwave oven');
  assert.equal(pickListed('toaster', 'toaster', known), null); // not on the list at all
  assert.equal(pickListed(null, 'television', known), null);
});
