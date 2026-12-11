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
    title: readStringField(maintBlock, 'title', 'Site is being reworked'),
    message: readStringField(
      maintBlock,
      'message',
      'Sorry for the disappointing visit. I am reworking things behind the scenes and will be back shortly.',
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

function renderOopsHtml({ siteName, title, message, eta }) {
  const safeSiteName = escapeHtml(siteName);
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeEta = eta.trim() ? escapeHtml(eta.trim()) : '';

  return `<!doctype html>
<html lang="en" dir="ltr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="#1a1313" />
    <meta name="color-scheme" content="dark" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="preload" href="/_fonts/google-sans-flex.woff2" as="font" type="font/woff2" crossorigin />
    <title>Oops · ${safeTitle} | ${safeSiteName}</title>
    <script>
      if (location.pathname !== '/oops/' && location.pathname !== '/oops') {
        try {
          history.replaceState(null, '', '/oops/');
        } catch {}
      }
    </script>
    <style>
      @font-face {
        font-family: 'Google Sans Flex';
        src: url('/_fonts/google-sans-flex.woff2') format('woff2-variations');
        font-weight: 100 1000;
        font-stretch: 25% 151%;
        font-display: swap;
      }

      :root {
        color-scheme: dark;
        --bg: #1a1313;
        --surface-low: #211a1a;
        --surface: #261f1f;
        --surface-high: #2f2828;
        --surface-highest: #3a3333;
        --on-surface: #eae0e0;
        --on-surface-variant: #d5c2c2;
        --outline-variant: #524343;
        --primary: #e37e81;
        --on-primary: #430811;
        --primary-container: #691f27;
        --on-primary-container: #fedad9;
        --secondary: #e7bdb6;
        --secondary-container: #543631;
        --on-secondary-container: #fbd4cd;
        --tertiary-container: #574429;
        --on-tertiary-container: #f9dfa9;
        --shape-l: 16px;
        --shape-xl: 28px;
        --shape-xxl: 48px;
        --shape-full: 9999px;
        --spring-fast: 320ms cubic-bezier(0.2, 0.9, 0.25, 1);
        --spring-effects: 220ms cubic-bezier(0.2, 0, 0, 1);
      }

      *,
      *::before,
      *::after {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        min-height: 100dvh;
      }

      body {
        background-color: var(--bg);
        color: var(--on-surface);
        font-family: 'Google Sans Flex', system-ui, -apple-system, sans-serif;
        line-height: 1.5;
        -webkit-font-smoothing: antialiased;
        display: flex;
        flex-direction: column;
        overflow-x: clip;
      }

      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: min(100%, 72rem);
        margin-inline: auto;
        padding: 18px clamp(16px, 4vw, 40px);
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-weight: 700;
        font-size: 1.15rem;
        letter-spacing: -0.015em;
        color: var(--on-surface);
      }

      .brand-mark {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: var(--surface-high);
        overflow: hidden;
      }

      .brand-mark img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }

      .route-chip {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 7px 14px;
        border-radius: var(--shape-full);
        background: var(--surface);
        color: var(--on-surface-variant);
        font-size: 0.875rem;
        font-weight: 600;
      }

      .route-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--primary);
      }

      main {
        flex: 1;
        display: grid;
        align-content: center;
        gap: clamp(16px, 2.4vw, 24px);
        width: min(100%, 72rem);
        margin-inline: auto;
        padding: clamp(12px, 3vw, 28px) clamp(16px, 4vw, 40px) clamp(32px, 5vw, 56px);
      }

      .hero {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        display: grid;
        gap: 20px;
        padding: clamp(28px, 5vw, 56px);
        border-radius: var(--shape-xxl);
        background-color: var(--primary-container);
        color: var(--on-primary-container);
        animation: vf-rise 440ms cubic-bezier(0.2, 0.9, 0.25, 1) both;
      }

      .hero-decor {
        position: absolute;
        z-index: -1;
        inset-block-start: -38%;
        inset-inline-end: -10%;
        width: clamp(18rem, 38vw, 32rem);
        aspect-ratio: 1;
        color: var(--primary);
        opacity: 0.22;
        pointer-events: none;
        animation: vf-spin 42s linear infinite;
        will-change: transform;
      }

      .hero-top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 16px;
      }

      .emblem {
        position: relative;
        display: grid;
        place-items: center;
        width: 80px;
        height: 80px;
        flex-shrink: 0;
        color: var(--on-primary);
      }

      .emblem-bg {
        position: absolute;
        inset: 0;
        color: var(--primary);
        animation: vf-spin 22s linear infinite;
        will-change: transform;
      }

      .emblem-glyph {
        position: relative;
        z-index: 1;
        width: 34px;
        height: 34px;
      }

      .oops-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        border-radius: var(--shape-full);
        background: rgba(26, 19, 19, 0.34);
        color: var(--on-primary-container);
        font-size: 0.875rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      h1 {
        margin: 0;
        font-size: clamp(2.4rem, 1.5rem + 3.8vw, 4.4rem);
        font-weight: 750;
        font-stretch: 108%;
        line-height: 0.98;
        letter-spacing: -0.025em;
        text-wrap: balance;
      }

      .lede {
        margin: 0;
        max-width: 54ch;
        font-size: clamp(1.05rem, 0.95rem + 0.45vw, 1.25rem);
        line-height: 1.5;
        opacity: 0.94;
      }

      .eta {
        justify-self: start;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 16px;
        border-radius: var(--shape-full);
        background: var(--tertiary-container);
        color: var(--on-tertiary-container);
        font-size: 0.9rem;
        font-weight: 600;
      }

      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
        gap: 16px;
        animation: vf-rise 480ms 70ms cubic-bezier(0.2, 0.9, 0.25, 1) both;
      }

      .card {
        display: grid;
        align-content: space-between;
        gap: 18px;
        padding: clamp(22px, 3vw, 28px);
        border-radius: var(--shape-xl);
        background-color: var(--surface-low);
      }

      .card-copy {
        display: grid;
        gap: 6px;
      }

      .card h2 {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 680;
        letter-spacing: -0.01em;
        color: var(--on-surface);
      }

      .card p {
        margin: 0;
        font-size: 0.95rem;
        color: var(--on-surface-variant);
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 48px;
        padding: 0 22px;
        border: 0;
        border-radius: var(--shape-full);
        font: 600 0.9375rem/1 'Google Sans Flex', system-ui, sans-serif;
        text-decoration: none;
        cursor: pointer;
        transition:
          transform var(--spring-fast),
          background-color var(--spring-effects),
          opacity var(--spring-effects);
      }

      .btn:active {
        transform: scale(0.96);
      }

      .btn-filled {
        background: var(--primary);
        color: var(--on-primary);
      }

      .btn-filled:hover {
        opacity: 0.92;
      }

      .btn-tonal {
        background: var(--secondary-container);
        color: var(--on-secondary-container);
      }

      .btn-tonal:hover {
        background: var(--surface-highest);
      }

      .btn-surface {
        background: var(--surface-high);
        color: var(--on-surface);
      }

      .btn-surface:hover {
        background: var(--surface-highest);
      }

      footer {
        width: min(100%, 72rem);
        margin-inline: auto;
        padding: 16px clamp(16px, 4vw, 40px) 28px;
        color: var(--on-surface-variant);
        font-size: 0.875rem;
        opacity: 0.8;
      }

      @keyframes vf-spin {
        to {
          transform: rotate(360deg);
        }
      }

      @keyframes vf-rise {
        from {
          opacity: 0;
          transform: translate3d(0, 18px, 0) scale(0.985);
        }
        to {
          opacity: 1;
          transform: translate3d(0, 0, 0) scale(1);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .hero,
        .cards,
        .hero-decor,
        .emblem-bg {
          animation: none;
        }
      }
    </style>
  </head>
  <body>
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">
          <img src="/favicon.svg" alt="" onerror="this.remove()" />
        </span>
        <span>${safeSiteName}</span>
      </div>
      <span class="route-chip">
        <span class="route-dot" aria-hidden="true"></span>
        <span>/oops</span>
      </span>
    </header>

    <main>
      <section class="hero" aria-labelledby="oops-title">
        <svg class="hero-decor" viewBox="0 0 100 100" aria-hidden="true">
          <path
            fill="currentColor"
            d="M50 3c5 0 8 6 13 7s10-3 14 1 0 10 3 14 10 3 11 8-6 8-6 13 6 9 5 14-8 6-10 11 1 10-3 14-10-1-14 2-4 10-9 10-8-6-13-6-9 6-14 5-6-8-11-10-10 1-14-3 1-10-2-14-10-4-10-9 6-8 6-13-6-9-5-14 8-6 10-11-1-10 3-14 10 1 14-2 4-10 9-10Z"
          />
        </svg>

        <div class="hero-top">
          <span class="emblem" aria-hidden="true">
            <svg class="emblem-bg" viewBox="0 0 100 100">
              <path
                fill="currentColor"
                d="M50 4c6 0 10 7 16 8s12-2 16 3-1 11 2 17 10 5 11 11-7 10-7 16 7 10 5 16-9 6-12 11 0 12-5 15-11-2-16 1-6 9-12 9-10-7-16-8-12 2-16-3 1-11-2-17-10-5-11-11 7-10 7-16-7-10-5-16 9-6 12-11 0-12 5-15 11 2 16-1 6-9 12-9Z"
              />
            </svg>
            <svg class="emblem-glyph" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm1 15h-2v-2h2Zm0-4h-2V7h2Z" />
            </svg>
          </span>
          <span class="oops-pill">Oops · Rework in progress</span>
        </div>

        <h1 id="oops-title">${safeTitle}</h1>
        <p class="lede">${safeMessage}</p>
        ${safeEta ? `<div class="eta">Expected back: ${safeEta}</div>` : ''}
      </section>

      <section class="cards" aria-label="Next steps">
        <article class="card">
          <div class="card-copy">
            <h2>Still looking for ROMs or kernels?</h2>
            <p>All Android builds, source trees, and release notes remain live on GitHub and Telegram while the site is being reworked.</p>
          </div>
          <div class="actions">
            <a class="btn btn-tonal" href="https://github.com/a12s-dev" rel="noopener">GitHub Releases</a>
            <a class="btn btn-surface" href="https://t.me/varifocal" rel="noopener">Telegram</a>
          </div>
        </article>

        <article class="card">
          <div class="card-copy">
            <h2>Back online soon</h2>
            <p>I am polishing pages, docs, and Material 3 Expressive details behind the scenes. Thanks for your patience.</p>
          </div>
          <div class="actions">
            <button type="button" class="btn btn-filled" onclick="location.href='/'">Try again</button>
          </div>
        </article>
      </section>
    </main>

    <footer>${safeSiteName} · Reworking the site, back shortly.</footer>
  </body>
</html>
`;
}

function buildMaintenanceOnly(config) {
  console.log('[build] Maintenance mode enabled - skipping Astro/Starlight compilation.');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.mkdirSync(path.join(distDir, 'oops'), { recursive: true });
  fs.mkdirSync(path.join(distDir, '_fonts'), { recursive: true });

  // Copy font & favicon so the standalone /oops page matches the site's exact M3E typography & brand mark
  const fontSrc = path.join(rootDir, 'src', 'assets', 'fonts', 'google-sans-flex.woff2');
  if (fs.existsSync(fontSrc)) {
    fs.copyFileSync(fontSrc, path.join(distDir, '_fonts', 'google-sans-flex.woff2'));
  }
  const faviconSrc = path.join(rootDir, 'public', 'favicon.svg');
  if (fs.existsSync(faviconSrc)) {
    fs.copyFileSync(faviconSrc, path.join(distDir, 'favicon.svg'));
  }

  // Preserve GitHub Pages static hints if present
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '');
  const wellKnownSrc = path.join(rootDir, 'public', '.well-known');
  if (fs.existsSync(wellKnownSrc)) {
    fs.cpSync(wellKnownSrc, path.join(distDir, '.well-known'), { recursive: true });
  }

  const html = renderOopsHtml(config);
  fs.writeFileSync(path.join(distDir, 'oops', 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
  fs.writeFileSync(path.join(distDir, '404.html'), html, 'utf8');
  console.log('[build] Wrote standalone Material 3 Expressive /oops screen to dist/oops/index.html, dist/index.html, and dist/404.html.');
}

const config = readMaintenanceConfig();

if (config.enabled) {
  buildMaintenanceOnly(config);
  process.exit(0);
}

const astroBin = path.join(rootDir, 'node_modules', '.bin', 'astro');
const result = spawnSync(astroBin, ['build'], {
  cwd: rootDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

if (result.status === 0) {
  // Normalize any stale Expressive Code stylesheet hash emitted during content-layer renderMarkdown()
  // so every build release notes page links to the actual emitted dist/_astro/ec.*.css bundle.
  const astroAssetsDir = path.join(distDir, '_astro');
  if (fs.existsSync(astroAssetsDir)) {
    const ecCss = fs.readdirSync(astroAssetsDir).find((f) => /^ec\.[a-z0-9]+\.css$/i.test(f));
    if (ecCss) {
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (entry.name.endsWith('.html')) {
            const html = fs.readFileSync(full, 'utf8');
            const fixed = html.replace(/\/_astro\/ec\.[a-z0-9]+\.css/gi, `/_astro/${ecCss}`);
            if (fixed !== html) fs.writeFileSync(full, fixed, 'utf8');
          }
        }
      };
      walk(distDir);
    }
  }
}

process.exit(result.status ?? 1);
