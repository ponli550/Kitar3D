// Stands in for node:fs on the Worker. Reads come from the packed data files; writes stay in memory.
import { files } from './data.gen.js';

const key = p => { const s = String(p).split('\\').join('/'); const i = s.lastIndexOf('/data/'); return i < 0 ? s : s.slice(i + 6); };
const missing = p => Object.assign(new Error(`ENOENT: no such file, ${p}`), { code: 'ENOENT' });

export function readFileSync(p) { const k = key(p); if (!(k in files)) throw missing(p); return files[k]; }
export function existsSync(p) { return key(p) in files; }
export function appendFileSync(p, data) { const k = key(p); files[k] = (files[k] ?? '') + String(data); }
export function readdirSync(p) {
  const dir = key(p).replace(/\/$/, '') + '/';
  return [...new Set(Object.keys(files).filter(k => k.startsWith(dir)).map(k => k.slice(dir.length).split('/')[0]))];
}
export default { readFileSync, existsSync, appendFileSync, readdirSync };
