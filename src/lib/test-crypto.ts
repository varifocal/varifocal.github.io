// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';

export interface EncryptedBlob {
  v: 1;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

const ITERATIONS = 100_000;

/**
 * Encrypts a UTF-8 JSON/HTML payload with AES-256-GCM using a key derived from
 * password via PBKDF2-SHA256. The browser decrypts it with Web Crypto API.
 */
export function encryptTestPayload(plaintext: string, password: string): EncryptedBlob {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Web Crypto AES-GCM expects ciphertext || 16-byte authTag concatenated.
  const combined = Buffer.concat([enc, tag]);

  return {
    v: 1,
    iter: ITERATIONS,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    ct: combined.toString('base64'),
  };
}

export function testBuildPassword(): string {
  return process.env.TEST_BUILD_PASSWORD || 'varied-focal';
}
