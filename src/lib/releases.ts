// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { readdir, readFile } from 'node:fs/promises';
import type { Loader } from 'astro/loaders';

/**
 * Content loader that turns GitHub releases into build entries.
 *
 * Supports two kinds of release assets:
 *   1. Direct GitHub Release binaries (`lineage-*.zip`, `boot.img`, etc.).
 *   2. External mirror pointers named `<filename>.lnk` (e.g.
 *      `EvolutionX-17.0-20261201-a12s-12.4-Unofficial.zip.lnk`), `<filename>.url`,
 *      `<filename>.link`, or `external-<filename>`, containing a third-party URL
 *      such as `https://pixeldrain.com/u/LjeRMF8p`. The loader reads the URL
 *      from the pointer file, strips the pointer prefix/suffix from the displayed
 *      filename, detects the mirror host, and matches any SHA-256 entry from a
 *      sibling `SHA256SUMS*` file in the same release.
 */

interface Source {
  device: string;
  category: string;
  repo: string;
}

interface GitHubAsset {
  url?: string;
  name: string;
  size: number;
  content_type: string;
  browser_download_url: string;
  digest?: string | null;
}

interface GitHubRelease {
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  created_at: string;
  html_url: string;
  assets: GitHubAsset[];
}

const KNOWN_MIRRORS: Record<string, string> = {
  'serverhive.in': 'ServerHive',
  'pixeldrain.com': 'Pixeldrain',
  'sourceforge.net': 'SourceForge',
  'drive.google.com': 'Google Drive',
  'mega.nz': 'MEGA',
  'gofile.io': 'GoFile',
  'mediafire.com': 'MediaFire',
  'archive.org': 'Internet Archive',
  'krakenfiles.com': 'Krakenfiles',
  'androidfilehost.com': 'AndroidFileHost',
  '1fichier.com': '1fichier',
};

function labelForMirror(targetUrl: string): string | null {
  try {
    const host = new URL(targetUrl).hostname.replace(/^www\./, '').toLowerCase();
    for (const [domain, label] of Object.entries(KNOWN_MIRRORS)) {
      if (host === domain || host.endsWith(`.${domain}`)) return label;
    }
    return host;
  } catch {
    return null;
  }
}

const MAX_POINTER_BYTES = 16384;

function isExternalPointerAsset(asset: Pick<GitHubAsset, 'name' | 'size'>): boolean {
  if (asset.size > MAX_POINTER_BYTES) return false;
  return /\.(?:lnk|url|link)$/i.test(asset.name) || /^external-/i.test(asset.name);
}

function cleanExternalName(rawName: string): string {
  let stripped = rawName
    .replace(/^external-/i, '')
    .replace(/\.(?:lnk|url|link)$/i, '')
    .trim();
  // Strip helper suffixes like `.zip.txt`, `.img.txt`, `.tar.txt` if present.
  stripped = stripped.replace(/(\.(?:zip|img|tar|xz|gz|apk|bin))\.txt$/i, '$1');
  return stripped || rawName;
}

function authHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers: Record<string, string> = {
    'User-Agent': 'varifocal-site',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchSmallText(downloadUrl: string, apiAssetUrl?: string): Promise<string | null> {
  const attempts: Array<{ url: string; headers: Record<string, string> }> = [
    {
      url: downloadUrl,
      headers: { 'User-Agent': 'varifocal-site', Accept: 'text/plain, */*' },
    },
  ];
  const auth = authHeaders();
  if (auth.Authorization) {
    attempts.push({
      url: apiAssetUrl || downloadUrl,
      headers: { ...auth, Accept: 'application/octet-stream' },
    });
  }

  for (const attempt of attempts) {
    try {
      const res = await fetch(attempt.url, {
        headers: attempt.headers,
        redirect: 'follow',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const text = await res.text();
      return text.slice(0, 65536);
    } catch {
      // Try next strategy if available.
    }
  }
  return null;
}

/** Parse standard `sha256sum` lines (`<64-hex>  <filename>`) into a lookup map. */
function parseSha256Sums(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (!m) continue;
    const hash = m[1]!.toLowerCase();
    const file = m[2]!.trim().replace(/^.*\//, '');
    map.set(file.toLowerCase(), hash);
  }
  return map;
}

function extractFirstUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s<>"'`]+/i);
  if (!m) return null;
  const candidate = m[0].replace(/[),.;]+$/, '');
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.href;
  } catch {
    return null;
  }
  return null;
}

async function readSources(dir: URL): Promise<Source[]> {
  const sources: Source[] = [];
  for (const file of await readdir(dir)) {
    if (!file.endsWith('.json')) continue;
    const device = JSON.parse(await readFile(new URL(file, dir), 'utf8'));
    for (const [category, entry] of Object.entries<{ repo?: string; repos?: string[] }>(device.categories ?? {})) {
      const repos = [...new Set([...(entry.repo ? [entry.repo] : []), ...(entry.repos ?? [])].filter(Boolean))];
      for (const repo of repos) {
        sources.push({ device: file.replace(/\.json$/, ''), category, repo });
      }
    }
  }
  return sources;
}

async function fetchReleases(repo: string): Promise<GitHubRelease[]> {
  const headers: Record<string, string> = {
    ...authHeaders(),
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const releases: GitHubRelease[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      headers,
    });
    if (!res.ok) {
      throw new Error(`GitHub answered ${res.status} for ${repo}: ${await res.text()}`);
    }
    const batch = (await res.json()) as GitHubRelease[];
    releases.push(...batch);
    if (batch.length < 100) return releases;
  }
}

/** Tidy release notes written for GitHub so they render with Starlight's Markdown pipeline. */
export function cleanNotes(body: string): string {
  const lines = body
    .replace(/\r\n?/g, '\n')
    // House style uses plain hyphens.
    .replace(/[ \t]*\u2014[ \t]*/g, ' - ')
    .replace(/\u2013/g, '-')
    .split('\n');

  const alertMap: Record<string, string> = {
    NOTE: 'note',
    TIP: 'tip',
    IMPORTANT: 'note[Important]',
    WARNING: 'caution',
    CAUTION: 'danger',
  };

  const out: string[] = [];
  let fenced = false;
  let seenContent = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;

    // Convert GitHub alerts (> [!NOTE], > [!WARNING], etc.) into native Starlight :::aside blocks.
    if (!fenced) {
      const alertMatch = line.match(/^\s*>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*$/i);
      if (alertMatch) {
        const variant = alertMap[alertMatch[1]!.toUpperCase()] ?? 'note';
        const inner: string[] = [];
        while (i + 1 < lines.length && /^\s*>/.test(lines[i + 1]!)) {
          i++;
          inner.push(lines[i]!.replace(/^\s*>[ \t]?/, ''));
        }
        out.push(`:::${variant}`, ...inner, ':::');
        seenContent = true;
        continue;
      }
    }

    if (!fenced && /^#\s/.test(line)) {
      // The page already prints the release name as its h1, so a leading h1
      // in the notes is dropped and any later one becomes an h2.
      if (!seenContent) continue;
      out.push(`#${line}`);
    } else {
      out.push(line);
    }

    if (line.trim()) seenContent = true;
  }

  return out.join('\n').trim();
}

/** "Release 1 - rom38 - LineageOS 23.2" becomes a title and a subtitle. */
function splitName(name: string): { title: string; subtitle?: string } {
  const at = name.indexOf(' - ');
  if (at === -1) return { title: name };
  return { title: name.slice(0, at), subtitle: name.slice(at + 3) };
}

export function githubReleases(): Loader {
  return {
    name: 'github-releases',
    async load({ store, logger, config, parseData, renderMarkdown, generateDigest }) {
      const sources = await readSources(new URL('./src/data/devices/', config.root));
      const kept = new Set<string>();

      for (const source of sources) {
        const prefix = `${source.device}/${source.category}/`;
        let releases: GitHubRelease[];

        try {
          releases = await fetchReleases(source.repo);
        } catch (error) {
          // A failed deploy is better than one that silently drops every build.
          if (process.env.CI) throw error;
          logger.warn(`Keeping cached ${prefix} (${source.repo}) builds: ${(error as Error).message}`);
          for (const [id, entry] of store.entries()) {
            const repo = (entry.data as { repo?: string } | undefined)?.repo;
            if (id.startsWith(prefix) && repo === source.repo) kept.add(id);
          }
          continue;
        }

        const repoSlug = source.repo.split('/').pop()?.toLowerCase().replace(/[^a-z0-9-]+/g, '-') ?? 'repo';

        for (const release of releases) {
          if (release.draft) continue;

          const baseId = prefix + release.tag_name;
          const id = kept.has(baseId) ? `${prefix}${repoSlug}-${release.tag_name}` : baseId;
          const tagSlug = id.slice(prefix.length);
          const notes = cleanNotes(release.body ?? '');
          const name = (release.name?.trim() || release.tag_name).replace(/\s*[\u2014\u2013]\s*/g, ' - ');

          // Parse sibling SHA256SUMS* file if any external mirror pointers exist in this release.
          const hasExternal = release.assets.some((a) => isExternalPointerAsset(a));
          let sumsMap = new Map<string, string>();
          if (hasExternal) {
            const sumsAsset = release.assets.find((a) => /^sha256sums/i.test(a.name) && a.size <= 65536);
            if (sumsAsset) {
              const sumsText = await fetchSmallText(sumsAsset.browser_download_url, sumsAsset.url);
              if (sumsText) sumsMap = parseSha256Sums(sumsText);
            }
          }

          const resolvedAssets = await Promise.all(
            release.assets.map(async (asset) => {
              if (!isExternalPointerAsset(asset)) {
                return {
                  name: asset.name,
                  rawName: asset.name,
                  size: asset.size,
                  url: asset.browser_download_url,
                  pointerUrl: null,
                  external: false,
                  mirrorHost: null,
                  contentType: asset.content_type,
                  sha256: asset.digest?.startsWith('sha256:') ? asset.digest.slice(7) : null,
                };
              }

              const cleanName = cleanExternalName(asset.name);
              const pointerBody = await fetchSmallText(asset.browser_download_url, asset.url);
              const targetUrl = (pointerBody && extractFirstUrl(pointerBody)) || asset.browser_download_url;
              const mirrorHost = labelForMirror(targetUrl);
              const matchedSha = sumsMap.get(cleanName.toLowerCase()) ?? null;

              return {
                name: cleanName,
                rawName: asset.name,
                size: 0,
                url: targetUrl,
                pointerUrl: asset.browser_download_url,
                external: true,
                mirrorHost,
                contentType: asset.content_type,
                sha256: matchedSha,
              };
            }),
          );

          const raw = {
            device: source.device,
            category: source.category,
            repo: source.repo,
            tag: tagSlug,
            name,
            ...splitName(name),
            prerelease: release.prerelease,
            publishedAt: release.published_at ?? release.created_at,
            url: release.html_url,
            assets: resolvedAssets,
          };

          kept.add(id);
          const digest = generateDigest({ raw, notes });
          if (store.get(id)?.digest === digest) continue;

          const data = await parseData({ id, data: raw });
          const rendered = notes ? await renderMarkdown(notes) : undefined;
          store.set({ id, data, body: notes, rendered, digest });
        }

        logger.info(`${source.repo}: ${releases.filter((r) => !r.draft).length} releases`);
      }

      for (const id of store.keys()) if (!kept.has(id)) store.delete(id);
    },
  };
}
