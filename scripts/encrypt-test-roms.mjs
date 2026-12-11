// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
/**
 * Encrypts a JSON array of test ROM entries into public/_internal/test-builds.enc.json
 * using PBKDF2-SHA256 + AES-256-GCM.
 *
 * Usage:
 *   TEST_BUILD_PASSWORD=varied-focal node scripts/encrypt-test-roms.mjs path/to/plain.json
 *   node scripts/encrypt-test-roms.mjs --init   # writes starter encrypted dataset
 */
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.join(rootDir, 'public', '_internal', 'test-builds.enc.json');
const password = process.env.TEST_BUILD_PASSWORD || 'varied-focal';
const ITERATIONS = 100_000;

const starterEntries = [
  {
    device: 'a12s',
    category: 'roms',
    name: 'LineageOS 24.0 (20261206 userdebug)',
    romName: 'LineageOS',
    androidVersion: 'Android 17',
    description:
      'Variant: userdebug · Type: release (cp2a) · 1.08 GB lineage-24.0-20261206-UNOFFICIAL-a12s.zip + boot, recovery, vbmeta, dtbo, system, super_empty. ZIP SHA256: 571be0400955dc182a7c493879164a5eb0625c1736b28d74be93408b0e10ae25',
    fileHostname: 'ServerHive',
    fileLink: 'https://artifacts.serverhive.in/?id=lineage-os-a12s-20261206-095155393616',
    guidePath: '/docs/a12s/install-lineageos/',
  },
  {
    device: 'm12s',
    category: 'roms',
    name: 'LineageOS 24.0 (20261206 userdebug)',
    romName: 'LineageOS',
    androidVersion: 'Android 17',
    description:
      'Variant: userdebug · Type: release (cp2a) · 1.09 GB lineage-24.0-20261206-UNOFFICIAL-m12.zip + boot, recovery.img.xz, vbmeta, dtbo, system, super_empty. ZIP SHA256: d60b2e8bad92c0f55484a9d953f76d5278e5c3c30022b1a133f13b82d5059d8d',
    fileHostname: 'ServerHive',
    fileLink: 'https://artifacts.serverhive.in/?id=lineage-os-m12-20261206-102335980018',
    guidePath: '/docs/m12s/install-lineageos/',
  },
];

function encryptJson(data, pwd) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = pbkdf2Sync(pwd, salt, ITERATIONS, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const plain = JSON.stringify(data);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    iter: ITERATIONS,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ct: Buffer.concat([enc, tag]).toString('base64'),
  };
}

const arg = process.argv[2];
let payload;
if (!arg || arg === '--init') {
  payload = starterEntries;
} else {
  payload = JSON.parse(fs.readFileSync(path.resolve(arg), 'utf8'));
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(encryptJson(payload, password), null, 2) + '\n', 'utf8');
console.log(`[encrypt-test-roms] Wrote ${Array.isArray(payload) ? payload.length : 1} encrypted entries to ${path.relative(rootDir, outPath)}`);
