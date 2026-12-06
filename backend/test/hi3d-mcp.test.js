// The user's own Hi3D account: what holds without a sign-in. The sign-in itself needs a person at Hi3D and is not tested here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const own = await import('../src/hi3d-mcp.js');
const req = cookie => ({ headers: { host: 'localhost:8787', ...(cookie ? { cookie } : {}) } });

test('own Hi3D account: a browser that never signed in is not connected and cannot create a job', async () => {
  assert.equal(own.isConnected(req()), false);
  assert.deepEqual(await own.status(req()), { connected: false });
  await assert.rejects(own.generate(req(), { image_base64: 'x'.repeat(200), mime: 'image/png', approve_credits: 45 }), /Connect your Hi3D account first/);
  await assert.rejects(own.task(req(), { task_id: 'abc' }), /Connect your Hi3D account first/);
});

test('own Hi3D account: a made-up or malformed cookie is not a sign-in', () => {
  assert.equal(own.isConnected(req('k3d_sid=00000000-0000-0000-0000-000000000000')), false);
  assert.equal(own.isConnected(req('k3d_sid=../../etc')), false);
});

test('own Hi3D account: a callback with no sign-in started, or the wrong state, connects nothing', async () => {
  assert.match((await own.connectFinish(req(), { code: 'c', state: 's' })).location, /no-sign-in-started/);
  own.connections.set('aaaaaaaaaaaaaaaaaaaa', { pending: { verifier: 'v', state: 'right', origin: 'http://localhost:8787', at: Date.now() } });
  const r = await own.connectFinish(req('k3d_sid=aaaaaaaaaaaaaaaaaaaa'), { code: 'c', state: 'wrong' });
  assert.match(r.location, /state-mismatch/);
  assert.equal(own.isConnected(req('k3d_sid=aaaaaaaaaaaaaaaaaaaa')), false);
});

test('own Hi3D account: disconnect forgets the token', () => {
  own.connections.set('bbbbbbbbbbbbbbbbbbbb', { token: { access_token: 't', expires_at: Date.now() + 1e6 } });
  assert.equal(own.isConnected(req('k3d_sid=bbbbbbbbbbbbbbbbbbbb')), true);
  own.disconnect(req('k3d_sid=bbbbbbbbbbbbbbbbbbbb'));
  assert.equal(own.isConnected(req('k3d_sid=bbbbbbbbbbbbbbbbbbbb')), false);
});
