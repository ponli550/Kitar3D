// Runs the e-waste test set through the real identification step and reports where the answer differs from what is expected.
// Each line of items.jsonl is a description and the parts file it should match, or null when Kitar3D has no file for that device.
// Run from backend/:  node --env-file-if-exists=.env eval/run.mjs
// It calls the AI service once per line, so it spends quota. Nothing here runs in `npm test`.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { analyze } from '../src/pipeline.js';
import { llmMode } from '../src/llm.js';

const lines = readFileSync(path.join(import.meta.dirname, 'items.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
if (llmMode() !== 'ilmu') { console.log('No AI key set: the stand-in AI would be tested, not the real one. Stopping.'); process.exit(2); }
let pass = 0; const wrong = [];
for (const item of lines) {
  let got, name;
  try { const a = await analyze({ text: item.text }); got = a.model_id; name = a.item.category; } catch (e) { got = `error: ${e.message}`; name = '-'; }
  const ok = got === item.expect;
  if (ok) pass++; else wrong.push({ ...item, got, name });
  console.log(`${ok ? 'ok  ' : 'MISS'}  ${String(item.expect).padEnd(15)} got ${String(got).padEnd(15)} "${name}"  <- ${item.text}`);
}
console.log(`\n${pass} of ${lines.length} as expected.`);
const wronglyFiled = wrong.filter(w => w.expect === null && typeof w.got === 'string' && !w.got.startsWith('error'));
if (wronglyFiled.length) console.log(`${wronglyFiled.length} unlisted device(s) were filed under a listed one. That is the dangerous kind of miss: the owner would be shown another device's numbers.`);
process.exit(wrong.length ? 1 : 0);
