// Hi3D API client: turns a photo into a 3D model (GLB) and splits a model
// into parts. Docs: https://docs.hi3d.ai/en/api/api-reference/list/get-token
//
// Every create call costs credits, so none is sent until the caller repeats
// the quoted price back (approve_credits). Same idea as the other hooks:
// the software proposes, the user approves.
import { appendFileSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { HttpError } from './errors.js';

// Usage ledger: one line per paid Hi3D job, so the team can show what was spent and on what.
// Jobs run outside this server (the Hi3D connector) are added to the same file by hand, marked via: "connector".
const LEDGER = () => process.env.HI3D_USAGE_FILE || path.join(import.meta.dirname, '..', 'data', 'hi3d-usage.jsonl');
function record(entry) {
  if (process.env.NODE_TEST_CONTEXT) return; // test runs spend nothing and are not usage
  try { appendFileSync(LEDGER(), JSON.stringify({ at: new Date().toISOString(), via: 'api', ...entry }) + '\n'); } catch (e) { console.error('Hi3D usage not recorded:', e.message); }
}
export function usage() {
  const entries = existsSync(LEDGER()) ? readFileSync(LEDGER(), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  return { entries, totals: { jobs: entries.length, credits: entries.reduce((a, e) => a + (Number(e.credits) || 0), 0) } };
}

const BASE = () => (process.env.HI3D_BASE_URL || 'https://api.hitem3d.ai').replace(/\/$/, '');
const ACCESS = () => (process.env.HI3D_ACCESS_KEY || '').trim();
const SECRET = () => (process.env.HI3D_SECRET_KEY || '').trim();
const MAX_SPEND = () => Number(process.env.HI3D_MAX_CREDITS_PER_RUN ?? 200);
const GLB = '2';

export const hi3dConfigured = () => !!(ACCESS() && SECRET());

// Credits, from https://docs.hi3d.ai/en/api/getting-started/pricing (read 5 Dec 2026).
const GEOMETRY = { 'hi3dv3.0': { '2048quality': 30, '2048master': 130 }, 'hitem3dv2.1': { '1536fast': 10, '1536pro': 30 } };
const TEXTURE = 10, PBR = 5, SPLIT = 20;
const GENERATE_FAILED = 5001001; // stop polling
const QUERY_PATH = { generate: '/open-api/v1/query-task', split: '/open-api/v1/split/query-task' };

let token = null, tokenAt = 0, spent = 0;

async function getToken() {
  if (!hi3dConfigured()) throw new HttpError(503, 'Hi3D is not configured. Set HI3D_ACCESS_KEY and HI3D_SECRET_KEY.');
  if (token && Date.now() - tokenAt < 10 * 60 * 1000) return token;
  const res = await fetch(`${BASE()}/open-api/v1/auth/token`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${ACCESS()}:${SECRET()}`).toString('base64')}`, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(20000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.code !== 200 || !body.data?.accessToken) throw new HttpError(502, `Hi3D sign-in failed: ${body.msg || body.message || res.status}`);
  token = body.data.accessToken; tokenAt = Date.now();
  return token;
}

// okCodes: extra response codes that are a valid answer, not an outage.
async function call(path, { method = 'GET', form, query, okCodes = [] } = {}) {
  const url = new URL(BASE() + path);
  for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, v);
  const res = await fetch(url, { method, headers: { authorization: `Bearer ${await getToken()}` }, body: form, signal: AbortSignal.timeout(60000) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) token = null;
  // A create call that returned a task id was accepted and charged, whatever the code says.
  if (body.data?.task_id || okCodes.includes(body.code)) return { ...(body.data || {}), _code: body.code, _msg: body.msg || body.message };
  if (!res.ok || body.code !== 200) throw new HttpError(502, `Hi3D error ${body.code ?? res.status}: ${body.msg || body.message || JSON.stringify(body).slice(0, 200)}`);
  return body.data || {};
}

export async function balance() {
  const d = await call('/open-api/v1/balance');
  return { credits: Number(d.totalBalance), spent_this_run: spent, cap_this_run: MAX_SPEND() };
}

export function quoteGenerate({ model = 'hi3dv3.0', resolution, textured = true } = {}) {
  const table = GEOMETRY[model];
  if (!table) throw new HttpError(400, `model must be one of ${Object.keys(GEOMETRY).join(', ')}.`);
  const res = resolution || Object.keys(table)[0];
  if (!(res in table)) throw new HttpError(400, `resolution for ${model} must be one of ${Object.keys(table).join(', ')}.`);
  return { model, resolution: res, textured: !!textured, credits: table[res] + (textured ? TEXTURE + PBR : 0) };
}

export const quoteSplit = () => ({ credits: SPLIT });

// Returns the quote and sends nothing unless the caller approved exactly that price.
async function gate(credits, approve) {
  if (Number(approve) !== credits) return { approved: false, credits, message: `This costs ${credits} Hi3D credits. Send approve_credits: ${credits} to go ahead.` };
  if (spent + credits > MAX_SPEND()) throw new HttpError(429, `Spending cap reached: ${spent} of ${MAX_SPEND()} credits used since the server started.`);
  const b = await balance();
  if (b.credits < credits) throw new HttpError(402, `Not enough Hi3D credits: ${b.credits} left, ${credits} needed.`);
  return { approved: true, credits };
}

const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export async function generate({ image_base64, mime = 'image/jpeg', model, resolution, textured, approve_credits }) {
  if (!image_base64) throw new HttpError(400, 'image_base64 is required.');
  if (!IMAGE_TYPES[mime]) throw new HttpError(400, `mime must be one of ${Object.keys(IMAGE_TYPES).join(', ')}.`);
  const q = quoteGenerate({ model, resolution, textured });
  const g = await gate(q.credits, approve_credits);
  if (!g.approved) return { status: 'needs_approval', quote: q, message: g.message };
  const form = new FormData();
  form.set('images', new Blob([Buffer.from(image_base64, 'base64')], { type: mime }), `input.${IMAGE_TYPES[mime]}`);
  form.set('request_type', q.textured ? '3' : '1');
  form.set('model', q.model);
  form.set('resolution', q.resolution);
  form.set('format', GLB);
  if (q.textured) form.set('pbr', '1');
  const d = await call('/open-api/v1/submit-task', { method: 'POST', form });
  spent += q.credits;
  record({ kind: 'generate', task_id: d.task_id, credits: q.credits, model: q.model, resolution: q.resolution, textured: q.textured });
  return { status: 'submitted', kind: 'generate', task_id: d.task_id, quote: q };
}

export async function split({ mesh_url, mesh_base64, level = 'medium', approve_credits }) {
  if (!mesh_url && !mesh_base64) throw new HttpError(400, 'Send mesh_url or mesh_base64 (a GLB file).');
  if (!['low', 'medium', 'high'].includes(level)) throw new HttpError(400, 'level must be low, medium or high.');
  if (mesh_url && !/^https:\/\//.test(mesh_url)) throw new HttpError(400, 'mesh_url must start with https://');
  const q = quoteSplit();
  const g = await gate(q.credits, approve_credits);
  if (!g.approved) return { status: 'needs_approval', quote: q, message: g.message };
  const form = new FormData();
  if (mesh_base64) form.set('mesh', new Blob([Buffer.from(mesh_base64, 'base64')], { type: 'model/gltf-binary' }), 'model.glb');
  else form.set('mesh_url', mesh_url);
  form.set('model', 'general');
  form.set('level', level);
  form.set('format', GLB);
  const d = await call('/open-api/v1/split/create-task', { method: 'POST', form });
  spent += q.credits;
  record({ kind: 'split', task_id: d.task_id, credits: q.credits });
  return { status: 'submitted', kind: 'split', task_id: d.task_id, quote: q };
}

// Result links expire after one hour; ask again with the same task_id for a fresh one.
export async function task({ kind, task_id }) {
  if (!QUERY_PATH[kind]) throw new HttpError(400, 'kind must be generate or split.');
  if (!task_id) throw new HttpError(400, 'task_id is required.');
  const d = await call(QUERY_PATH[kind], { query: { task_id }, okCodes: [GENERATE_FAILED] });
  // Hi3D refunds the credits for a failed job.
  if (d._code === GENERATE_FAILED) return { kind, task_id, state: 'failed', url: null, cover_url: null, credits_consumed: 0, done: true, message: d._msg || 'generate failed' };
  return { kind, task_id, state: d.state, url: d.url ?? null, cover_url: d.cover_url ?? null, credits_consumed: d.credits_consumed ?? null,
    done: d.state === 'success' || d.state === 'failed' };
}
