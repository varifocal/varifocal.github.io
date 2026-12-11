// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { categoryRepos, type Device } from './data';
import { GITHUB_ORGS, GITHUB_USER } from './github';

/**
 * Resolves device-specific repositories in my GitHub accounts/orgs and looks up
 * their original upstream owners (for forks) alongside custom contributors
 * configured in `src/data/devices/<codename>.json`.
 */

export interface RepoCredit {
  repo: string;
  repoUrl: string;
  originalOwner: string;
  originalOwnerUrl: string;
  originalOwnerAvatar?: string;
  originalRepo: string;
  originalRepoUrl: string;
  isFork: boolean;
}

export interface CustomContributor {
  name: string;
  role?: string;
  url?: string;
  avatar?: string;
}

export interface DeviceCredits {
  repos: RepoCredit[];
  contributors: CustomContributor[];
}

interface GhRepoDetail {
  full_name: string;
  html_url: string;
  fork: boolean;
  owner: {
    login: string;
    html_url: string;
    avatar_url: string;
  };
  parent?: {
    full_name: string;
    html_url: string;
    owner: {
      login: string;
      html_url: string;
      avatar_url: string;
    };
  };
}

interface GhListRepo {
  full_name: string;
  name: string;
}

const repoDetailCache = new Map<string, Promise<GhRepoDetail | null>>();
let orgReposPromise: Promise<GhListRepo[]> | null = null;

function ghHeaders(): Record<string, string> {
  const token = import.meta.env.GITHUB_TOKEN ?? process.env.GITHUB_TOKEN;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'varifocal-site',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: ghHeaders() });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function getOrgRepos(): Promise<GhListRepo[]> {
  if (orgReposPromise) return orgReposPromise;
  orgReposPromise = (async () => {
    const endpoints = [
      `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100`,
      ...GITHUB_ORGS.map((org) => `https://api.github.com/orgs/${org}/repos?per_page=100`),
    ];
    const lists = await Promise.all(endpoints.map((u) => fetchJson<GhListRepo[]>(u)));
    const seen = new Map<string, GhListRepo>();
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const r of list) {
        if (r?.full_name) seen.set(r.full_name.toLowerCase(), r);
      }
    }
    return [...seen.values()];
  })();
  return orgReposPromise;
}

function getRepoDetail(fullName: string): Promise<GhRepoDetail | null> {
  const key = fullName.toLowerCase();
  const cached = repoDetailCache.get(key);
  if (cached) return cached;
  const p = fetchJson<GhRepoDetail>(`https://api.github.com/repos/${fullName}`);
  repoDetailCache.set(key, p);
  return p;
}

function parseRepoSlug(urlOrSlug: string): string | null {
  if (/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(urlOrSlug)) return urlOrSlug;
  const m = urlOrSlug.match(/^https?:\/\/github\.com\/([a-z0-9_.-]+\/[a-z0-9_.-]+?)(?:\.git|\/)?$/i);
  return m ? m[1]! : null;
}

function matchesDeviceRepo(repoName: string, device: Device): boolean {
  const lower = repoName.toLowerCase();
  const id = device.id.toLowerCase();
  const codename = device.data.codename.toLowerCase();
  if (lower.includes(id) || lower.includes(codename)) return true;

  // Exynos 850 (s5e3830) devices share the Exynos 850 kernel & common trees.
  const soc = device.data.soc.toLowerCase();
  if (soc.includes('exynos 850') && (lower.includes('exynos850') || lower.includes('s5e3830'))) {
    return true;
  }
  return false;
}

export async function getDeviceCredits(device: Device): Promise<DeviceCredits> {
  const candidates = new Set<string>();

  for (const r of device.data.credits?.repos ?? []) {
    const slug = parseRepoSlug(r);
    if (slug) candidates.add(slug);
  }
  for (const cat of Object.values(device.data.categories)) {
    for (const r of categoryRepos(cat)) {
      const slug = parseRepoSlug(r);
      if (slug) candidates.add(slug);
    }
  }
  const sourceSlug = parseRepoSlug(device.data.source);
  if (sourceSlug) candidates.add(sourceSlug);

  const orgRepos = await getOrgRepos();
  for (const r of orgRepos) {
    if (matchesDeviceRepo(r.name, device)) {
      candidates.add(r.full_name);
    }
  }

  const details = await Promise.all([...candidates].map((slug) => getRepoDetail(slug)));
  const repos: RepoCredit[] = [];
  const seen = new Set<string>();

  for (const d of details) {
    if (!d) continue;
    const key = d.full_name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    if (d.fork && d.parent) {
      repos.push({
        repo: d.full_name,
        repoUrl: d.html_url,
        originalOwner: d.parent.owner.login,
        originalOwnerUrl: d.parent.owner.html_url,
        originalOwnerAvatar: d.parent.owner.avatar_url,
        originalRepo: d.parent.full_name,
        originalRepoUrl: d.parent.html_url,
        isFork: true,
      });
    } else {
      repos.push({
        repo: d.full_name,
        repoUrl: d.html_url,
        originalOwner: d.owner.login,
        originalOwnerUrl: d.owner.html_url,
        originalOwnerAvatar: d.owner.avatar_url,
        originalRepo: d.full_name,
        originalRepoUrl: d.html_url,
        isFork: false,
      });
    }
  }

  // Sort forked upstream credits first so original authors stand out, then alphabetical.
  repos.sort((a, b) => Number(b.isFork) - Number(a.isFork) || a.repo.localeCompare(b.repo));

  return {
    repos,
    contributors: device.data.credits?.contributors ?? [],
  };
}
