#!/usr/bin/env node
// Keeps the team's API keys (.env) in the repository in encrypted form.
//
//   node scripts/secrets.mjs keygen     make a key pair (once, by the team lead)
//   node scripts/secrets.mjs encrypt    .env -> secrets/env.enc.json  (needs only the public key)
//   node scripts/secrets.mjs decrypt    secrets/env.enc.json -> .env  (needs the private key file)
//
// How: ML-KEM-1024 (FIPS 203, post-quantum) agrees a one-time secret with the
// public key; HKDF-SHA256 turns it into an AES-256-GCM key that encrypts the file.
// The private key file is the only thing that can decrypt. Never commit it.
import { generateKeyPairSync, encapsulate, decapsulate, createPublicKey, createPrivateKey, hkdfSync, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = path.join(ROOT, '.env');
const ENC = path.join(ROOT, 'secrets', 'env.enc.json');
const PUB = path.join(ROOT, 'secrets', 'team.pub.pem');
const KEY = process.env.KITAR3D_KEY_FILE || path.join(ROOT, 'kitar3d-team.key');
const KEM = 'ml-kem-1024';
const INFO = 'kitar3d-env-v1';
const force = process.argv.includes('--force');

const die = msg => { console.error(msg); process.exit(1); };
const aesKey = (shared, salt) => Buffer.from(hkdfSync('sha256', shared, salt, INFO, 32));

const commands = {
  keygen() {
    if ((existsSync(KEY) || existsSync(PUB)) && !force) die('A key already exists. Replacing it makes the current encrypted file unreadable. Use --force if you mean it.');
    const { publicKey, privateKey } = generateKeyPairSync(KEM);
    writeFileSync(PUB, publicKey.export({ type: 'spki', format: 'pem' }));
    writeFileSync(KEY, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
    console.log(`Public key  (commit it):        ${PUB}\nPrivate key (give to members, never commit): ${KEY}`);
  },
  encrypt() {
    if (!existsSync(ENV)) die(`No ${ENV} to encrypt.`);
    if (!existsSync(PUB)) die('No public key. Run keygen first.');
    const { sharedKey, ciphertext } = encapsulate(createPublicKey(readFileSync(PUB)));
    const salt = randomBytes(32), iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', aesKey(sharedKey, salt), iv);
    cipher.setAAD(Buffer.from(INFO));
    const data = Buffer.concat([cipher.update(readFileSync(ENV)), cipher.final()]);
    const b64 = b => b.toString('base64');
    writeFileSync(ENC, JSON.stringify({ v: 1, kem: KEM, cipher: 'aes-256-gcm', kdf: 'hkdf-sha256',
      kem_ciphertext: b64(ciphertext), salt: b64(salt), iv: b64(iv), tag: b64(cipher.getAuthTag()), data: b64(data) }, null, 2) + '\n');
    console.log(`Encrypted ${ENV} -> ${ENC}`);
  },
  decrypt() {
    if (!existsSync(ENC)) die(`No ${ENC}.`);
    if (!existsSync(KEY)) die(`No private key at ${KEY}. Ask the team lead for kitar3d-team.key, or set KITAR3D_KEY_FILE.`);
    if (existsSync(ENV) && !force) die(`${ENV} already exists. Use --force to overwrite it.`);
    const f = JSON.parse(readFileSync(ENC, 'utf8'));
    if (f.v !== 1 || f.kem !== KEM) die('Unknown encrypted file format.');
    const un = s => Buffer.from(s, 'base64');
    let plain;
    try {
      const shared = decapsulate(createPrivateKey(readFileSync(KEY)), un(f.kem_ciphertext));
      const d = createDecipheriv('aes-256-gcm', aesKey(shared, un(f.salt)), un(f.iv));
      d.setAAD(Buffer.from(INFO)); d.setAuthTag(un(f.tag));
      plain = Buffer.concat([d.update(un(f.data)), d.final()]);
    } catch { die('Could not decrypt: wrong key file, or the encrypted file was changed.'); }
    writeFileSync(ENV, plain, { mode: 0o600 });
    console.log(`Decrypted -> ${ENV}`);
  },
};

(commands[process.argv[2]] || (() => die('Usage: node scripts/secrets.mjs keygen | encrypt | decrypt [--force]')))();
