// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(rootDir, 'src', 'config', 'site.config.ts');
const distDir = path.join(rootDir, 'dist');

function readStringField(block, key, fallback) {
  const re = new RegExp(`${key}:\\s*(['"\`])((?:\\\\.|(?!\\1)[\\s\\S])*)\\1`);
  const match = block.match(re);
  if (!match) return fallback;
  return match[2].replace(/\\(['"`\\])/g, '$1');
}

function readMaintenanceConfig() {
  const source = fs.readFileSync(configPath, 'utf8');
  const siteMatch = source.match(/export const site\s*=\s*\{([\s\S]*?)\}\s*as const;/);
  const maintMatch = source.match(/export const maintenance\s*=\s*\{([\s\S]*?)\}\s*as const;/);
  const siteBlock = siteMatch ? siteMatch[1] : '';
  const maintBlock = maintMatch ? maintMatch[1] : '';

  const enabledMatch = maintBlock.match(/enabled:\s*(true|false)/);
  return {
    siteName: readStringField(siteBlock, 'name', 'Varifocal'),
    enabled: enabledMatch ? enabledMatch[1] === 'true' : false,
    title: readStringField(maintBlock, 'title', 'Site under maintenance'),
    message: readStringField(
      maintBlock,
      'message',
      'We are currently performing scheduled maintenance and will be back online shortly.',
    ),
    eta: readStringField(maintBlock, 'eta', ''),
  };
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderMaintenanceHtml({ siteName, title, message, eta }) {
  const safeSiteName = escapeHtml(siteName);
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeEta = eta.trim() ? escapeHtml(eta.trim()) : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="#1a1313" />
    <title>${safeTitle} · ${safeSiteName}</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #1a1313;
        --surface: #261f1f;
        --surface-high: #2f2828;
        --on-surface: #eae0e0;
        --on-surface-variant: #d5c2c2;
        --outline-variant: #524343;
        --primary: #e37e81;
        --on-primary: #430811;
        --primary-container: #691f27;
        --on-primary-container: #fedad9;
        --secondary-container: #543631;
        --on-secondary-container: #fbd4cd;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        min-height: 100%;
      }

      body {
        display: grid;
        place-items: center;
        padding: 24px;
        background-color: var(--bg);
        background-image:
          radial-gradient(60rem 40rem at 15% 10%, rgba(105, 31, 39, 0.34), transparent 60%),
          radial-gradient(50rem 36rem at 85% 90%, rgba(84, 54, 49, 0.28), transparent 60%);
        color: var(--on-surface);
        font-family:
          'Google Sans Flex',
          'Roboto Flex',
          system-ui,
          -apple-system,
          'Segoe UI',
          Roboto,
          sans-serif;
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
      }

      .card {
        width: min(100%, 34rem);
        padding: clamp(28px, 5vw, 44px);
        border-radius: 32px;
        background: var(--surface);
        border: 1px solid var(--outline-variant);
        box-shadow: 0 20px 56px rgba(0, 0, 0, 0.42);
        display: grid;
        gap: 20px;
        justify-items: start;
      }

      .badge-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 14px;
        width: 100%;
      }

      .emblem {
        position: relative;
        display: grid;
        place-items: center;
        width: 72px;
        height: 72px;
        flex-shrink: 0;
        color: var(--on-primary-container);
      }

      .emblem svg.shape {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        color: var(--primary-container);
      }

      .emblem svg.glyph {
        position: relative;
        width: 30px;
        height: 30px;
      }

      .pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 32px;
        padding: 0 14px;
        border-radius: 999px;
        background: var(--secondary-container);
        color: var(--on-secondary-container);
        font-size: 0.78rem;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }

      .pill .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: var(--primary);
      }

      .site-name {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--primary);
        letter-spacing: 0.01em;
      }

      h1 {
        margin: 0;
        font-size: clamp(1.75rem, 1.3rem + 1.8vw, 2.35rem);
        font-weight: 600;
        line-height: 1.15;
        letter-spacing: -0.02em;
        color: var(--on-surface);
      }

      p.message {
        margin: 0;
        font-size: 1.02rem;
        color: var(--on-surface-variant);
      }

      .eta {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
        padding: 8px 16px;
        border-radius: 16px;
        background: var(--surface-high);
        border: 1px solid var(--outline-variant);
        color: var(--on-surface);
        font-size: 0.9rem;
        font-weight: 500;
      }
    </style>
  </head>
  <body>
    <main class="card" role="main" aria-labelledby="maint-title">
      <div class="badge-row">
        <div class="emblem" aria-hidden="true">
          <svg class="shape" viewBox="0 0 100 100" fill="currentColor">
            <path
              d="M50 3C57.5 3 62.5 9.2 69.5 11.4C76.5 13.6 83.9 11.1 88.6 16.5C93.3 21.9 90.2 29.1 92.6 36.1C95 43.1 100 48.2 100 55.5C100 62.8 94.1 67.6 91.6 74.5C89.1 81.4 91.3 88.9 85.7 93.4C80.1 97.9 72.9 94.6 65.9 96.7C58.9 98.8 53.7 100 46.5 100C39.3 100 34.4 94.4 27.6 92C20.8 89.6 13.2 91.9 8.6 86.5C4 81.1 7.2 73.9 4.8 66.9C2.4 59.9 0 54.6 0 47.4C0 40.2 5.6 35.1 8.1 28.2C10.6 21.3 8.4 13.8 14 9.3C19.6 4.8 26.8 8.1 33.8 6C40.8 3.9 42.5 3 50 3Z"
            />
          </svg>
          <svg class="glyph" viewBox="0 0 24 24" fill="currentColor">
            <path
              d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"
            />
          </svg>
        </div>
        <span class="pill">
          <span class="dot" aria-hidden="true"></span>
          Maintenance
        </span>
      </div>
      <p class="site-name">${safeSiteName}</p>
      <h1 id="maint-title">${safeTitle}</h1>
      <p class="message">${safeMessage}</p>
      ${safeEta ? `<div class="eta">Estimated return: ${safeEta}</div>` : ''}
    </main>
  </body>
</html>
`;
}

const config = readMaintenanceConfig();

if (config.enabled) {
  console.log('[build] Maintenance mode enabled - skipping Astro/Starlight compilation.');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

  const wellKnownSrc = path.join(rootDir, 'public', '.well-known');
  if (fs.existsSync(wellKnownSrc)) {
    fs.cpSync(wellKnownSrc, path.join(distDir, '.well-known'), { recursive: true });
  }

  const html = renderMaintenanceHtml(config);
  fs.writeFileSync(path.join(distDir, 'index.html'), html);
  fs.writeFileSync(path.join(distDir, '404.html'), html);
  console.log('[build] Wrote standalone Material 3 maintenance screen to dist/index.html and dist/404.html.');
  process.exit(0);
}

const localAstro = path.join(
  rootDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'astro.cmd' : 'astro',
);
const cmd = fs.existsSync(localAstro) ? localAstro : 'npx';
const args = fs.existsSync(localAstro) ? ['build'] : ['astro', 'build'];
const res = spawnSync(cmd, args, { cwd: rootDir, stdio: 'inherit', env: process.env });
process.exit(res.status ?? 1);
