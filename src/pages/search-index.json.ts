// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { categories, categoryIds } from '../lib/categories';
import {
  androidPath,
  buildPath,
  curatedCategoryPath,
  extraFilePath,
  getBuilds,
  getDevices,
  getEnrichedProjects,
} from '../lib/data';
import { formatDate } from '../lib/format';
import { url } from '../lib/url';

export interface SearchIndexItem {
  title: string;
  subtitle: string;
  href: string;
  kind: 'downloads' | 'guides' | 'projects' | 'blog';
  badge: string;
  icon: string;
  keywords: string;
}

export const GET: APIRoute = async () => {
  const [devices, builds, docs, projects] = await Promise.all([
    getDevices(),
    getBuilds(),
    getCollection('docs'),
    getEnrichedProjects(),
  ]);

  const deviceById = new Map(devices.map((d) => [d.id, d]));
  const items: SearchIndexItem[] = [];

  // 1. Core hub pages
  items.push(
    {
      title: 'Android ROMs & Kernels',
      subtitle: 'All supported devices, official builds, recoveries, and tools',
      href: url('/projects/android/'),
      kind: 'downloads',
      badge: 'Hub',
      icon: 'android',
      keywords: 'android downloads roms kernels recoveries twrp magisk lineageos',
    },
    {
      title: 'Test Builds Portal',
      subtitle: 'Pre-release test ROMs and kernels across all supported devices',
      href: url('/projects/android/test/'),
      kind: 'downloads',
      badge: 'Test',
      icon: 'science',
      keywords: 'test builds beta prerelease early access roms kernels',
    },
    {
      title: 'Changelog',
      subtitle: 'Full chronological timeline of every Android build release',
      href: url('/changelog/'),
      kind: 'guides',
      badge: 'Timeline',
      icon: 'history',
      keywords: 'changelog releases updates history timeline',
    },
    {
      title: 'Image Board',
      subtitle: 'Screenshots, setups, and snapshots from device bring-ups',
      href: url('/blog/board/'),
      kind: 'blog',
      badge: 'Gallery',
      icon: 'photo_library',
      keywords: 'board images screenshots gallery photos',
    },
    {
      title: 'About Varifocal',
      subtitle: 'Hardware, open-source work, GitHub activity, and contact links',
      href: url('/about/'),
      kind: 'projects',
      badge: 'About',
      icon: 'info',
      keywords: 'about varifocal contact telegram discord github',
    },
  );

  // 2. Devices + curated category files + extra files
  for (const device of devices) {
    const d = device.data;
    items.push({
      title: `${d.brand} ${d.name} (${d.codename})`,
      subtitle: `${d.model} · ${d.soc} — ${d.tagline}`,
      href: url(androidPath(device.id)),
      kind: 'downloads',
      badge: d.codename,
      icon: 'smartphone',
      keywords: `${d.brand} ${d.name} ${d.codename} ${d.model} ${d.soc} ${d.specs?.models ?? ''}`.toLowerCase(),
    });

    for (const catId of categoryIds) {
      const cat = d.categories[catId];
      for (const file of cat.files) {
        items.push({
          title: file.name,
          subtitle: `${d.name} (${d.codename}) · ${file.summary}`,
          href: url(curatedCategoryPath(device.id, catId, file.name)),
          kind: 'downloads',
          badge: file.tag || categories[catId].title,
          icon: categories[catId].icon,
          keywords: `${d.name} ${d.codename} ${d.model} ${catId} ${file.name} ${file.summary} ${file.tag ?? ''}`.toLowerCase(),
        });
      }
    }

    for (const extra of d.extras) {
      items.push({
        title: extra.name,
        subtitle: `${d.name} (${d.codename}) · ${extra.summary}`,
        href: url(extraFilePath(device.id, extra.name)),
        kind: 'downloads',
        badge: extra.tag || 'Extra',
        icon: 'folder_open',
        keywords: `${d.name} ${d.codename} ${extra.name} ${extra.summary} ${extra.folder} ${extra.tag ?? ''}`.toLowerCase(),
      });
    }
  }

  // 3. All builds (releases marked Latest, prereleases marked Test)
  for (const build of builds) {
    const device = deviceById.get(build.data.device);
    const devLabel = device ? `${device.data.name} (${device.data.codename})` : build.data.device;
    const catInfo = categories[build.data.category];
    items.push({
      title: build.data.title,
      subtitle: `${devLabel} · ${catInfo.title} · ${formatDate(build.data.publishedAt)}`,
      href: url(buildPath(build)),
      kind: 'downloads',
      badge: build.data.prerelease ? `Test · ${build.data.tag}` : `Latest · ${build.data.tag}`,
      icon: catInfo.icon,
      keywords:
        `${build.data.title} ${build.data.subtitle ?? ''} ${build.data.tag} ${devLabel} ${build.data.category} ${build.data.repo}`.toLowerCase(),
    });
  }

  // 4. Docs, Install Guides, FAQ, Support, and Blog Posts
  for (const entry of docs) {
    const rawId = entry.id.replace(/\/index$/i, '');
    if (!rawId || rawId === 'blog/PLACEHOLDER') continue;
    const isBlog = rawId.startsWith('blog/');
    const href = url(`/${rawId}/`);
    const data = entry.data as typeof entry.data & { tags?: string[] };
    const badge = isBlog
      ? 'Article'
      : rawId === 'faq'
        ? 'FAQ'
        : rawId === 'support'
          ? 'Support'
          : rawId.startsWith('docs/') && rawId.split('/').length > 2
            ? rawId.split('/')[1]!.toUpperCase()
            : 'Guide';

    items.push({
      title: entry.data.title,
      subtitle: entry.data.description || (isBlog ? 'Build notes and write-up' : 'Documentation & flashing guide'),
      href,
      kind: isBlog ? 'blog' : 'guides',
      badge,
      icon: isBlog ? 'description' : rawId === 'faq' ? 'help' : 'menu_book',
      keywords: `${entry.data.title} ${entry.data.description ?? ''} ${rawId} ${(data.tags ?? []).join(' ')}`.toLowerCase(),
    });
  }

  // 5. Projects (curated + top active GitHub repos)
  for (const project of projects.slice(0, 24)) {
    items.push({
      title: project.name,
      subtitle: project.summary || `${project.repo}${project.language ? ` · ${project.language}` : ''}`,
      href: project.htmlUrl,
      kind: 'projects',
      badge: project.language || 'Repo',
      icon: 'deployed_code',
      keywords: `${project.name} ${project.repo} ${project.summary ?? ''} ${project.language ?? ''}`.toLowerCase(),
    });
  }

  return new Response(JSON.stringify({ items }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
