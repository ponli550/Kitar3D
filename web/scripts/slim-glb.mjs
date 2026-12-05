// Makes a web-sized copy of the Hi3D GLB: fewer triangles (meshopt simplifier bundled with three), same textures passed in as files.
import { readFileSync, writeFileSync } from 'node:fs';
const [, , libPath, src, out, targetTris, texA, texB] = process.argv;
const { MeshoptSimplifier } = await import(libPath);
await MeshoptSimplifier.ready;
const buf = readFileSync(src);
const jl = buf.readUInt32LE(12); const j = JSON.parse(buf.subarray(20, 20 + jl).toString());
const bin = buf.subarray(20 + jl + 8);
const view = i => { const v = j.bufferViews[i]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
const copy = (b, T) => new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
const idx = copy(view(0), Uint32Array), pos = copy(view(1), Float32Array), uv = copy(view(4), Float32Array);
if (texA === 'dump') { writeFileSync(out + '/a.jpg', view(2)); writeFileSync(out + '/b.jpg', view(3)); process.exit(0); }
const target = Number(targetTris) * 3;
const [ni, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, uv, 2, [0.5, 0.5], null, target, 0.02, []);
// keep only the vertices still in use
const map = new Int32Array(pos.length / 3).fill(-1); let n = 0;
for (const i of ni) if (map[i] < 0) map[i] = n++;
const P = new Float32Array(n * 3), U = new Float32Array(n * 2), I = new Uint32Array(ni.length);
for (let o = 0; o < map.length; o++) { const k = map[o]; if (k < 0) continue; P.set(pos.subarray(o * 3, o * 3 + 3), k * 3); U.set(uv.subarray(o * 2, o * 2 + 2), k * 2); }
ni.forEach((v, k) => { I[k] = map[v]; });
const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
for (let k = 0; k < P.length; k++) { const a = k % 3; if (P[k] < min[a]) min[a] = P[k]; if (P[k] > max[a]) max[a] = P[k]; }
const parts = [Buffer.from(I.buffer), Buffer.from(P.buffer), Buffer.from(U.buffer), readFileSync(texA), readFileSync(texB)];
let off = 0; const views = []; const chunks = [];
for (const p of parts) { views.push({ buffer: 0, byteOffset: off, byteLength: p.length }); const pad = (4 - (p.length % 4)) % 4; chunks.push(p, Buffer.alloc(pad)); off += p.length + pad; }
views[0].target = 34963; views[1].target = 34962; views[2].target = 34962;
const mime = f => (f.endsWith('.webp') ? 'image/webp' : 'image/jpeg');
const g = { asset: { version: '2.0', generator: 'Hi3D v3.0 model, triangle count reduced for the web' }, scene: 0, scenes: j.scenes, nodes: j.nodes,
  meshes: [{ name: 'geometry_0', primitives: [{ attributes: { POSITION: 1, TEXCOORD_0: 2 }, indices: 0, mode: 4, material: 0 }] }],
  materials: j.materials, textures: j.textures, samplers: j.samplers,
  images: [{ bufferView: 3, mimeType: mime(texA) }, { bufferView: 4, mimeType: mime(texB) }],
  accessors: [{ bufferView: 0, componentType: 5125, type: 'SCALAR', count: I.length }, { bufferView: 1, componentType: 5126, type: 'VEC3', count: n, min, max }, { bufferView: 2, componentType: 5126, type: 'VEC2', count: n }],
  bufferViews: views, buffers: [{ byteLength: off }] };
let js = Buffer.from(JSON.stringify(g)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const body = Buffer.concat(chunks); const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
writeFileSync(out, Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(body.length, 0x004e4942), body]));
console.log({ triangles: I.length / 3, vertices: n, error: err, bytes: 28 + js.length + body.length });
