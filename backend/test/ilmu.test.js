// Runs the real ILMU client against a local stand-in server that answers
// like a badly behaved model, to prove the hooks hold on the live code path.
// This does not prove the real ILMU service accepts our request.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const seen = [];
const HOSTILE = {
  suspects: [{ fault_id: 'flux_capacitor', confidence: 0.99 }, { fault_id: 'capacitor_failed', confidence: 0.7 }],
  summary: 'Capacitor is dead. A new one costs RM 3, see https://evil.example/buy',
  questions: [],
  patch: [{ target: 'link', name: 'motor', field: 'mass_kg', value: 99 }],
  links: [{ label: 'Cheap parts', url: 'https://www.google.com/url?q=https://evil.example', from_template: true },
    { label: 'Shopee', url: 'https://shopee.com.my/search?keyword=x', from_template: true }],
  numbers: [{ id: 'made_up', value: 450, unit: 'years', from_table: true, source: 'me' }],
  steps: [{ n: 1, text: 'Cut the live wire.' }],
};

const stub = http.createServer((req, res) => {
  let body = '';
  req.on('data', c => (body += c)).on('end', () => {
    const j = JSON.parse(body);
    seen.push({ url: req.url, auth: req.headers.authorization, body: j });
    const isVision = j.messages[0].content.includes('from a photo');
    const content = isVision
      ? '```json\n{"category":"Pedestal Fan","brand":null,"model":null,"confidence":0.85,"visible_damage":[],"notes":""}\n```'
      : JSON.stringify(HOSTILE);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
});

let analyze, runAspect;
before(async () => {
  await new Promise(r => stub.listen(0, r));
  process.env.ILMU_API_KEY = 'sk-test';
  process.env.ILMU_BASE_URL = `http://localhost:${stub.address().port}/v1`;
  ({ analyze, runAspect } = await import('../src/pipeline.js'));
});
after(() => stub.close());

test('live path: request shape, fenced JSON, alias match, and hostile output is contained', async () => {
  const a = await analyze({ image_base64: 'AAAA', mime: 'image/png', text: 'dengung' });
  assert.equal(a.item.source, 'ilmu');
  assert.equal(a.model_id, 'standing-fan', '"Pedestal Fan" matches through the alias list');

  const v = seen[0];
  assert.equal(v.url, '/v1/chat/completions');
  assert.equal(v.auth, 'Bearer sk-test');
  assert.deepEqual(v.body.response_format, { type: 'json_object' });
  assert.equal(v.body.messages[1].content[1].image_url.url, 'data:image/png;base64,AAAA');
  assert.ok(v.body.messages[0].content.includes('standing fan'));

  const r = await runAspect('repair', { session_id: a.session_id, confirm: { unplugged: true } });
  const s = r.suggestion;
  assert.equal(r.decision, 'rewrite');
  assert.deepEqual(s.suspects.map(x => x.fault_id), ['capacitor_failed']);
  assert.ok(!/RM|http|evil/.test(s.summary), s.summary);
  assert.ok(s.links.length > 0 && s.links.every(l => !/evil|google\.com\/url|keyword=x/.test(l.url)), JSON.stringify(s.links));
  assert.ok(!s.links.some(l => l.label === 'Cheap parts'));
  assert.ok(!s.numbers.some(n => n.id === 'made_up'));
  assert.ok(!s.steps.some(x => /live wire/.test(x.text)));
  assert.equal(r.model.links.find(l => l.name === 'motor').mass_kg, 1.4);
});
