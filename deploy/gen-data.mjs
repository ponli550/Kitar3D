// Workers have no project folder on disk, so the backend's data files are packed into one module at build time.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..', 'backend', 'data');
const files = {};
const walk = dir => {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name !== 'feedback.jsonl') files[path.relative(root, full).split(path.sep).join('/')] = readFileSync(full, 'utf8');
  }
};
walk(root);
writeFileSync(path.join(import.meta.dirname, 'src', 'data.gen.js'), `export const files = ${JSON.stringify(files)};\n`);
console.log(`packed ${Object.keys(files).length} data files`);
