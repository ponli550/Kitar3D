// Kitar3D on Cloudflare Workers. The built web app is served as static files; every /api call goes to one
// Durable Object that runs the same backend code as `npm start`, so a conversation always reaches the instance
// that holds it. Sessions are also written to the object's storage, so they survive it being put to sleep.
import { DurableObject } from 'cloudflare:workers';
import { EventEmitter } from 'node:events';
import { Buffer } from 'node:buffer';
import { server } from '../../backend/src/server.js';
import { runs } from '../../backend/src/agent.js';
import { sessions as analyses } from '../../backend/src/pipeline.js';
import { sessions as upcycles } from '../../backend/src/upcycle.js';
import { concepts } from '../../backend/src/concept.js';
import { llmUsage } from '../../backend/src/llm.js';
import { connections, clients } from '../../backend/src/hi3d-mcp.js';

const handle = server.listeners('request')[0];
const STORES = { run: runs, analysis: analyses, upcycle: upcycles, concept: concepts, llm: llmUsage, own: connections, site: clients };

/** Runs the backend's own request handler on a Workers request. */
function callBackend(request, body) {
  return new Promise(resolve => {
    const url = new URL(request.url);
    const req = Object.assign(new EventEmitter(), { method: request.method, url: url.pathname + url.search, headers: Object.fromEntries(request.headers), destroy() {} });
    const res = {
      status: 200, headers: {},
      writeHead(status, headers) { this.status = status; this.headers = headers ?? {}; },
      end(text) { resolve(new Response(this.status === 204 ? null : text, { status: this.status, headers: this.headers })); },
    };
    handle(req, res);
    if (body.byteLength) req.emit('data', Buffer.from(body));
    req.emit('end');
  });
}

export class Backend extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.written = new Map();
    ctx.blockConcurrencyWhile(async () => {
      for (const [key, value] of await ctx.storage.list()) {
        const cut = key.indexOf(':');
        const store = STORES[key.slice(0, cut)];
        if (store && !store.has(key.slice(cut + 1))) { store.set(key.slice(cut + 1), value); this.written.set(key, JSON.stringify(value)); }
      }
    });
  }

  async fetch(request) {
    const response = await callBackend(request, await request.arrayBuffer());
    if (request.method === 'POST' || new URL(request.url).pathname.startsWith('/api/hi3d/connect')) await this.keep();
    return response;
  }

  /** Writes every session that changed. One too large for storage stays in memory only. */
  async keep() {
    for (const [name, store] of Object.entries(STORES)) {
      for (const [id, value] of store) {
        const key = `${name}:${id}`; const text = JSON.stringify(value);
        if (this.written.get(key) === text) continue;
        try { await this.ctx.storage.put(key, value); this.written.set(key, text); }
        catch (e) { console.warn(`session ${key} not stored: ${e.message}`); }
      }
    }
  }
}

export default {
  async fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    return env.BACKEND.get(env.BACKEND.idFromName('main')).fetch(request);
  },
};
