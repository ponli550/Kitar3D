// The catalogue of kinds of e-waste Kitar3D can name without a parts file. It gives warnings, a yes or no on reusing the
// whole body, and an outline for drawings. It holds no masses and no prices, and its rows are not individually sourced.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const file = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'catalogue.json'), 'utf8'));
const words = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Every name and alias, longest first, so "crt television" wins over "television".
const KEYS = file.items.flatMap(it => [it.name, ...it.aliases].map(k => ({ key: words(k), it }))).filter(k => k.key).sort((a, b) => b.key.length - a.key.length);

export const catalogueSize = () => file.items.length;
export const catalogueBasis = () => file.basis;

/** The catalogue type for a name the AI or the owner gave, or null. A key must appear as whole words in the name. */
export function matchType(name) {
  const n = ` ${words(name)} `;
  if (n.trim() === '') return null;
  const hit = KEYS.find(k => n.includes(` ${k.key} `));
  if (!hit) return null;
  const { id, name: label, group, shape, hazards, reuse_whole } = hit.it;
  // A battery, mercury, a picture tube, refrigerant or a radioactive source rules out keeping it, whatever the row says.
  const never = hazards.some(h => file.never_keep.includes(h));
  return { id, name: label, group, shape, reuse_whole: reuse_whole && !never, hazards: hazards.map(h => ({ id: h, text: file.hazards[h] })) };
}
