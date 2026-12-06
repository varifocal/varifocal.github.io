// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { detectReleaseGroup } from './brands';
import type { CategoryId } from './categories';
import { fallbackPortfolio } from './github';
import {
  hiddenProjectRepos,
  projectCatalog,
  synthesizeProject,
  type ProjectMeta,
} from './projects';

export type Device = CollectionEntry<'devices'>;
export type Build = CollectionEntry<'builds'>;
export type Asset = Build['data']['assets'][number];
export type Portfolio = CollectionEntry<'portfolio'>['data'];

export interface EnrichedProject extends ProjectMeta {
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string | null;
  isFork: boolean;
  archived: boolean;
  /** True when curated with custom copy in src/lib/projects.ts; false when auto-generated from GitHub. */
  isCustom: boolean;
}

export async function getDevices(): Promise<Device[]> {
  const devices = await getCollection('devices');
  return devices.sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name));
}

export async function getDevice(id: string): Promise<Device | undefined> {
  return getEntry('devices', id);
}

/** Builds newest first, optionally narrowed to one device and category. */
export async function getBuilds(device?: string, category?: CategoryId): Promise<Build[]> {
  const builds = await getCollection(
    'builds',
    ({ data }) => (!device || data.device === device) && (!category || data.category === category),
  );
  return builds.sort((a, b) => b.data.publishedAt.getTime() - a.data.publishedAt.getTime());
}

export async function getPortfolio(): Promise<Portfolio> {
  const entry = await getEntry('portfolio', 'varifocal');
  return entry?.data ?? fallbackPortfolio();
}

/**
 * Dynamic project list populated from all GitHub repos fetched at build time.
 * Repos with a custom entry in src/lib/projects.ts keep their curated copy,
 * icon, shape, and links; every other repo gets a deterministic card generated
 * from its live GitHub metadata.
 */
export async function getEnrichedProjects(): Promise<EnrichedProject[]> {
  const portfolio = await getPortfolio();
  const liveByRepo = new Map(portfolio.repos.map((repo) => [repo.fullName.toLowerCase(), repo]));
  const customByRepo = new Map(projectCatalog.map((project, index) => [project.repo.toLowerCase(), { project, index }]));

  const customResults: Array<{ order: number; item: EnrichedProject }> = [];
  const dynamicResults: EnrichedProject[] = [];
  const seen = new Set<string>();

  // 1. Always merge curated custom overrides first (works offline too).
  for (const [key, { project, index }] of customByRepo) {
    seen.add(key);
    const live = liveByRepo.get(key);
    customResults.push({
      order: index,
      item: {
        ...project,
        htmlUrl: live?.htmlUrl ?? `https://github.com/${project.repo}`,
        homepage: live?.homepage ?? null,
        language: live?.language ?? project.fallbackLanguage ?? null,
        stars: live?.stars ?? 0,
        forks: live?.forks ?? 0,
        pushedAt: live?.pushedAt ?? null,
        isFork: live?.fork ?? false,
        archived: live?.archived ?? false,
        isCustom: true,
      },
    });
  }

  // 2. Dynamically synthesize cards for every other live GitHub repository.
  for (const live of portfolio.repos) {
    const key = live.fullName.toLowerCase();
    if (seen.has(key) || hiddenProjectRepos.has(key) || live.name.toLowerCase() === '.github') {
      continue;
    }
    seen.add(key);

    const meta = synthesizeProject(live);
    dynamicResults.push({
      ...meta,
      htmlUrl: live.htmlUrl,
      homepage: live.homepage,
      language: live.language,
      stars: live.stars,
      forks: live.forks,
      pushedAt: live.pushedAt,
      isFork: live.fork,
      archived: live.archived,
      isCustom: false,
    });
  }

  // Sort dynamic repos: active original repos first, then recently pushed and starred.
  dynamicResults.sort((a, b) => {
    if (a.archived !== b.archived) return a.archived ? 1 : -1;
    if (a.isFork !== b.isFork) return a.isFork ? 1 : -1;
    const ta = a.pushedAt ? new Date(a.pushedAt).getTime() : 0;
    const tb = b.pushedAt ? new Date(b.pushedAt).getTime() : 0;
    if (tb !== ta) return tb - ta;
    return b.stars - a.stars || a.name.localeCompare(b.name);
  });

  customResults.sort((a, b) => a.order - b.order);
  return [...customResults.map((entry) => entry.item), ...dynamicResults];
}

/** All unique GitHub release repos configured for a device category. */
export function categoryRepos(source: { repo?: string; repos?: string[] }): string[] {
  const list = [...(source.repo ? [source.repo] : []), ...(source.repos ?? [])];
  return [...new Set(list.filter(Boolean))];
}

/** The file most people want: the main flashable zip (including external .lnk/.zip mirrors), or a binary image, skipping tiny helper zips and checksum files. */
export function primaryAsset(build: Build): Asset | undefined {
  return (
    build.data.assets.find(
      (asset) => asset.name.toLowerCase().endsWith('.zip') && (asset.external || asset.size >= 5_000_000),
    ) ??
    build.data.assets.find((asset) => asset.external && /\.(zip|tar|img|apk)$/i.test(asset.name)) ??
    build.data.assets.find((asset) => asset.name.toLowerCase().endsWith('.img') && /boot/i.test(asset.name)) ??
    build.data.assets.find((asset) => asset.name.toLowerCase().endsWith('.zip')) ??
    build.data.assets.find((asset) => /\.(tar|img|apk)$/i.test(asset.name)) ??
    build.data.assets.find((asset) => !/^sha256/i.test(asset.name)) ??
    build.data.assets[0]
  );
}

/** Newest build that is not marked as a pre-release on GitHub. */
export function latestOfficial(builds: Build[]): Build | undefined {
  return builds.find((build) => !build.data.prerelease);
}

export function androidPath(device?: string): string {
  return device ? `/projects/android/${device}/` : '/projects/android/';
}

export function buildPath(build: Build): string {
  if (build.data.prerelease) {
    const group = detectReleaseGroup(`${build.data.title} ${build.data.subtitle ?? ''} ${build.data.tag}`);
    return `/projects/android/${build.data.device}/${build.data.category}/group/${group}/test/${build.data.tag}/`;
  }
  return `/projects/android/${build.data.device}/${build.data.category}/${build.data.tag}/`;
}

/** Deterministic URL slug for curated category files and extras. */
export function curatedSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function curatedCategoryPath(device: string, category: CategoryId, name: string): string {
  return `/projects/android/${device}/${category}/${curatedSlug(name)}/`;
}

export function extraFilePath(device: string, name: string): string {
  return `/projects/android/${device}/other/${curatedSlug(name)}/`;
}

export function categoryGroupPath(device: string, category: CategoryId, group: string): string {
  return `/projects/android/${device}/${category}/group/${group}/`;
}

export function otherGroupPath(device: string, group: string): string {
  return `/projects/android/${device}/other/group/${group}/`;
}

/** Which install guide covers a category. */
export function guideFor(device: string, category: CategoryId): string | undefined {
  if (device === 'marino') {
    if (category === 'roms') return '/docs/marino/install-gsi/';
    if (category === 'recoveries') return '/docs/marino/root-and-twrp/';
    return '/docs/marino/root-and-twrp/';
  }
  if (category === 'roms') return `/docs/${device}/install-lineageos/`;
  if (category === 'kernels') return `/docs/${device}/flash-kernel/`;
  return undefined;
}
