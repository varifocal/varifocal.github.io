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
    name: 'LineageOS 24.0 Early Test',
    romName: 'LineageOS',
    androidVersion: 'Android 17',
    description: 'Internal bring-up test build for verifying camera HAL3, audio routing, and SELinux denials on Galaxy A12 (a12s).',
    fileHostname: 'Pixeldrain',
    fileLink: 'https://pixeldrain.com/u/example-a12s-los24-test',
    guidePath: '/docs/a12s/install-lineageos/',
  },
  {
    device: 'm12s',
    category: 'roms',
    name: 'Project Infinity X 4.2 Test',
    romName: 'Project Infinity X',
    androidVersion: 'Android 17',
    description: 'Pre-release 90 Hz display and RIL test build for Galaxy M12 (m12s).',
    fileHostname: 'ServerHive',
    fileLink: 'https://serverhive.dev/artifacts/m12s-infinityx-4.2-test.zip',
    guidePath: '/docs/m12s/install-lineageos/',
  },
  {
    device: 'a13',
    category: 'roms',
    name: 'crDroid 13.1 Bring-up Test',
    romName: 'crDroid',
    androidVersion: 'Android 17',
    description: 'Initial Exynos 850 bring-up test archive for Galaxy A13 (SM-A135F/M).',
    fileHostname: 'Google Drive',
    fileLink: 'https://drive.google.com/file/d/example-a13-crdroid-test/view',
    guidePath: '/docs/a13/install-lineageos/',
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
