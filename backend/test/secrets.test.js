// Round trip of the secrets script in a throwaway folder: never touches the real .env.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, cpSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('secrets: encrypt then decrypt gives the same file; wrong key and tampering fail', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'kitar3d-sec-'));
  mkdirSync(path.join(dir, 'scripts')); mkdirSync(path.join(dir, 'secrets'));
  cpSync(new URL('../scripts/secrets.mjs', import.meta.url), path.join(dir, 'scripts/secrets.mjs'));
  const run = (...a) => spawnSync(process.execPath, [path.join(dir, 'scripts/secrets.mjs'), ...a], { encoding: 'utf8' });
  const env = 'ILMU_API_KEY=sk-not-a-real-key\nHI3D_SECRET_KEY=sk_fake\n';
  writeFileSync(path.join(dir, '.env'), env);

  assert.equal(run('keygen').status, 0);
  assert.notEqual(run('keygen').status, 0, 'keygen refuses to replace a key');
  assert.equal(run('encrypt').status, 0);
  const enc = readFileSync(path.join(dir, 'secrets/env.enc.json'), 'utf8');
  assert.ok(!enc.includes('sk-not-a-real-key') && !enc.includes('ILMU_API_KEY'));

  assert.notEqual(run('decrypt').status, 0, 'decrypt refuses to overwrite .env');
  rmSync(path.join(dir, '.env'));
  assert.equal(run('decrypt').status, 0);
  assert.equal(readFileSync(path.join(dir, '.env'), 'utf8'), env);

  // tampered file
  const j = JSON.parse(enc); j.data = Buffer.from('x' + Buffer.from(j.data, 'base64').toString('latin1').slice(1), 'latin1').toString('base64');
  writeFileSync(path.join(dir, 'secrets/env.enc.json'), JSON.stringify(j));
  assert.match(run('decrypt', '--force').stderr, /Could not decrypt/);

  // wrong key
  writeFileSync(path.join(dir, 'secrets/env.enc.json'), enc);
  const other = mkdtempSync(path.join(os.tmpdir(), 'kitar3d-sec2-'));
  mkdirSync(path.join(other, 'scripts')); mkdirSync(path.join(other, 'secrets'));
  cpSync(path.join(dir, 'scripts/secrets.mjs'), path.join(other, 'scripts/secrets.mjs'));
  execFileSync(process.execPath, [path.join(other, 'scripts/secrets.mjs'), 'keygen']);
  cpSync(path.join(other, 'kitar3d-team.key'), path.join(dir, 'kitar3d-team.key'));
  assert.match(run('decrypt', '--force').stderr, /Could not decrypt/);
  rmSync(dir, { recursive: true }); rmSync(other, { recursive: true });
});
