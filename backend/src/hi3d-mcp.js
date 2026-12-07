// Hi3D with the user's own account. The user signs in at Hi3D (OAuth with PKCE); this server keeps their token against
// a browser cookie and talks to Hi3D's MCP server for them. Jobs are paid from the user's own Hi3D credits, never from
// the project's. The same rule as everywhere else holds: nothing is created until the user repeats the quoted price.
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { HttpError } from './errors.js';

const MCP = () => (process.env.HI3D_MCP_URL || 'https://agent.hi3d.ai/mcp');
const META = () => new URL('/.well-known/oauth-authorization-server', MCP()).href;
const COOKIE = 'k3d_sid';
const SCOPE = 'account:read generation:create task:read';

/** Browser id → that user's sign-in state and token. Exported so the Worker can keep it in storage like a session. */
export const connections = new Map();
/** Site address → the app registration Hi3D gave this site. */
export const clients = new Map();

const b64 = buf => buf.toString('base64url');
const sidOf = req => /(?:^|;\s*)k3d_sid=([A-Za-z0-9-]{16,64})/.exec(req.headers.cookie || '')?.[1] ?? null;
function originOf(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!host) throw new HttpError(400, 'The request has no host.');
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  return `${req.headers['x-forwarded-proto'] || (local ? 'http' : 'https')}://${host}`;
}
const cookie = (sid, origin) => `${COOKIE}=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${origin.startsWith('https') ? '; Secure' : ''}`;

let meta = null;
async function metadata() {
  if (meta) return meta;
  const res = await fetch(META(), { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new HttpError(502, `Hi3D sign-in is not reachable (${res.status}).`);
  const m = await res.json();
  if (!m.authorization_endpoint || !m.token_endpoint || !m.registration_endpoint) throw new HttpError(502, 'Hi3D did not say how to sign in.');
  return (meta = m);
}

async function clientFor(origin) {
  if (clients.has(origin)) return clients.get(origin);
  const m = await metadata();
  const redirect_uri = `${origin}/api/hi3d/connect/callback`;
  const res = await fetch(m.registration_endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ client_name: 'Kitar3D', redirect_uris: [redirect_uri], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: SCOPE }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.client_id) throw new HttpError(502, `Hi3D would not register this site (${res.status}).`);
  const client = { client_id: body.client_id, redirect_uri };
  clients.set(origin, client);
  return client;
}

/** Step 1: where to send the browser so the user can sign in at Hi3D. Returns the address and the cookie to set. */
export async function connectStart(req) {
  const origin = originOf(req), m = await metadata(), client = await clientFor(origin);
  const sid = sidOf(req) || randomUUID();
  const verifier = b64(randomBytes(32)), state = b64(randomBytes(16));
  connections.set(sid, { ...(connections.get(sid) || {}), pending: { verifier, state, origin, at: Date.now() } });
  const url = new URL(m.authorization_endpoint);
  for (const [k, v] of Object.entries({ response_type: 'code', client_id: client.client_id, redirect_uri: client.redirect_uri, scope: SCOPE, state, code_challenge: b64(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', resource: MCP() })) url.searchParams.set(k, v);
  return { location: url.href, cookie: cookie(sid, origin) };
}

async function tokenRequest(form) {
  const m = await metadata();
  const res = await fetch(m.token_endpoint, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams(form), signal: AbortSignal.timeout(20000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) throw new HttpError(502, `Hi3D did not give a token (${body.error || res.status}).`);
  return { access_token: body.access_token, refresh_token: body.refresh_token ?? null, expires_at: Date.now() + (Number(body.expires_in) || 3600) * 1000 };
}

/** Step 2: Hi3D sends the browser back with a code. Returns where to send the browser next. */
export async function connectFinish(req, params) {
  const sid = sidOf(req), conn = sid && connections.get(sid), p = conn?.pending;
  const back = reason => ({ location: `/#/settings?hi3d=${reason}` });
  if (!p) return back('no-sign-in-started');
  if (params.error) { connections.set(sid, { ...conn, pending: null }); return back('refused'); }
  if (!params.code || params.state !== p.state) return back('state-mismatch');
  const client = await clientFor(p.origin);
  const token = await tokenRequest({ grant_type: 'authorization_code', code: params.code, redirect_uri: client.redirect_uri, client_id: client.client_id, code_verifier: p.verifier, resource: MCP() });
  connections.set(sid, { origin: p.origin, token, connected_at: new Date().toISOString(), pending: null, quote: null });
  return back('connected');
}

export function disconnect(req) {
  const sid = sidOf(req);
  if (sid) connections.set(sid, {});
  return { connected: false };
}

/** True when this browser has signed in to Hi3D. */
export const isConnected = req => { const sid = sidOf(req); return !!(sid && connections.get(sid)?.token); };

async function tokenOf(req) {
  const sid = sidOf(req), conn = sid && connections.get(sid);
  if (!conn?.token) throw new HttpError(401, 'Connect your Hi3D account first.');
  if (conn.token.expires_at - Date.now() < 60000) {
    if (!conn.token.refresh_token) { connections.set(sid, {}); throw new HttpError(401, 'The Hi3D sign-in ran out. Connect again.'); }
    const client = await clientFor(conn.origin);
    try { conn.token = await tokenRequest({ grant_type: 'refresh_token', refresh_token: conn.token.refresh_token, client_id: client.client_id }); connections.set(sid, { ...conn }); }
    catch { connections.set(sid, {}); throw new HttpError(401, 'The Hi3D sign-in ran out. Connect again.'); }
  }
  return { sid, conn, bearer: conn.token.access_token };
}

// One JSON-RPC message to the MCP server. The answer comes as JSON or as a one-event stream.
async function rpc(bearer, session, message) {
  const res = await fetch(MCP(), {
    method: 'POST', signal: AbortSignal.timeout(60000),
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', authorization: `Bearer ${bearer}`, ...(session ? { 'mcp-session-id': session } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', ...message }),
  });
  if (res.status === 401) throw new HttpError(401, 'Hi3D no longer accepts this sign-in. Connect again.');
  const text = await res.text();
  if (!res.ok) throw new HttpError(502, `Hi3D connector error ${res.status}: ${text.slice(0, 160)}`);
  const sessionId = res.headers.get('mcp-session-id') || session;
  if (!('id' in message)) return { sessionId, body: null };
  const json = (res.headers.get('content-type') || '').includes('text/event-stream')
    ? text.split('\n').filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).filter(Boolean).pop() : text;
  let body; try { body = JSON.parse(json); } catch { throw new HttpError(502, 'Hi3D connector sent an answer that could not be read.'); }
  return { sessionId, body };
}

/** Calls one Hi3D tool as the signed-in user and returns its JSON answer. */
export async function tool(req, name, args = {}) {
  const { bearer } = await tokenOf(req);
  const init = await rpc(bearer, null, { id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'kitar3d', version: '1' } } });
  await rpc(bearer, init.sessionId, { method: 'notifications/initialized' }).catch(() => {});
  const { body } = await rpc(bearer, init.sessionId, { id: 2, method: 'tools/call', params: { name, arguments: args } });
  if (body.error) throw new HttpError(502, `Hi3D: ${String(body.error.message || 'tool call failed').slice(0, 200)}`);
  const text = (body.result?.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
  let data = body.result?.structuredContent ?? null;
  if (!data) { try { data = JSON.parse(text); } catch { data = { message: text.slice(0, 300) }; } }
  if (body.result?.isError || data.code) throw new HttpError(502, `Hi3D: ${String(data.message || text || 'tool call failed').slice(0, 200)}`);
  return data;
}

const points = d => Number(d.points ?? d.available_points ?? d.balance ?? d.total_points ?? d.totalBalance);

/** The user's own Hi3D balance, in the shape the page already reads. */
export async function balance(req) {
  const d = await tool(req, 'get_balance');
  const credits = points(d);
  if (!Number.isFinite(credits)) throw new HttpError(502, 'Hi3D did not give a balance.');
  return { credits, spent_this_run: 0, cap_this_run: null, account: 'yours' };
}

export async function status(req) {
  const sid = sidOf(req), conn = sid && connections.get(sid);
  if (!conn?.token) return { connected: false };
  try { return { connected: true, connected_at: conn.connected_at, credits: (await balance(req)).credits }; }
  catch (e) { if (e.status === 401) return { connected: false, message: e.message }; return { connected: true, connected_at: conn.connected_at, credits: null, message: e.message }; }
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Quote first; create only when the caller repeats the quoted price. Paid from the user's own credits. */
export async function generate(req, { image_base64, mime, approve_credits }) {
  const { sid, conn } = await tokenOf(req);
  if (!IMAGE_TYPES.includes(mime)) throw new HttpError(400, `mime must be one of ${IMAGE_TYPES.join(', ')}.`);
  if (typeof image_base64 !== 'string' || image_base64.length < 100) throw new HttpError(400, 'image_base64 is required.');
  const key = createHash('sha256').update(image_base64).digest('hex');
  let q = conn.quote;
  // A quote is for one picture and lasts a few minutes. Anything else gets a new one.
  if (!q || q.key !== key || q.expires_at < Date.now() + 15000) {
    const up = await tool(req, 'upload_input', { image_base64, mime_type: mime });
    const file_token = up.file_token ?? up.token ?? up.file_tokens?.[0];
    if (!file_token) throw new HttpError(502, 'Hi3D did not accept the picture.');
    const quoted = await tool(req, 'quote_generation', { file_tokens: [file_token] });
    if (!quoted.quote_id || !Number.isFinite(Number(quoted.estimated_points))) throw new HttpError(502, 'Hi3D did not give a price.');
    q = { key, quote_id: quoted.quote_id, credits: Number(quoted.estimated_points), available: Number(quoted.available_points), expires_at: Date.parse(quoted.expires_at) || Date.now() + 240000,
      label: { model: `hi3d${quoted.parameters?.version ?? ''}`, resolution: quoted.parameters?.model_type ?? 'quality', textured: quoted.parameters?.generation_type !== 'model_only' } };
    connections.set(sid, { ...connections.get(sid), quote: q });
  }
  const quote = { ...q.label, credits: q.credits };
  if (Number(approve_credits) !== q.credits) return { status: 'needs_approval', quote, account: 'yours', message: `This costs ${q.credits} of your own Hi3D credits. Send approve_credits: ${q.credits} to go ahead.` };
  if (Number.isFinite(q.available) && q.available < q.credits) throw new HttpError(402, `Not enough Hi3D credits: ${q.available} left, ${q.credits} needed.`);
  const made = await tool(req, 'create_generation', { quote_id: q.quote_id, confirmed: true });
  connections.set(sid, { ...connections.get(sid), quote: null });
  if (!made.task_id) throw new HttpError(502, 'Hi3D did not start the job.');
  return { status: 'submitted', quote, task_id: made.task_id, account: 'yours' };
}

// One paid step: quote, and create only when the caller repeats the quoted price. The quote is kept for the same request only.
async function paid(req, { key, quoteTool, quoteArgs, createTool, label, approve_credits }) {
  const { sid, conn } = await tokenOf(req);
  let q = conn.quote;
  if (!q || q.key !== key || q.expires_at < Date.now() + 15000) {
    const quoted = await tool(req, quoteTool, quoteArgs);
    if (!quoted.quote_id || !Number.isFinite(Number(quoted.estimated_points))) throw new HttpError(502, 'Hi3D did not give a price.');
    q = { key, quote_id: quoted.quote_id, credits: Number(quoted.estimated_points), available: Number(quoted.available_points), expires_at: Date.parse(quoted.expires_at) || Date.now() + 240000, label: label(quoted) };
    connections.set(sid, { ...connections.get(sid), quote: q });
  }
  const quote = { ...q.label, credits: q.credits };
  if (Number(approve_credits) !== q.credits) return { status: 'needs_approval', quote, account: 'yours', message: `This costs ${q.credits} of your own Hi3D credits. Send approve_credits: ${q.credits} to go ahead.` };
  if (Number.isFinite(q.available) && q.available < q.credits) throw new HttpError(402, `Not enough Hi3D credits: ${q.available} left, ${q.credits} needed.`);
  const made = await tool(req, createTool, { quote_id: q.quote_id, confirmed: true });
  connections.set(sid, { ...connections.get(sid), quote: null });
  if (!made.task_id) throw new HttpError(502, 'Hi3D did not start the job.');
  return { status: 'submitted', quote, task_id: made.task_id, account: 'yours' };
}

/** A picture from words. The words are written by code (see combine.js), never taken from the browser as they are. */
export async function picture(req, { prompt, approve_credits }) {
  if (typeof prompt !== 'string' || prompt.length < 20 || prompt.length > 2000) throw new HttpError(400, 'The picture description is missing or too long.');
  return paid(req, { key: 'picture:' + createHash('sha256').update(prompt).digest('hex'), quoteTool: 'quote_image_generation', quoteArgs: { prompt }, createTool: 'create_image_generation', approve_credits,
    label: q => ({ model: String(q.parameters?.model_name ?? 'Hi3D picture'), resolution: String(q.parameters?.aspect_ratio ?? '1:1'), textured: false }) });
}

/** A 3D model from a picture this user already made at Hi3D, named by its job id. Nothing is uploaded. */
export async function modelFromPicture(req, { picture_task_id, approve_credits }) {
  if (typeof picture_task_id !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(picture_task_id)) throw new HttpError(400, 'picture_task_id is required.');
  return paid(req, { key: 'model:' + picture_task_id, quoteTool: 'quote_generation', quoteArgs: { source_task_id: picture_task_id }, createTool: 'create_generation', approve_credits,
    label: q => ({ model: `hi3d${q.parameters?.version ?? ''}`, resolution: q.parameters?.model_type ?? 'quality', textured: q.parameters?.generation_type !== 'model_only' }) });
}

/**
 * Whether a Hi3D file link still opens. Hi3D signs each link once, when the job finishes, and hands the same link back
 * afterwards (get_task and get_task_outputs both returned a link that answered 403 "expired" on 7 Dec 2026, for a model
 * made the day before). Only a plain refusal counts as gone: if the check itself cannot run, the link is kept.
 */
async function linkOpens(url) {
  try { const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(4000) }); return ![401, 403, 404, 410].includes(r.status); }
  catch { return true; }
}
const EXPIRED = 'Hi3D no longer serves the file for this job: its download link has expired, and Hi3D gives out no new one. The model itself is still in your Hi3D account.';

/** A job's state, in the shape the page already reads. The model file is Hi3D's smaller preview copy when there is one. */
export async function task(req, { task_id }) {
  if (!task_id) throw new HttpError(400, 'task_id is required.');
  const d = await tool(req, 'get_task', { task_id });
  const done = d.status === 'succeeded' || d.status === 'failed' || d.status === 'canceled';
  // A picture job: the file is the picture itself.
  if (d.task_type === 'image2d') {
    const img = (d.assets || []).find(a => /^(PNG|JPE?G|WEBP)$/i.test(a.format || ''))?.url ?? d.preview_url ?? null;
    return { kind: 'picture', task_id, state: d.status === 'succeeded' ? 'success' : d.status === 'failed' ? 'failed' : `${d.stage || d.status}${d.progress != null ? ` ${d.progress}%` : ''}`,
      url: d.status === 'succeeded' ? img : null, cover_url: null, credits_consumed: d.actual_points ?? null, done, model_page: null, message: d.error?.message ?? null, account: 'yours' };
  }
  const glbs = (d.assets || []).filter(a => a.format === 'GLB');
  const link = d.status === 'succeeded' ? (glbs.find(a => a.url.includes('/preview/')) ?? glbs[0])?.url ?? null : null;
  const expired = !!link && !(await linkOpens(link));
  const url = expired ? null : link;
  return { kind: 'generate', task_id, state: d.status === 'succeeded' ? 'success' : d.status === 'failed' ? 'failed' : `${d.stage || d.status}${d.progress != null ? ` ${d.progress}%` : ''}`,
    url, cover_url: d.preview_url ?? null, credits_consumed: d.actual_points ?? null, done, model_page: d.model_page_url ?? null, message: expired ? EXPIRED : d.error?.message ?? null, expired, account: 'yours' };
}

/** What the signed-in user has made with Hi3D, newest first. It is read from Hi3D each time; Kitar3D keeps no copy. */
export async function history(req) {
  const d = await tool(req, 'list_tasks', { limit: 20 });
  const kinds = { model3d: '3D model', image2d: 'Picture' };
  return { items: (Array.isArray(d.tasks) ? d.tasks : []).map(t => ({ task_id: String(t.task_id), kind: kinds[t.task_type] ?? String(t.task_type ?? 'job'), status: String(t.status ?? ''), created_at: t.created_at ?? null, model_page: t.model_page_url ?? null, can_view: t.task_type === 'model3d' && t.status === 'succeeded' })) };
}
