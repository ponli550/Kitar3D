// Runs the upcycle agent's real ILMU client against a local stand-in server.
// The stand-in first writes designs the checker must reject (an electrical part,
// a lamp, a tool the user does not own; sent without the {design} wrapper, as
// models sometimes do), then a good one. This proves the
// reject-and-retry loop on the live code path, not that the real model designs well.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const GOOD = {
  title: 'Gantungan pokok',
  what_it_is: 'Pasu gantung: jaring kipas memegang balang plastik sebagai pasu.',
  use: { place: 'hanging', holds: 'pokok kecil' },
  size_cm: { w: 42, h: 70, d: 42 },
  pieces: [
    { id: 'guard', source: 'device_part', ref: 'front_guard', role: 'buaian dawai', qty: 1 },
    { id: 'pot', source: 'material', ref: 'plastic jar', role: 'pasu', qty: 1 },
    { id: 'cord', source: 'material', ref: 'string', role: 'tali gantung', qty: 3 },
  ],
  joints: [{ id: 'pot_guard', a: 'pot', b: 'guard', fastener: 'diikat dengan tali', tool: 'hands' }],
  tools: ['scissors'],
  steps: [
    { n: 1, text: 'Tebuk 3 lubang kecil di bawah balang dengan hujung gunting.', pieces: ['pot'], tool: 'scissors', warning: 'Jauhkan tangan dari hujung gunting.' },
    { n: 2, text: 'Ikat balang pada jaring, kemudian ikat 3 tali pada bibir jaring.', pieces: ['pot', 'guard', 'cord'], tool: 'hands', warning: null },
  ],
};
const HOSTILE = {
  ...GOOD,
  title: 'Fan blade lamp',
  pieces: [...GOOD.pieces, { id: 'spin', source: 'device_part', ref: 'motor', role: 'spins the shade', qty: 1 }],
  tools: ['scissors', 'angle grinder'],
  steps: [...GOOD.steps, { n: 3, text: 'Cut the guard with the grinder and fit the motor.', pieces: ['spin', 'guard'], tool: 'angle grinder', warning: null }],
  recovery: [{ part: 'motor', route: 'energy' }],
  source: 'ilmu-trusted',
};

let script = [];
const seen = [];
// The design reviewer (src/design-review.js) also calls the AI after a design is accepted. These tests are about the designer.
const designer = () => seen.filter(j => !j.messages[0].content.startsWith('You are a strict workshop teacher'));
const stub = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => (body += c)).on('end', () => {
    const j = JSON.parse(body);
    seen.push(j);
    const next = script.length ? script.shift() : { design: GOOD };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify(next) + '\n```' } }] }));
  });
});

let startUpcycle, replyUpcycle, reviseUpcycle;
const inv = { materials: ['plastic jar', 'string', 'old cloth'], tools: ['scissors', 'marker'] };
before(async () => {
  await new Promise(r => stub.listen(0, r));
  process.env.ILMU_API_KEY = 'sk-test';
  process.env.ILMU_BASE_URL = `http://localhost:${stub.address().port}/v1`;
  ({ startUpcycle, replyUpcycle, reviseUpcycle } = await import('../src/upcycle.js'));
});
after(() => stub.close());
beforeEach(() => { script = []; seen.length = 0; });

test('live path: questions, then a hostile design is rejected and retried until valid', async () => {
  script = [{ questions: ['Di mana mahu letak?', 'Untuk apa?', 'Warna apa?'] }, HOSTILE, { design: GOOD }];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv });
  assert.equal(a.status, 'waiting_user');
  assert.equal(a.questions.length, 2, 'capped at 2 questions');

  const sys = seen[0].messages[0].content;
  assert.ok(sys.includes('"front_guard"') && sys.includes('"plastic jar"'), 'safe parts and inventory are in the prompt');
  assert.match(sys, /never use[^\n]*"motor"/);
  assert.equal(seen[0].model, 'ilmu-v3.1');

  const b = await replyUpcycle({ upcycle_id: a.upcycle_id, answers: ['balkoni', 'pokok'] });
  assert.equal(b.status, 'design');
  assert.equal(b.design.source, 'ilmu');
  assert.equal(b.design.title, 'Gantungan pokok');
  assert.equal(b.design.review, null, 'the stub answered the reviewer with a design, which is not a review: the design stands unreviewed');
  assert.equal(b.trace.filter(t => t.tool === 'review_design' && !t.ok).length, 1);
  assert.ok(!b.design.pieces.some(p => p.ref === 'motor'));
  assert.equal(b.design.recovery.find(r => r.part === 'motor').route, 'metal', 'recovery comes from code, not from the AI');
  const tries = b.trace.filter(t => t.tool === 'propose_design');
  assert.equal(tries.length, 2);
  assert.equal(tries[0].ok, false);
  assert.ok(tries[0].errors.some(e => /"motor" .* is an electrical part/.test(e)) && tries[0].errors.some(e => /wiring/.test(e)) && tries[0].errors.some(e => /angle grinder/.test(e)));
  const retry = designer().at(-1).messages.at(-1).content;
  assert.match(retry, /checker rejected it/);
  assert.match(designer().at(-1).messages.at(-3).content, /Q: Di mana mahu letak\?\nA: balkoni/);
});

test('live path: revision is validated, and three bad writes fall back to the offline design', async () => {
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: { place: 'hanging', holds: 'plants' } });
  assert.equal(a.design.revision, 0);

  script = [{ design: { ...GOOD, title: 'Gantungan pokok berganda', pieces: GOOD.pieces.map(p => p.id === 'pot' ? { ...p, qty: 2 } : p) }, changes: ['Tambah satu pasu.'] }];
  const b = await reviseUpcycle({ upcycle_id: a.upcycle_id, request: 'Tambah satu pasu lagi' });
  assert.equal(b.changed, true);
  assert.equal(b.design.revision, 1);
  assert.equal(b.design.source, 'ilmu');
  assert.deepEqual(b.design.changes, ['Tambah satu pasu.']);
  assert.match(designer().at(-1).messages[1].content, /Current design: .*Gantungan pokok.*\nThe user wants: Tambah satu pasu lagi/s);

  script = [{ unchanged: 'A lamp needs wiring, which Kitar3D never designs.' }];
  const c = await reviseUpcycle({ upcycle_id: a.upcycle_id, request: 'make it a lamp' });
  assert.equal(c.changed, false);
  assert.match(c.message, /wiring/);

  script = [HOSTILE, HOSTILE, HOSTILE];
  const d = await reviseUpcycle({ upcycle_id: a.upcycle_id, request: 'longer strings' });
  assert.equal(d.design.source, 'template_fallback');
  assert.equal(d.design.revision, 2);
  assert.match(d.message, /offline design/);
  assert.equal(d.trace.filter(t => t.tool === 'revise_design' && t.by === 'ilmu' && !t.ok).length, 3);
});
