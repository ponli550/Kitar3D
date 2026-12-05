// Runs the Hi3D client against a local stand-in server. No credits are spent.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

const seen = [];
let balanceNow = 100;
const stub = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', c => chunks.push(c)).on('end', () => {
    const url = new URL(req.url, 'http://x');
    const body = Buffer.concat(chunks).toString('latin1');
    seen.push({ method: req.method, path: url.pathname, auth: req.headers.authorization, type: req.headers['content-type'] || '', body, query: Object.fromEntries(url.searchParams) });
    const ok = data => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ code: 200, data, msg: 'success' })); };
    if (url.pathname === '/open-api/v1/auth/token') return ok({ accessToken: 'tok', tokenType: 'Bearer' });
    if (url.pathname === '/open-api/v1/balance') return ok({ totalBalance: balanceNow });
    if (url.pathname === '/open-api/v1/submit-task') return ok({ task_id: 'gen-1' });
    if (url.pathname === '/open-api/v1/split/create-task') { res.writeHead(200); return res.end(JSON.stringify({ code: 0, data: { task_id: 'split-1', state: 'queueing' }, msg: 'ok' })); }
    if (url.pathname === '/open-api/v1/query-task') return ok({ task_id: 'gen-1', state: 'success', url: 'https://files.example/a.glb', cover_url: 'https://files.example/a.png', credits_consumed: 45 });
    if (url.pathname === '/open-api/v1/split/query-task') { res.writeHead(200); return res.end(JSON.stringify({ code: 5001001, data: {}, msg: 'generate failed' })); }
    res.writeHead(404); res.end('{}');
  });
});

let hi3d;
before(async () => {
  await new Promise(r => stub.listen(0, r));
  process.env.HI3D_BASE_URL = `http://localhost:${stub.address().port}`;
  process.env.HI3D_ACCESS_KEY = 'ak'; process.env.HI3D_SECRET_KEY = 'sk';
  process.env.HI3D_MAX_CREDITS_PER_RUN = '70';
  hi3d = await import('../src/hi3d.js');
});
after(() => stub.close());

const sent = path => seen.filter(s => s.path === path);

test('quotes follow the price list', () => {
  assert.equal(hi3d.quoteGenerate({}).credits, 45);
  assert.equal(hi3d.quoteGenerate({ textured: false }).credits, 30);
  assert.equal(hi3d.quoteGenerate({ resolution: '2048master' }).credits, 145);
  assert.equal(hi3d.quoteGenerate({ model: 'hitem3dv2.1', resolution: '1536fast' }).credits, 25);
  assert.throws(() => hi3d.quoteGenerate({ model: 'nope' }), /model must be/);
  assert.equal(hi3d.quoteSplit().credits, 20);
});

test('nothing is sent to Hi3D until the exact price is approved', async () => {
  const r = await hi3d.generate({ image_base64: 'AAAA' });
  assert.equal(r.status, 'needs_approval');
  assert.equal(r.quote.credits, 45);
  assert.equal((await hi3d.generate({ image_base64: 'AAAA', approve_credits: 30 })).status, 'needs_approval');
  assert.equal(seen.length, 0);
});

test('approved generation: signs in, checks balance, uploads the photo as a form', async () => {
  const r = await hi3d.generate({ image_base64: Buffer.from('fakejpeg').toString('base64'), approve_credits: 45 });
  assert.deepEqual([r.status, r.task_id], ['submitted', 'gen-1']);
  assert.equal(sent('/open-api/v1/auth/token')[0].auth, 'Basic ' + Buffer.from('ak:sk').toString('base64'));
  const s = sent('/open-api/v1/submit-task')[0];
  assert.equal(s.auth, 'Bearer tok');
  assert.match(s.type, /^multipart\/form-data; boundary=/);
  for (const part of ['name="images"; filename="input.jpg"', 'fakejpeg', 'name="request_type"\r\n\r\n3', 'name="model"\r\n\r\nhi3dv3.0', 'name="resolution"\r\n\r\n2048quality', 'name="format"\r\n\r\n2', 'name="pbr"\r\n\r\n1']) assert.ok(s.body.includes(part), part);
  assert.equal(sent('/open-api/v1/auth/token').length, 1, 'token is reused');
});

test('task status is read back, and a failed job is reported as failed, not as an outage', async () => {
  const t = await hi3d.task({ kind: 'generate', task_id: 'gen-1' });
  assert.deepEqual([t.state, t.done, t.url], ['success', true, 'https://files.example/a.glb']);
  assert.equal(sent('/open-api/v1/query-task')[0].query.task_id, 'gen-1');
  const f = await hi3d.task({ kind: 'split', task_id: 'split-1' });
  assert.deepEqual([f.state, f.done, f.message], ['failed', true, 'generate failed']);
  await assert.rejects(hi3d.task({ kind: 'other', task_id: 'x' }), /kind must be/);
});

test('split: by link, then the spending cap stops the next paid call', async () => {
  await assert.rejects(hi3d.split({ mesh_url: 'http://insecure/a.glb', approve_credits: 20 }), /https/);
  const r = await hi3d.split({ mesh_url: 'https://files.example/a.glb', approve_credits: 20 });
  assert.equal(r.task_id, 'split-1');
  const s = sent('/open-api/v1/split/create-task')[0];
  for (const part of ['name="mesh_url"\r\n\r\nhttps://files.example/a.glb', 'name="model"\r\n\r\ngeneral', 'name="level"\r\n\r\nmedium']) assert.ok(s.body.includes(part), part);
  // 45 + 20 spent, cap is 70
  await assert.rejects(hi3d.split({ mesh_url: 'https://files.example/a.glb', approve_credits: 20 }), /Spending cap reached: 65 of 70/);
  assert.equal(sent('/open-api/v1/split/create-task').length, 1);
});

test('too few credits: refused before anything is submitted', async () => {
  process.env.HI3D_MAX_CREDITS_PER_RUN = '1000'; balanceNow = 10;
  await assert.rejects(hi3d.generate({ image_base64: 'AAAA', approve_credits: 45 }), /Not enough Hi3D credits: 10 left, 45 needed/);
  assert.equal(sent('/open-api/v1/submit-task').length, 1);
});
