// The design review loop: the reviewer scores a design that passed the code check, code decides from the scores whether
// to send it back, and every redraft passes the code check again. The AI is a local stub that answers the designer and
// the reviewer from two separate scripts.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const GOOD = {
  title: 'Gantungan pokok', what_it_is: 'Pasu gantung: jaring kipas memegang balang plastik sebagai pasu.',
  use: { place: 'hanging', holds: 'pokok kecil' }, size_cm: { w: 42, h: 70, d: 42 },
  pieces: [
    { id: 'guard', source: 'device_part', ref: 'front_guard', role: 'buaian dawai', qty: 1 },
    { id: 'pot', source: 'material', ref: 'plastic jar', role: 'pasu', qty: 1 },
    { id: 'cord', source: 'material', ref: 'string', role: 'tali gantung', qty: 3 },
  ],
  joints: [{ id: 'j1', a: 'guard', b: 'cord', fastener: 'ikatan', tool: 'hands' }, { id: 'j2', a: 'guard', b: 'pot', fastener: 'duduk dalam jaring', tool: 'hands' }],
  tools: ['scissors'],
  steps: [{ n: 1, text: 'Potong tiga tali sama panjang.', pieces: ['cord'], tool: 'scissors', warning: 'Gunting tajam.' }, { n: 2, text: 'Ikat tali pada jaring dan letak balang.', pieces: ['guard', 'cord', 'pot'], tool: 'hands', warning: null }],
};
const scores = (o = {}) => ({ usefulness: 4, fits_intention: 4, size_fit: 4, stability: 4, buildable: 4, ...o });
const BAD = { scores: scores({ stability: 1 }), problems: [{ about: 'stability', text: 'Three strings on one side tip the guard.', fix: 'Space the strings evenly round the rim.' }], summary: 'It tips.' };
const FINE = { scores: scores(), problems: [], summary: 'Sound.' };

let designs = [], reviews = [];
const seen = [];
const stub = http.createServer((req, res) => { let body = ''; req.on('data', c => (body += c)).on('end', () => {
  const j = JSON.parse(body); seen.push(j);
  const isReview = j.messages[0].content.startsWith('You are a strict workshop teacher');
  const next = isReview ? (reviews.length ? reviews.shift() : FINE) : (designs.length ? designs.shift() : { design: GOOD });
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(next) } }] }));
}); });
let startUpcycle, reviseUpcycle, readReview;
const inv = { materials: ['plastic jar', 'string', 'old cloth'], tools: ['scissors', 'marker'] };
const prefs = { place: 'hanging', holds: 'plants' };
before(async () => {
  await new Promise(r => stub.listen(0, r));
  process.env.ILMU_API_KEY = 'sk-test'; process.env.ILMU_BASE_URL = `http://localhost:${stub.address().port}/v1`;
  // Imported after the AI address is set: the AI client reads it when it loads.
  ({ startUpcycle, reviseUpcycle } = await import('../src/upcycle.js'));
  ({ readReview } = await import('../src/design-review.js'));
});
after(() => stub.close());
beforeEach(() => { designs = []; reviews = []; seen.length = 0; });
const tools = v => v.trace.map(t => t.tool).filter(t => /design/.test(t));

test('review: code turns the scores into the verdict; a reply that is not a full set of scores is no review', () => {
  assert.equal(readReview(FINE).verdict, 'good');
  const r = readReview({ ...BAD, verdict: 'good', problems: [...BAD.problems, { about: 'price', text: 'x' }, { about: 'stability', text: '' }] });
  assert.equal(r.verdict, 'revise', 'the reviewer cannot pass a design that it scored 1');
  assert.deepEqual(r.low, ['stability']); assert.equal(r.problems.length, 1);
  assert.equal(readReview({ scores: scores({ usefulness: 9, size_fit: -3 }) }).scores.usefulness, 5);
  assert.equal(readReview({ scores: scores({ fits_intention: null }) }).scores.fits_intention, null);
  assert.equal(readReview({ scores: { usefulness: 5 } }), null);
  assert.equal(readReview({ design: GOOD }), null);
});

test('review: the reviewer is given what code decided, the design, the real part sizes and what the user asked for', async () => {
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  const sent = seen.at(-1).messages[1].content;
  assert.match(sent, /"rule":"no_electrical_parts","decision":"approve"/);
  assert.match(sent, /parts_withheld_for_recovery":\[[^\]]*"motor"/);
  assert.match(sent, /2\. The design: \{"title":"Gantungan pokok"/);
  assert.match(sent, /"part":"base","material":"PP","size_cm":\{"w":40,"h":40,"d":8\}/);
  assert.match(sent, /4\. All the builder owns: \{"materials":\["plastic jar","string","old cloth"\],"tools":\["scissors","marker","hands"\]\}/);
  assert.match(sent, /5\. What the user asked for: Place: hanging\nIt should hold or do: plants/);
  assert.equal(seen.at(-1).temperature, 0);
  assert.deepEqual(a.design.review.scores, FINE.scores);
  assert.equal(a.design.review.verdict, 'good'); assert.equal(a.design.review.redrafts, 0); assert.equal(a.design.review.by, 'ilmu');
  assert.deepEqual(tools(a), ['propose_design', 'review_design']);
});

test('review: a low score sends the design back; the redraft passes the code check and is reviewed again', async () => {
  reviews = [BAD, FINE];
  designs = [{ design: GOOD }, { design: { ...GOOD, title: 'Gantungan pokok seimbang' } }];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  assert.equal(a.design.title, 'Gantungan pokok seimbang');
  assert.equal(a.design.revision, 0, 'a redraft is not one of the user\'s revisions');
  assert.equal(a.revisions, 1);
  assert.equal(a.design.review.verdict, 'good'); assert.equal(a.design.review.redrafts, 1);
  assert.deepEqual(tools(a), ['propose_design', 'review_design', 'redraft_design', 'review_design']);
  const asked = seen.find(j => /A reviewer found these problems/.test(j.messages[1]?.content ?? '')).messages[1].content;
  assert.match(asked, /\(stability\) Three strings on one side tip the guard\. Fix: Space the strings evenly/);
  assert.match(asked, /What the user asked for, which must stay true: Place: hanging/);
});

test('review: a redraft that breaks a rule is thrown away, and the earlier design is shown with its open problems', async () => {
  reviews = [BAD];
  const withMotor = { design: { ...GOOD, title: 'Lampu gantung', pieces: [...GOOD.pieces, { id: 'm', source: 'device_part', ref: 'motor', role: 'pemberat', qty: 1 }] } };
  designs = [{ design: GOOD }, withMotor, withMotor];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  assert.equal(a.design.title, 'Gantungan pokok');
  assert.equal(a.design.review.verdict, 'revise');
  assert.equal(a.design.review.problems[0].about, 'stability');
  assert.equal(a.trace.filter(t => t.tool === 'redraft_design' && !t.ok).length, 2, 'two tries, the second told what the checker rejected');
  assert.match(seen.at(-1).messages.at(-1).content, /checker rejected it:\n.*"motor" .* is an electrical part/s);
  assert.ok(!a.design.pieces.some(p => p.ref === 'motor'));
});

test('review: at most one redraft, then the design is shown with the problems that remain', async () => {
  reviews = [BAD, BAD, BAD, BAD];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  assert.deepEqual(tools(a), ['propose_design', 'review_design', 'redraft_design', 'review_design']);
  assert.equal(a.design.review.verdict, 'revise'); assert.equal(a.design.review.redrafts, 1);
});

test('review: a change the user asked for is reviewed but never redrafted', async () => {
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  reviews = [BAD];
  designs = [{ design: { ...GOOD, title: 'Gantungan dua pasu' }, changes: ['Tambah satu pasu.'] }];
  const b = await reviseUpcycle({ upcycle_id: a.upcycle_id, request: 'Tambah satu pasu lagi' });
  assert.equal(b.design.title, 'Gantungan dua pasu');
  assert.equal(b.design.review.verdict, 'revise');
  assert.equal(b.trace.filter(t => t.tool === 'redraft_design').length, 0);
  assert.match(seen.at(-1).messages[1].content, /Their latest change request, which the design must keep: Tambah satu pasu lagi/);
});

test('review: with no stated wish the reviewer is told so', async () => {
  reviews = [{ ...FINE, scores: scores({ fits_intention: null }) }];
  designs = [{ design: GOOD }];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: { notes: 'x' } });
  assert.equal(a.status, 'design');
  assert.equal(a.design.review.scores.fits_intention, null);
});

test('review: when a redraft scores worse than the draft before it, the better draft is the one shown', async () => {
  const WORSE = { scores: scores({ stability: 1, usefulness: 1 }), problems: [{ about: 'usefulness', text: 'Now it holds nothing.', fix: 'Put the pot back.' }], summary: 'Worse.' };
  reviews = [BAD, WORSE];
  designs = [{ design: GOOD }, { design: { ...GOOD, title: 'Lebih teruk' } }];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  assert.equal(a.design.title, 'Gantungan pokok');
  assert.deepEqual(a.design.review.low, ['stability']);
  assert.equal(a.design.review.redrafts, 1, 'the redraft was tried');
  assert.equal(a.design.review.kept, 'draft 1 of 2');
});

// ---- stability computed by code inside the loop ----
const STAND = { ...GOOD, title: 'Tiang pasu', use: { place: 'floor', holds: 'pasu' }, pieces: [
  { id: 'foot', source: 'device_part', ref: 'base', role: 'tapak', qty: 1, size_cm: { w: 40, h: 8, d: 40 }, rests_on: 'ground' },
  { id: 'mast', source: 'device_part', ref: 'stand_pole', role: 'tiang', qty: 1, size_cm: { w: 3, h: 110, d: 3 }, rests_on: 'foot' },
  { id: 'cord', source: 'material', ref: 'string', role: 'ikatan', qty: 1, size_cm: { w: 1, h: 1, d: 30 }, rests_on: 'foot' }],
  joints: [{ id: 'j1', a: 'foot', b: 'mast', fastener: 'ikatan tali', tool: 'hands' }, { id: 'j2', a: 'mast', b: 'cord', fastener: 'ikatan', tool: 'hands' }],
  steps: [{ n: 1, text: 'Potong tali.', pieces: ['cord'], tool: 'scissors', warning: 'Gunting tajam.' }, { n: 2, text: 'Ikat tiang pada tapak.', pieces: ['foot', 'mast', 'cord'], tool: 'hands', warning: null }] };
const leaning = { ...STAND, title: 'Tiang senget', pieces: STAND.pieces.map(p => p.id === 'mast' ? { ...p, offset_cm: { x: 60, y: 0 } } : p) };

test('stability in the loop: code computes it, the reviewer is given the figures and its own stability score is thrown away', async () => {
  reviews = [{ ...FINE, scores: scores({ stability: 1 }), problems: [{ about: 'stability', text: 'I think it tips.', fix: 'x' }] }];
  designs = [{ design: STAND }];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: { place: 'floor', holds: 'pasu' } });
  assert.equal(a.design.stability.computed, true); assert.equal(a.design.stability.falls, false);
  assert.equal(a.design.stability.tip_angle_deg, 32.2); assert.deepEqual(a.design.stability.not_counted, ['string']);
  assert.equal(a.design.review.scores.stability, null); assert.equal(a.design.review.verdict, 'good'); assert.equal(a.design.review.problems.length, 0);
  const sent = seen.find(j => j.messages[0].content.startsWith('You are a strict workshop teacher')).messages[1].content;
  assert.match(sent, /6\. Stability computed by the program: \{"computed":true,"by":"code","falls":false,"mass_kg":1\.7/);
  assert.deepEqual(tools(a), ['propose_design', 'review_design'], 'nothing is sent back');
});

test('stability in the loop: a design that falls over is sent back even when the reviewer liked it, and the standing draft is kept', async () => {
  reviews = [FINE, FINE];
  designs = [{ design: leaning }, { design: STAND }];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: { place: 'floor', holds: 'pasu' } });
  assert.deepEqual(tools(a), ['propose_design', 'review_design', 'redraft_design', 'review_design']);
  assert.match(seen.find(j => /A program computed its stability/.test(j.messages[1]?.content ?? '')).messages[1].content, /falls over on its own: the centre of mass is 8\.2 cm outside the base/);
  assert.equal(a.design.title, 'Tiang pasu'); assert.equal(a.design.stability.falls, false);

  reviews = [FINE, FINE]; designs = [{ design: leaning }, { design: { ...leaning, title: 'Masih senget' } }];
  const b = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: { place: 'floor', holds: 'pasu' } });
  assert.equal(b.design.stability.falls, true, 'still shown, with the fact that it falls');
});

test('stability in the loop: hanging designs and designs with no layout are not computed, and the reviewer scores stability itself', async () => {
  reviews = [BAD];
  const a = await startUpcycle({ model_id: 'standing-fan', inventory: inv, preferences: prefs });
  assert.equal(a.design.stability.computed, false); assert.equal(a.design.stability.reason, 'held_by_fasteners');
  assert.equal(a.design.review.scores.stability !== null, true);
});
