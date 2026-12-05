// The agent loop offline (no ILMU key), through the HTTP routes.
// The offline policy is a labelled stand-in: the trace says mode "mock".
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

delete process.env.ILMU_API_KEY;
const { server } = await import('../src/server.js');
let base;
before(async () => { await new Promise(r => server.listen(0, r)); base = `http://localhost:${server.address().port}`; });
after(() => server.close());

const post = async (path, body) => {
  const res = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};

test('mock agent over HTTP: symptom to fault, then the unplug confirmation', async () => {
  const a = await post('/api/agent/start', { text: 'kipas berdiri, motor dengung tapi tak berpusing' });
  assert.equal(a.status, 200);
  assert.equal(a.body.mode, 'mock');
  assert.deepEqual(a.body.trace.map(t => t.tool), ['identify_appliance', 'report_fault']);
  assert.equal(a.body.waiting_for, 'unplugged');
  const b = await post('/api/agent/reply', { agent_id: a.body.agent_id, unplugged: true });
  assert.equal(b.body.status, 'done');
  assert.equal(b.body.decision, 'approve');
  assert.equal(b.body.suggestion.worth.tier, 'diy_repair');
  assert.ok(b.body.suggestion.steps.length > 0);
});

test('mock agent: an unclear symptom asks, an unmatched answer hands off', async () => {
  const a = await post('/api/agent/start', { text: 'kipas rosak' });
  assert.equal(a.body.waiting_for, 'answer');
  assert.ok(a.body.question);
  const b = await post('/api/agent/reply', { agent_id: a.body.agent_id, answer: 'tak tahu' });
  assert.equal(b.body.status, 'handoff');
  assert.equal(b.body.job_card.answers[0].answer, 'tak tahu');
});

test('mock agent: an unknown item is asked about, then handed off; bad requests get 4xx', async () => {
  const q = await post('/api/agent/start', { text: 'my thing is broken' });
  assert.equal(q.body.waiting_for, 'answer', 'low item confidence: ask, do not guess');
  const a = await post('/api/agent/reply', { agent_id: q.body.agent_id, answer: 'a toaster' });
  assert.equal(a.body.status, 'handoff');
  assert.deepEqual(a.body.trace.map(t => t.tool), ['identify_appliance', 'ask_user', 'identify_appliance', 'handoff']);
  assert.equal((await post('/api/agent/start', {})).status, 400);
  assert.equal((await post('/api/agent/start', { text: 'fan', max_steps: 'lots' })).status, 400);
  assert.equal((await post('/api/agent/reply', { agent_id: a.body.agent_id, answer: 'x' })).status, 409);
  assert.equal((await post('/api/agent/reply', { agent_id: 'nope' })).status, 404);
});
