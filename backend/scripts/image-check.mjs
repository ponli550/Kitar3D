// Answers issue #7's open question: can our keys make images, and with which model?
//
//   node --env-file-if-exists=.env scripts/image-check.mjs             lists models, sends nothing that costs
//   node --env-file-if-exists=.env scripts/image-check.mjs --generate  also makes one test picture (may cost money)
//
// It lists the models the configured service offers (by default ILMU, the same
// base URL and key the backend uses) and marks names that look like image models.
// With --generate it sends one picture request to IMAGE_MODEL and saves the result
// as image-check.png, so you can see what the service draws.
import { writeFileSync } from 'node:fs';
import { makeImage, imageInfo } from '../src/image.js';

const base = (process.env.IMAGE_BASE_URL || process.env.ILMU_BASE_URL || 'https://api.ilmu.ai/v1').replace(/\/$/, '');
const key = process.env.IMAGE_API_KEY || process.env.ILMU_API_KEY || '';
if (!key) { console.log('No key: set ILMU_API_KEY (or IMAGE_API_KEY) in .env first.'); process.exit(1); }

console.log(`Service: ${base}`);
try {
  const res = await fetch(`${base}/models`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
  const body = await res.json().catch(() => ({}));
  const ids = (body.data || []).map(m => m.id);
  if (!res.ok) console.log(`GET /models answered ${res.status}.`);
  else {
    console.log(`Models (${ids.length}):`);
    for (const id of ids) console.log(`  ${/image|img|diffusion|flux|sd|dall|draw|paint|art/i.test(id) ? '* ' : '  '}${id}`);
    console.log('* = the name looks like an image model. A name alone does not prove it; run with --generate.');
  }
} catch (e) { console.log(`GET /models failed: ${e.message}`); }

const info = imageInfo();
if (!process.argv.includes('--generate')) {
  console.log(info.configured ? `\nIMAGE_MODEL=${info.model}. Add --generate to make one test picture.` : '\nIMAGE_MODEL is empty: set it to a model name from the list, then add --generate.');
  process.exit(0);
}
if (!info.configured) { console.log('\nSet IMAGE_MODEL first.'); process.exit(1); }
console.log(`\nMaking one picture with ${info.model} ...`);
const out = await makeImage('One handmade upcycled object: a hanging planter made from the metal wire front guard of an old standing fan and a plastic jar, tied with string. Realistic photo, rough handmade finish, plain light background.');
if (!out.ok) { console.log(`No picture: ${out.state}. ${out.message}`); process.exit(1); }
writeFileSync('image-check.png', Buffer.from(out.base64, 'base64'));
console.log(`OK: ${out.mime} in ${out.ms} ms, saved as image-check.png. Keep IMAGE_MODEL=${info.model} in .env.`);
