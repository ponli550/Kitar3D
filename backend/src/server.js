// HTTP layer only. Run with: node --env-file-if-exists=.env src/server.js
import http from 'node:http';
import { analyze, runAspect, feedback, designCheck, worthWhatIf, HttpError } from './pipeline.js';
import { llmMode, llmUsageReport } from './llm.js';
import { listModels, getModel } from './library.js';
import * as hi3d from './hi3d.js';
import * as own from './hi3d-mcp.js';
import { fleet } from './fleet.js';
import { startAgent, replyAgent } from './agent.js';
import { inventoryDefaults, startUpcycle, replyUpcycle, reviseUpcycle, getUpcycle } from './upcycle.js';
import { startConcept, reviseConcept, getConcept } from './concept.js';
import { imageInfo } from './image.js';
import { ideasFor, ideaPictureRequest } from './ideas.js';
import { combine, improveCombined, pictureRequest } from './combine.js';
import { getSession } from './pipeline.js';

const PORT = Number(process.env.PORT) || 8787;
const MAX_BODY = 12 * 1024 * 1024; // room for one phone photo as base64

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, 'Body too large.')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'Body is not valid JSON.')); }
    });
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': process.env.CORS_ORIGIN || '*',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
  });
  res.end(JSON.stringify(body));
}

export const server = http.createServer(async (req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'OPTIONS') return send(res, 204, {});
    if (req.method === 'GET' && pathname === '/api/health') return send(res, 200, { ok: true, llm: llmMode(), hi3d: hi3d.hi3dConfigured(), image: imageInfo(), models: listModels() });
    if (req.method === 'GET' && pathname.startsWith('/api/models/')) {
      const m = getModel(decodeURIComponent(pathname.slice('/api/models/'.length)));
      return m ? send(res, 200, m) : send(res, 404, { error: 'No such model.' });
    }
    if (req.method === 'POST' && pathname === '/api/analyze') return send(res, 200, await analyze(await readJson(req)));
    if (req.method === 'POST' && pathname.startsWith('/api/aspect/')) return send(res, 200, await runAspect(pathname.slice('/api/aspect/'.length), await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/fleet') return send(res, 200, fleet(await readJson(req)));
    // Diagnosis agent loop: the model picks the next tool; every step is in the trace.
    if (req.method === 'POST' && pathname === '/api/agent/start') return send(res, 200, await startAgent(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/agent/reply') return send(res, 200, await replyAgent(await readJson(req)));
    // Upcycle agent: inventory and preferences in, a checked design JSON out, revised on request.
    if (req.method === 'GET' && pathname === '/api/upcycle/inventory') return send(res, 200, inventoryDefaults());
    if (req.method === 'POST' && pathname === '/api/upcycle/start') return send(res, 200, await startUpcycle(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/upcycle/reply') return send(res, 200, await replyUpcycle(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/upcycle/revise') return send(res, 200, await reviseUpcycle(await readJson(req)));
    if (req.method === 'GET' && pathname.startsWith('/api/upcycle/')) return send(res, 200, getUpcycle(decodeURIComponent(pathname.slice('/api/upcycle/'.length))));
    if (req.method === 'POST' && pathname === '/api/design/check') return send(res, 200, designCheck(await readJson(req)));
    // Several photos, one idea: code decides which items may be used, the AI joins them, code checks each idea. Nothing is stored.
    if (req.method === 'POST' && pathname === '/api/combine') return send(res, 200, await combine(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/combine/improve') return send(res, 200, await improveCombined(await readJson(req)));
    // Making a chosen idea, with the user's own Hi3D account: a concept picture from words written by code, then a 3D model from that picture.
    // "Make this one" for a single-item idea: the picture; the model then comes from /api/combine/model.
    if (req.method === 'POST' && pathname === '/api/ideas/picture') { const b = await readJson(req); const p = ideaPictureRequest(typeof b.session_id === 'string' ? getSession(b.session_id) : null, b.idea); return send(res, 200, { ...(await own.picture(req, { prompt: p.prompt, approve_credits: b.approve_credits })), prompt: p.prompt }); }
    if (req.method === 'POST' && pathname === '/api/combine/picture') { const b = await readJson(req); const p = pictureRequest(b); return send(res, 200, { ...(await own.picture(req, { prompt: p.prompt, approve_credits: b.approve_credits })), prompt: p.prompt }); }
    if (req.method === 'POST' && pathname === '/api/combine/model') return send(res, 200, await own.modelFromPicture(req, await readJson(req)));
    // Upcycle ideas for an item with no parts file: the AI invents, code drops anything that opens or powers the device.
    if (req.method === 'POST' && pathname === '/api/ideas') { const b = await readJson(req); return send(res, 200, await ideasFor(typeof b.session_id === 'string' ? getSession(b.session_id) : null)); }
    if (req.method === 'POST' && pathname === '/api/worth/whatif') return send(res, 200, worthWhatIf(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/feedback') return send(res, 200, feedback(await readJson(req)));
    // Upcycle concept image: a checked design in, a picture out; typed changes go back to the agent.
    if (req.method === 'POST' && pathname === '/api/concept') return send(res, 200, await startConcept(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/concept/revise') return send(res, 200, await reviseConcept(await readJson(req)));
    if (req.method === 'GET' && pathname === '/api/concept') return send(res, 200, getConcept({ concept_id: searchParams.get('concept_id'), version: searchParams.get('version') ?? undefined }));
    // Hi3D: a user turns their own photo into a 3D model, or splits a model into parts.
    if (req.method === 'GET' && pathname === '/api/llm/usage') return send(res, 200, llmUsageReport());
    if (req.method === 'GET' && pathname === '/api/hi3d/usage') return send(res, 200, hi3d.usage());
    // The user's own Hi3D account: sign-in at Hi3D, then jobs are paid from their credits, not the project's.
    if (req.method === 'GET' && pathname === '/api/hi3d/connect') { const go = await own.connectStart(req); res.writeHead(302, { location: go.location, 'set-cookie': go.cookie, 'cache-control': 'no-store' }); return res.end(''); }
    if (req.method === 'GET' && pathname === '/api/hi3d/connect/callback') { const go = await own.connectFinish(req, Object.fromEntries(searchParams)).catch(e => ({ location: `/#/settings?hi3d=${encodeURIComponent(e.message)}` })); res.writeHead(302, { location: go.location, 'cache-control': 'no-store' }); return res.end(''); }
    if (req.method === 'GET' && pathname === '/api/hi3d/connect/status') return send(res, 200, await own.status(req));
    if (req.method === 'GET' && pathname === '/api/hi3d/connect/history') return send(res, 200, await own.history(req));
    if (req.method === 'POST' && pathname === '/api/hi3d/connect/disconnect') return send(res, 200, own.disconnect(req));
    // A signed-in browser uses its own account for the three calls below; anyone else uses the server's keys.
    const mine = own.isConnected(req);
    if (req.method === 'GET' && pathname === '/api/hi3d/balance') return send(res, 200, mine ? await own.balance(req) : await hi3d.balance());
    if (req.method === 'GET' && pathname === '/api/hi3d/task') return send(res, 200, mine ? await own.task(req, Object.fromEntries(searchParams)) : await hi3d.task(Object.fromEntries(searchParams)));
    if (req.method === 'POST' && pathname === '/api/hi3d/generate') return send(res, 200, mine ? await own.generate(req, await readJson(req)) : await hi3d.generate(await readJson(req)));
    if (req.method === 'POST' && pathname === '/api/hi3d/split') return send(res, 200, await hi3d.split(await readJson(req)));
    send(res, 404, { error: 'Not found.' });
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message });
    console.error(e);
    send(res, 502, { error: 'An outside service failed. Try again.' });
  }
});

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  server.listen(PORT, () => console.log(`Kitar3D backend on http://localhost:${PORT} (AI: ${llmMode()})`));
}
