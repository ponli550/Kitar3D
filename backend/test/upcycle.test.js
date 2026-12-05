// Upcycle agent with the offline designer (no ILMU key). node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ILMU_API_KEY;

const { startUpcycle, replyUpcycle, reviseUpcycle, getUpcycle, inventoryDefaults } = await import('../src/upcycle.js');
const { validateDesign, splitParts, designContext, designBody, DESIGN_SCHEMA } = await import('../src/design.js');
const { getModel } = await import('../src/library.js');
const { analyze, runAspect } = await import('../src/pipeline.js');

const fan = getModel('standing-fan');
const fanSplit = splitParts(fan);
const fanCtx = { ...designContext(fan, fanSplit), inventory: (({ materials, tools }) => ({ materials, tools }))(inventoryDefaults()) };
const inv = () => { const d = inventoryDefaults(); return { materials: d.materials, tools: d.tools }; };

// The full run the issue asks for: preferences, inventory, a valid design, a valid revision.
async function fanRun() {
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv() });
  assert.equal(a.status, 'waiting_user');
  assert.ok(a.questions.length >= 1 && a.questions.length <= 2, 'asks 1-2 questions');
  const b = await replyUpcycle({ upcycle_id: a.upcycle_id, answers: ['Gantung di balkoni', 'pokok kecil'] });
  assert.equal(b.status, 'design', b.message);
  const c = await reviseUpcycle({ upcycle_id: a.upcycle_id, request: 'Make it bigger, with longer strings' });
  return { a, b, c };
}

test('fan parts split: electrical parts go to recovery, never to the agent', () => {
  const electrical = fanSplit.electrical.map(p => p.part).sort();
  assert.deepEqual(electrical, ['capacitor', 'motor', 'power_cord', 'switch_panel', 'thermal_fuse']);
  assert.ok(fanSplit.safe.some(p => p.part === 'front_guard') && fanSplit.safe.some(p => p.part === 'base'));
  assert.equal(fanSplit.electrical.find(p => p.part === 'motor').route, 'metal', 'household: copper motor to a scrap buyer');
  assert.equal(fanSplit.electrical.find(p => p.part === 'capacitor').route, 'licensed_recovery');
  const gov = splitParts(fan, 'government');
  assert.ok(gov.electrical.every(p => p.route === 'licensed_recovery'), 'government: licensed recovery only');
  for (const p of fanSplit.electrical) assert.ok(p.link.from_template && p.link.url.startsWith('https://www.google.com/maps/'));
});

test('issue #5 done-when: a fan run returns a valid design and a valid revised one', async () => {
  const { b, c } = await fanRun();
  const d0 = b.design, d1 = c.design;
  for (const d of [d0, d1]) {
    assert.equal(d.schema, DESIGN_SCHEMA);
    assert.deepEqual(validateDesign(designBody(d), fanCtx), [], 'stored design passes the validator');
    assert.ok(!d.pieces.some(p => p.source === 'device_part' && fanCtx.electrical.includes(p.ref)), 'no electrical part in the design');
    assert.deepEqual(d.recovery.map(r => r.part).sort(), ['capacitor', 'motor', 'power_cord', 'switch_panel', 'thermal_fuse']);
    const used = new Set(d.pieces.filter(p => p.source === 'device_part').map(p => p.ref));
    assert.ok(d.leftover.every(l => !used.has(l.part)), 'leftover holds only unused safe parts');
    for (const p of d.pieces.filter(p => p.source === 'material')) assert.ok(inv().materials.includes(p.ref), `owned material ${p.ref}`);
    for (const t of d.tools) assert.ok(inv().tools.includes(t), `owned tool ${t}`);
  }
  assert.equal(d0.revision, 0);
  assert.equal(c.changed, true);
  assert.equal(d1.revision, 1);
  assert.equal(d1.based_on, d0.id);
  assert.ok(d1.changes.length > 0);
  assert.notDeepEqual(d1.pieces, d0.pieces, 'the revision changed the design');
  assert.equal(getUpcycle(c.upcycle_id).history.length, 2);
  const tools = c.trace.map(t => t.tool);
  assert.deepEqual(tools.slice(0, 3), ['split_parts', 'list_inventory', 'ask_user']);
  assert.ok(tools.includes('propose_design') && tools.includes('revise_design'));
});

test('validator rejects electrical parts, unknown parts, unlisted tools, wiring and loose pieces', async () => {
  const { b } = await fanRun();
  const good = designBody(b.design);
  const bad = (fn) => { const d = structuredClone(good); fn(d); return validateDesign(d, fanCtx).join(' | '); };
  assert.match(bad(d => d.pieces.push({ id: 'spin', source: 'device_part', ref: 'motor', role: 'spinner', qty: 1 })), /"motor" \(piece spin\) is an electrical part/);
  assert.match(bad(d => { d.pieces[0].ref = 'flux_capacitor'; }), /"flux_capacitor" \(piece \w+\) is not a part of this standing fan/);
  assert.match(bad(d => { d.steps[1].tool = 'angle grinder'; }), /not in the design's tools/);
  assert.match(bad(d => { d.tools.push('angle grinder'); }), /tool "angle grinder" \(design\) is not in the user's inventory/);
  assert.match(bad(d => { d.pieces[1].ref = 'plywood'; }), /material "plywood" \(piece \w+\) is not in the user's inventory/);
  assert.match(bad(d => { d.title = 'Fan blade lamp'; }), /wiring or mains power/);
  assert.match(bad(d => { d.pieces.push({ id: 'extra', source: 'material', ref: 'cardboard', role: 'spare', qty: 1 }); }), /never used in a step: extra/);
  assert.match(bad(d => { d.steps[0].n = 7; }), /steps\[0\]\.n must be 1/);
  assert.match(bad(d => { d.use.place = 'moon'; }), /use.place/);
  assert.match(bad(d => { d.joints[0].b = 'nowhere'; }), /must join two piece ids/);
  assert.match(bad(d => { d.pieces = d.pieces.filter(p => p.source !== 'device_part'); }), /at least one part of the device/);
  assert.deepEqual(validateDesign(good, fanCtx), []);
});

test('preferences given up front: no questions, design straight away', async () => {
  const r = await startUpcycle({ model_id: 'standing-fan', inventory: inv(), preferences: { place: 'wall', holds: 'notes and photos' } });
  assert.equal(r.status, 'design');
  assert.equal(r.design.use.place, 'wall');
  assert.ok(!r.trace.some(t => t.tool === 'ask_user'));
});

test('revision that cannot be understood keeps the current design', async () => {
  const { c } = await fanRun();
  const r = await reviseUpcycle({ upcycle_id: c.upcycle_id, request: 'paint it blue' });
  assert.equal(r.changed, false);
  assert.equal(r.design.revision, 1);
  assert.ok(r.message);
});

test('nothing usable owned: no design, and the message says what to add', async () => {
  const r = await startUpcycle({ model_id: 'standing-fan', inventory: { materials: [], tools: [] }, preferences: { place: 'desk' } });
  assert.equal(r.status, 'no_design');
  assert.match(r.message, /string|container|glue/);
  assert.equal(r.design, null);
});

test('bad input is refused', async () => {
  await assert.rejects(startUpcycle({ model_id: 'standing-fan' }), e => e.status === 400 && /inventory/.test(e.message));
  await assert.rejects(startUpcycle({ model_id: 'standing-fan', inventory: { materials: 'string', tools: [] } }), e => e.status === 400);
  await assert.rejects(startUpcycle({ model_id: 'standing-fan', inventory: inv(), preferences: { place: 'moon' } }), e => e.status === 400);
  await assert.rejects(startUpcycle({ model_id: 'time-machine', inventory: inv() }), e => e.status === 404);
  await assert.rejects(startUpcycle({ inventory: inv() }), e => e.status === 400);
  await assert.rejects(replyUpcycle({ upcycle_id: 'nope', answers: ['x'] }), e => e.status === 404);
  const r = await startUpcycle({ model_id: 'standing-fan', inventory: inv(), preferences: { place: 'wall' } });
  await assert.rejects(replyUpcycle({ upcycle_id: r.upcycle_id, answers: ['x'] }), e => e.status === 409);
  await assert.rejects(reviseUpcycle({ upcycle_id: r.upcycle_id, request: '' }), e => e.status === 400);
});

test('high-voltage device: nothing is opened or upcycled', async () => {
  const r = await startUpcycle({ model_id: 'microwave-oven', inventory: inv() });
  assert.equal(r.status, 'not_offered');
  assert.equal(r.safe_parts.length, 0);
  assert.ok(r.recovery.length > 0 && r.recovery.every(p => p.route === 'licensed_recovery'));
});

test('starts from an analyze session; the household upcycle path points to the agent', async () => {
  const a = await analyze({ text: 'kipas berdiri rosak, motor terbakar' });
  const s = await runAspect('upcycle', { session_id: a.session_id });
  assert.ok(!s.suggestion.not_built);
  assert.ok(s.suggestion.safe_parts.includes('front_guard') && !s.suggestion.safe_parts.includes('motor'));
  assert.equal(s.suggestion.agent.start, '/api/upcycle/start');
  const r = await startUpcycle({ session_id: a.session_id, inventory: inv(), preferences: { holds: 'pens' } });
  assert.equal(r.status, 'design');
  assert.equal(r.design.title, 'Desk organiser');
});
