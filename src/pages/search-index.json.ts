// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { detectReleaseGroup, releaseGroupMeta, type ReleaseGroupId } from '../lib/brands';
import { categories, categoryIds, type CategoryId } from '../lib/categories';
import {
  buildPath,
  categoryGroupPath,
  categoryRepos,
  curatedCategoryPath,
  extraFilePath,
  getBuilds,
  getDevices,
  getEnrichedProjects,
} from '../lib/data';
import { formatDate } from '../lib/format';
import { url } from '../lib/url';

export const prerender = true;

export type SearchKind = 'device' | 'build' | 'test' | 'guide' | 'blog' | 'page';

export interface SearchEntry {
  id: string;
  url: string;
  title: string;
  subtitle: string;
  kind: SearchKind;
  badge: string;
  tone: 'primary' | 'secondary' | 'tertiary';
  keywords: string;
  priority: number;
}

function stripMarkdown(md: string, maxLen = 220): string {
  return md
    .replace(/^---[\s\S]*?---/, '')
    .replace(/import\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_>`~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export const GET: APIRoute = async () => {
  const [devices, builds, docs, projects] = await Promise.all([
    getDevices(),
    getBuilds(),
    getCollection('docs'),
    getEnrichedProjects(),
  ]);

  const deviceById = new Map(devices.map((d) => [d.id, d]));
  const entries: SearchEntry[] = [];

  // 1. Core top-level pages
  const corePages: SearchEntry[] = [
    {
      id: 'page:home',
      url: url('/'),
      title: 'Varifocal — Home',
      subtitle: 'Custom Android ROMs, kernels, guides, and engineering projects.',
      kind: 'page',
      badge: 'Home',
      tone: 'primary',
      keywords: 'varifocal home landing android roms kernels projects',
      priority: 95,
    },
    {
      id: 'page:android',
      url: url('/projects/android/'),
      title: 'Android Builds Hub',
      subtitle: 'Pick your device for custom ROMs, kernels, recoveries, and extras.',
      kind: 'page',
      badge: 'Android',
      tone: 'primary',
      keywords: 'android downloads custom roms kernels recoveries devices lineageos twrp',
      priority: 100,
    },
    {
      id: 'page:faq',
      url: url('/faq/'),
      title: 'FAQ',
      subtitle: 'Direct answers about supported phones, GApps, Knox, Play Integrity, and flashing.',
      kind: 'page',
      badge: 'FAQ',
      tone: 'tertiary',
      keywords: 'faq questions answers a12s marino gapps knox encryption banking stock firmware',
      priority: 91,
    },
    {
      id: 'page:support',
      url: url('/support/'),
      title: 'Support & Community',
      subtitle: 'Telegram, Discord, GitHub repos, ServerHive compute sponsoring, and bug reports.',
      kind: 'page',
      badge: 'Support',
      tone: 'tertiary',
      keywords: 'support help telegram discord github a12s-dev serverhive bug report logcat dmesg',
      priority: 91,
    },
    {
      id: 'page:projects',
      url: url('/projects/'),
      title: 'Projects',
      subtitle: 'Open-source Android trees, kernel repos, tools, and web builds.',
      kind: 'page',
      badge: 'Projects',
      tone: 'secondary',
      keywords: 'projects github repositories open source tools',
      priority: 90,
    },
    {
      id: 'page:changelog',
      url: url('/changelog/'),
      title: 'Changelog',
      subtitle: 'Chronological feed of every ROM, kernel, and recovery release.',
      kind: 'page',
      badge: 'Changelog',
      tone: 'secondary',
      keywords: 'changelog releases history updates latest builds',
      priority: 88,
    },
    {
      id: 'page:blog',
      url: url('/blog/'),
      title: 'Blog',
      subtitle: 'Bring-up notes, kernel deep dives, and site engineering logs.',
      kind: 'blog',
      badge: 'Blog',
      tone: 'tertiary',
      keywords: 'blog articles posts notes bringup kernel',
      priority: 88,
    },
    {
      id: 'page:blog-board',
      url: url('/blog/board/'),
      title: 'Community Board',
      subtitle: 'Discussion threads, bug reports, and community updates.',
      kind: 'blog',
      badge: 'Board',
      tone: 'tertiary',
      keywords: 'community board forum discussions posts',
      priority: 80,
    },
    {
      id: 'page:about',
      url: url('/about/'),
      title: 'About Varifocal',
      subtitle: 'Who maintains these builds, hardware specs, and GitHub stats.',
      kind: 'page',
      badge: 'About',
      tone: 'tertiary',
      keywords: 'about varifocal developer bio github stats contact',
      priority: 85,
    },
  ];
  entries.push(...corePages);

  // 2. Devices, their categories, release groups, curated files, and extras
  for (const device of devices) {
    const d = device.data;
    const deviceKeywords = [device.id, d.brand, d.name, d.codename, d.model, d.soc, d.tagline].join(' ');

    entries.push({
      id: `device:${device.id}`,
      url: url(`/projects/android/${device.id}/`),
      title: `${d.name} (${d.codename})`,
      subtitle: `${d.model} · ${d.soc}`,
      kind: 'device',
      badge: 'Device',
      tone: 'primary',
      keywords: `${deviceKeywords} roms kernels recoveries downloads`,
      priority: 99,
    });

    const deviceBuilds = builds.filter((b) => b.data.device === device.id);

    for (const catId of categoryIds) {
      const cat = categories[catId];
      const catCfg = d.categories[catId];
      if (!catCfg) continue;
      if (categoryRepos(catCfg).length === 0 && catCfg.files.length === 0) continue;

      entries.push({
        id: `cat:${device.id}:${catId}`,
        url: url(`/projects/android/${device.id}/${catId}/`),
        title: `${d.name} — ${cat.title}`,
        subtitle: `${d.codename} · ${catCfg.summary || cat.blurb}`,
        kind: 'build',
        badge: cat.singular,
        tone: 'primary',
        keywords: `${deviceKeywords} ${catId} ${cat.title} ${cat.singular} ${catCfg.summary}`,
        priority: 86,
      });

      // Release groups inside category
      const seenGroups = new Set<ReleaseGroupId>();
      for (const b of deviceBuilds) {
        if (b.data.category === catId) {
          seenGroups.add(detectReleaseGroup(`${b.data.title} ${b.data.tag} ${b.data.name}`));
        }
      }
      for (const file of catCfg.files) {
        seenGroups.add(detectReleaseGroup(`${file.name} ${file.summary}`));
      }

      for (const groupId of seenGroups) {
        const meta = releaseGroupMeta[groupId];
        entries.push({
          id: `group:${device.id}:${catId}:${groupId}`,
          url: url(categoryGroupPath(device.id, catId, groupId)),
          title: `${meta.label} for ${d.name}`,
          subtitle: `${d.codename} · ${cat.title}`,
          kind: 'build',
          badge: cat.singular,
          tone: 'primary',
          keywords: `${deviceKeywords} ${groupId} ${meta.label} ${catId} ${cat.title}`,
          priority: 92,
        });
      }

      // Curated category files
      for (const file of catCfg.files) {
        entries.push({
          id: `file:${device.id}:${catId}:${file.name}`,
          url: url(curatedCategoryPath(device.id, catId, file.name)),
          title: file.name,
          subtitle: `${d.name} (${d.codename}) · ${file.summary || file.note || cat.title}`,
          kind: 'build',
          badge: cat.singular,
          tone: 'secondary',
          keywords: `${deviceKeywords} ${file.name} ${file.summary} ${file.note} ${file.tag ?? ''} ${catId}`,
          priority: 82,
        });
      }
    }

    // Extras ("other" files)
    for (const extra of d.extras) {
      entries.push({
        id: `extra:${device.id}:${extra.name}`,
        url: url(extraFilePath(device.id, extra.name)),
        title: extra.name,
        subtitle: `${d.name} (${d.codename}) · ${extra.summary || extra.note || 'Extra file'}`,
        kind: 'build',
        badge: 'Extra',
        tone: 'secondary',
        keywords: `${deviceKeywords} ${extra.name} ${extra.summary} ${extra.note} ${extra.folder} ${extra.tag ?? ''} other extra`,
        priority: 76,
      });
    }
  }

  // 3. Every GitHub Release Build (Latest, Test, Older)
  const latestPerGroup = new Set<string>();
  const seenGroupKeys = new Set<string>();
  for (const b of builds) {
    if (b.data.prerelease) continue;
    const grp = detectReleaseGroup(`${b.data.title} ${b.data.tag} ${b.data.name}`);
    const key = `${b.data.device}:${b.data.category}:${grp}`;
    if (!seenGroupKeys.has(key)) {
      seenGroupKeys.add(key);
      latestPerGroup.add(b.id);
    }
  }

  for (const build of builds) {
    const b = build.data;
    const dev = deviceById.get(b.device);
    const devName = dev?.data.name ?? b.device;
    const devCode = dev?.data.codename ?? b.device;
    const isTest = b.prerelease;
    const isLatest = latestPerGroup.has(build.id);
    const catMeta = categories[b.category as CategoryId];
    const grp = detectReleaseGroup(`${b.title} ${b.tag} ${b.name}`);
    const grpMeta = releaseGroupMeta[grp];

    const badge = isTest ? 'Test' : isLatest ? 'Latest' : catMeta.singular;
    const statusText = isTest ? 'Test build' : isLatest ? 'Latest release' : 'Older release';
    const dateStr = formatDate(b.publishedAt);
    const assetNames = b.assets.map((a) => a.name).join(' ');

    entries.push({
      id: `build:${build.id}`,
      url: url(buildPath(build)),
      title: b.title || b.name || b.tag,
      subtitle: `${devName} (${devCode}) · ${statusText} · ${dateStr}`,
      kind: isTest ? 'test' : 'build',
      badge,
      tone: isTest ? 'secondary' : isLatest ? 'primary' : 'tertiary',
      keywords: [
        b.tag,
        b.name,
        b.title,
        b.subtitle ?? '',
        b.device,
        devName,
        devCode,
        dev?.data.model ?? '',
        b.category,
        catMeta.title,
        grp,
        grpMeta.label,
        isTest ? 'test prerelease beta experimental' : isLatest ? 'latest stable official' : 'older archive',
        assetNames,
      ]
        .filter(Boolean)
        .join(' '),
      priority: isTest ? 91 : isLatest ? 94 : 68,
    });
  }

  // 4. Starlight Docs, Guides, FAQ, Support & Blog Posts
  for (const doc of docs) {
    const slug = doc.id.replace(/\.mdx?$/, '').replace(/\/index$/, '');
    const href = url(`/${slug}/`);
    const isBlog = doc.id.startsWith('blog/');
    const isFaq = doc.id.startsWith('faq');
    const isSupport = doc.id.startsWith('support');
    const data = doc.data as typeof doc.data & { tags?: string[] };
    const snippet = doc.data.description || stripMarkdown(doc.body ?? '', 150);

    entries.push({
      id: `doc:${doc.id}`,
      url: href,
      title: doc.data.title,
      subtitle: snippet || (isBlog ? 'Engineering blog post' : 'Documentation guide'),
      kind: isBlog ? 'blog' : isFaq || isSupport ? 'page' : 'guide',
      badge: isBlog ? 'Blog' : isFaq ? 'FAQ' : isSupport ? 'Support' : 'Guide',
      tone: isBlog || isFaq || isSupport ? 'tertiary' : 'primary',
      keywords: [
        doc.data.title,
        doc.data.description ?? '',
        ...(data.tags ?? []),
        slug.replace(/\//g, ' '),
        stripMarkdown(doc.body ?? '', 260),
      ]
        .filter(Boolean)
        .join(' '),
      priority: isBlog ? 87 : isFaq || isSupport ? 89 : 90,
    });
  }

  // 5. GitHub Projects (curated + top repos)
  for (const proj of projects.slice(0, 30)) {
    const projUrl = proj.internalHref ? url(proj.internalHref) : proj.htmlUrl;
    entries.push({
      id: `proj:${proj.repo}`,
      url: projUrl,
      title: proj.name,
      subtitle: proj.summary || proj.repo,
      kind: 'page',
      badge: 'Project',
      tone: 'secondary',
      keywords: [proj.name, proj.repo, proj.summary, proj.language ?? '', ...proj.stack].join(' '),
      priority: proj.isCustom ? 84 : 70,
    });
  }

  return new Response(JSON.stringify(entries), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
