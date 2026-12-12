// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { getCollection } from 'astro:content';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
import satori from 'satori';
import { categories, categoryIds } from './categories';
import { curatedSlug, getBuilds, getDevices, getEnrichedProjects, getPortfolio, latestOfficial, primaryAsset } from './data';
import { detectReleaseGroup, releaseGroupMeta, type ReleaseGroupId } from './brands';
import { formatBytes, formatDate, plural } from './format';
import { shapePath, type ShapeName } from './shapes';
import { stripBase, url } from './url';

export type OgRole = 'primary' | 'secondary' | 'tertiary';

export interface OgPage {
  slug: string;
  kicker: string;
  title: string;
  subtitle: string;
  pills: string[];
  routeLabel: string;
  role: OgRole;
  shape: ShapeName;
  decorShape: ShapeName;
  /** Render the About-style grey scalloped halo around the avatar. */
  greyHalo?: boolean;
}

const ROLES: Record<
  OgRole,
  { container: string; onContainer: string; accent: string; onAccent: string; badgeBg: string; badgeFg: string }
> = {
  primary: {
    container: '#691f27',
    onContainer: '#fedad9',
    accent: '#e37e81',
    onAccent: '#430811',
    badgeBg: '#e37e81',
    badgeFg: '#430811',
  },
  secondary: {
    container: '#543631',
    onContainer: '#fbd4cd',
    accent: '#d3aea7',
    onAccent: '#371c18',
    badgeBg: '#d3aea7',
    badgeFg: '#371c18',
  },
  tertiary: {
    container: '#50382b',
    onContainer: '#f7d6c6',
    accent: '#ceb0a0',
    onAccent: '#341f13',
    badgeBg: '#ceb0a0',
    badgeFg: '#341f13',
  },
};

/** Exact vector paths from Avatar.astro / public/profile.svg. */
const AVATAR_MID =
  'M430.0 459.0C427.2 452.8 418.7 446.5 413.0 442.0C407.3 437.5 401.0 434.3 396.0 432.0C391.0 429.7 389.0 428.7 383.0 428.0C377.0 427.3 376.5 425.0 360.0 428.0C343.5 431.0 302.2 441.0 284.0 446.0C265.8 451.0 256.8 455.7 251.0 458.0C245.2 460.3 249.3 456.5 249.0 460.0C248.7 463.5 218.8 475.8 249.0 479.0C279.2 482.2 399.8 482.3 430.0 479.0C460.2 475.7 432.8 465.2 430.0 459.0ZM-20.0 278.0C-23.5 311.5 -48.8 445.5 -20.0 479.0C8.8 512.5 124.2 482.5 153.0 479.0C181.8 475.5 152.3 462.5 153.0 458.0C153.7 453.5 155.7 455.7 157.0 452.0C158.3 448.3 160.7 442.5 161.0 436.0C161.3 429.5 160.5 420.0 159.0 413.0C157.5 406.0 156.8 404.7 152.0 394.0C147.2 383.3 136.8 365.3 130.0 349.0C123.2 332.7 115.5 307.5 111.0 296.0C106.5 284.5 106.7 285.3 103.0 280.0C99.3 274.7 93.8 267.8 89.0 264.0C84.2 260.2 79.5 258.2 74.0 257.0C68.5 255.8 64.3 255.3 56.0 257.0C47.7 258.7 33.2 263.5 24.0 267.0C14.8 270.5 8.3 276.2 1.0 278.0C-6.3 279.8 -16.5 244.5 -20.0 278.0ZM368.0 -20.0C349.5 -16.8 370.5 -7.2 368.0 -1.0C365.5 5.2 356.5 11.8 353.0 17.0C349.5 22.2 348.5 25.0 347.0 30.0C345.5 35.0 343.0 33.0 344.0 47.0C345.0 61.0 350.3 98.7 353.0 114.0C355.7 129.3 354.0 124.7 360.0 139.0C366.0 153.3 380.5 180.5 389.0 200.0C397.5 219.5 404.7 242.2 411.0 256.0C417.3 269.8 422.3 277.0 427.0 283.0C431.7 289.0 435.7 290.5 439.0 292.0C442.3 293.5 443.5 293.5 447.0 292.0C450.5 290.5 454.7 284.5 460.0 283.0C465.3 281.5 475.8 333.5 479.0 283.0C482.2 232.5 497.5 30.5 479.0 -20.0C460.5 -70.5 386.5 -23.2 368.0 -20.0Z';
const AVATAR_DARK =
  'M20.0 -20.0C-26.5 -10.2 17.7 25.8 18.0 39.0C18.3 52.2 19.7 52.2 22.0 59.0C24.3 65.8 25.0 69.3 32.0 80.0C39.0 90.7 56.5 111.8 64.0 123.0C71.5 134.2 72.7 134.8 77.0 147.0C81.3 159.2 86.7 185.2 90.0 196.0C93.3 206.8 93.7 206.3 97.0 212.0C100.3 217.7 102.8 222.2 110.0 230.0C117.2 237.8 132.8 250.8 140.0 259.0C147.2 267.2 149.8 272.8 153.0 279.0C156.2 285.2 156.0 284.0 159.0 296.0C162.0 308.0 166.5 334.0 171.0 351.0C175.5 368.0 181.3 381.7 186.0 398.0C190.7 414.3 196.2 439.0 199.0 449.0C201.8 459.0 202.3 453.0 203.0 458.0C203.7 463.0 195.5 475.5 203.0 479.0C210.5 482.5 240.5 482.2 248.0 479.0C255.5 475.8 246.2 464.3 248.0 460.0C249.8 455.7 253.2 466.0 259.0 453.0C264.8 440.0 277.5 397.5 283.0 382.0C288.5 366.5 289.0 366.0 292.0 360.0C295.0 354.0 298.5 348.3 301.0 346.0C303.5 343.7 304.2 344.8 307.0 346.0C309.8 347.2 312.0 348.5 318.0 353.0C324.0 357.5 329.0 362.7 343.0 373.0C357.0 383.3 388.2 406.3 402.0 415.0C415.8 423.7 420.2 423.3 426.0 425.0C431.8 426.7 434.3 425.5 437.0 425.0C439.7 424.5 440.7 423.3 442.0 422.0C443.3 420.7 444.3 419.3 445.0 417.0C445.7 414.7 447.2 416.2 446.0 408.0C444.8 399.8 441.2 379.7 438.0 368.0C434.8 356.3 431.7 349.0 427.0 338.0C422.3 327.0 415.7 312.2 410.0 302.0C404.3 291.8 397.7 284.5 393.0 277.0C388.3 269.5 384.8 263.5 382.0 257.0C379.2 250.5 378.0 247.7 376.0 238.0C374.0 228.3 372.2 210.0 370.0 199.0C367.8 188.0 369.7 187.3 363.0 172.0C356.3 156.7 336.3 120.2 330.0 107.0C323.7 93.8 326.2 99.3 325.0 93.0C323.8 86.7 321.8 77.0 323.0 69.0C324.2 61.0 330.3 50.5 332.0 45.0C333.7 39.5 333.5 39.0 333.0 36.0C332.5 33.0 330.5 29.3 329.0 27.0C327.5 24.7 327.3 24.3 324.0 22.0C320.7 19.7 313.3 16.3 309.0 13.0C304.7 9.7 300.0 7.5 298.0 2.0C296.0 -3.5 343.3 -16.3 297.0 -20.0C250.7 -23.7 66.5 -29.8 20.0 -20.0Z';

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** Map any page pathname (with or without base) to its generated OG PNG URL path. */
export function ogImagePath(pathname: string): string {
  const clean = stripBase(pathname).replace(/^\/+|\/+$/g, '');
  if (!clean || clean === '404' || clean === '500') return url('/og/home.png');

  // Release detail pages live at /projects/android/<dev>/<cat>/group/<group>/<tag>
  const relMatch = clean.match(/^projects\/android\/([^/]+)\/(roms|kernels|recoveries)\/group\/[^/]+\/(.+)$/);
  if (relMatch) {
    return url(`/og/projects/android/${relMatch[1]}/${relMatch[2]}/${relMatch[3]}.png`);
  }

  // Extras / More subpages share their device's /other OG card
  const otherMatch = clean.match(/^projects\/android\/([^/]+)\/other\/.+$/);
  if (otherMatch) {
    return url(`/og/projects/android/${otherMatch[1]}/other.png`);
  }

  return url(`/og/${clean}.png`);
}

/** Collect page-specific OG metadata for every static route across the site. */
export async function getAllOgPages(): Promise<OgPage[]> {
  const [devices, builds, projects, portfolio, docs] = await Promise.all([
    getDevices(),
    getBuilds(),
    getEnrichedProjects(),
    getPortfolio(),
    getCollection('docs'),
  ]);

  const latest = builds[0];
  const device = devices[0];
  const pages: OgPage[] = [];

  pages.push({
    slug: 'home',
    kicker: 'varifocal · a12s-dev · themiddlezone',
    title: "ROMs, kernels, and whatever I'm cooking.",
    subtitle: 'Flashable LineageOS and SukiSU builds for the Galaxy A12, open-source repos, and install guides.',
    pills: [
      plural(builds.length, 'build'),
      `${portfolio.stats.totalRepos} repos`,
      device ? `${device.data.name} (${device.data.codename})` : 'Android ROMs',
    ],
    routeLabel: 'varifocal · home',
    role: 'primary',
    shape: 'Cookie9Sided',
    decorShape: 'SoftBurst',
  });

  pages.push({
    slug: 'about',
    kicker: `@${portfolio.profile.login} · Student dev`,
    title: "Yo, I'm Vari.",
    subtitle:
      'Building LineageOS 23.2 and SukiSU kernels for Exynos 850, plus Astro, TypeScript and Go projects.',
    pills: [
      `${portfolio.stats.totalRepos} public repos`,
      plural(builds.length, 'build'),
      `${portfolio.stats.orgCount} GitHub orgs`,
    ],
    routeLabel: '/about',
    role: 'primary',
    shape: 'Cookie12Sided',
    decorShape: 'SoftBurst',
    greyHalo: true,
  });

  pages.push({
    slug: 'projects',
    kicker: 'GitHub · Open source',
    title: "Everything I'm building.",
    subtitle: 'ROM trees, kernels, self-hosted apps, and tools across a12s-dev, TheMiddleZone, and varifocal.',
    pills: [`${projects.length} featured projects`, 'a12s-dev', 'TheMiddleZone'],
    routeLabel: '/projects',
    role: 'secondary',
    shape: 'Gem',
    decorShape: 'Cookie12Sided',
  });

  pages.push({
    slug: 'projects/android',
    kicker: 'Phone stuff · Downloads',
    title: 'Android ROMs & Kernels',
    subtitle: 'LineageOS 23.2 zips, SukiSU Ultra kernels, install guides, and SHA-256 checksums.',
    pills: [
      plural(builds.length, 'build'),
      device ? `${device.data.name} (${device.data.codename})` : 'Exynos 850',
      'SHA-256 verified',
    ],
    routeLabel: '/projects/android',
    role: 'primary',
    shape: 'Cookie9Sided',
    decorShape: 'Sunny',
  });

  for (const dev of devices) {
    const devBuilds = builds.filter((b) => b.data.device === dev.id);
    const catFilesCount =
      dev.data.categories.roms.files.length +
      dev.data.categories.recoveries.files.length +
      dev.data.categories.kernels.files.length;
    pages.push({
      slug: `projects/android/${dev.id}`,
      kicker: `${dev.data.brand} · ${dev.data.soc}`,
      title: `${dev.data.name} (${dev.data.codename})`,
      subtitle: dev.data.tagline,
      pills:
        devBuilds.length > 0
          ? [dev.data.model, plural(devBuilds.length, 'build'), 'ROMs & Kernels']
          : [dev.data.model, plural(catFilesCount + dev.data.extras.length, 'file'), 'ROM · TWRP · Root'],
      routeLabel: `/projects/android/${dev.id}`,
      role: 'primary',
      shape: 'Cookie9Sided',
      decorShape: 'SoftBurst',
    });

    pages.push({
      slug: `projects/android/${dev.id}/other`,
      kicker: `${dev.data.name} (${dev.data.codename}) · Root & Extras`,
      title: 'Other files & Root',
      subtitle: 'Magisk, GApps, flashables, and PC tools organized in folders with flashing notes.',
      pills: [dev.data.model, plural(dev.data.extras.length, 'file'), 'Root & Tools'],
      routeLabel: `/projects/android/${dev.id}/other`,
      role: 'secondary',
      shape: 'Clover4Leaf',
      decorShape: 'Cookie12Sided',
    });

    for (const category of categoryIds) {
      const source = dev.data.categories[category];
      const hasRepos = Boolean(source.repo) || (source.repos?.length ?? 0) > 0;
      if (!hasRepos && source.files.length === 0) continue;
      const info = categories[category];
      const catBuilds = hasRepos ? devBuilds.filter((b) => b.data.category === category) : [];
      const newest = latestOfficial(catBuilds) ?? catBuilds[0];
      const total = catBuilds.length + source.files.length;

      pages.push({
        slug: `projects/android/${dev.id}/${category}`,
        kicker: `${dev.data.brand} ${dev.data.name} · ${dev.data.codename}`,
        title: `${info.title} for ${dev.data.name}`,
        subtitle: `${source.summary}. Curated downloads with flashing notes.`,
        pills: [
          plural(total, catBuilds.length > 0 ? 'build' : 'file'),
          newest ? `Latest: ${newest.data.title}` : (source.files[0]?.tag ?? info.title),
          dev.data.model,
        ],
        routeLabel: `/projects/android/${dev.id}/${category}`,
        role: info.role,
        shape: info.shape,
        decorShape: 'SoftBurst',
      });

      const latestOff = latestOfficial(catBuilds);
      for (const build of catBuilds) {
        const asset = primaryAsset(build);
        const pills: string[] = [];
        if (build === latestOff) pills.push('Latest official');
        else pills.push(build.data.prerelease ? 'Test build' : 'Official');
        pills.push(formatDate(build.data.publishedAt));
        if (asset) pills.push(asset.external ? (asset.mirrorHost ?? 'External mirror') : formatBytes(asset.size));

        pages.push({
          slug: `projects/android/${dev.id}/${category}/${build.data.tag}`,
          kicker: `${dev.data.name} (${dev.data.codename}) · ${info.singular}`,
          title: build.data.title,
          subtitle: build.data.subtitle ?? `${build.data.name} for ${dev.data.brand} ${dev.data.name}.`,
          pills,
          routeLabel: `/projects/android/${dev.id}/${category}/${build.data.tag}`,
          role: info.role,
          shape: build.data.prerelease ? 'Clover4Leaf' : info.shape,
          decorShape: 'Cookie12Sided',
        });
      }

      for (const file of source.files) {
        const slug = curatedSlug(file.name);
        pages.push({
          slug: `projects/android/${dev.id}/${category}/${slug}`,
          kicker: `${dev.data.name} (${dev.data.codename}) · ${info.singular}`,
          title: file.name,
          subtitle: file.summary,
          pills: [category === 'roms' ? 'Test build' : info.singular, ...(file.tag ? [file.tag] : []), dev.data.model],
          routeLabel: `/projects/android/${dev.id}/${category}/${slug}`,
          role: info.role,
          shape: category === 'roms' ? 'Clover4Leaf' : info.shape,
          decorShape: 'Cookie12Sided',
        });
      }

      const groups = new Set<ReleaseGroupId>();
      for (const b of catBuilds) {
        groups.add(detectReleaseGroup(`${b.data.title} ${b.data.subtitle ?? ''} ${b.data.tag}`));
      }
      for (const f of source.files) {
        groups.add(detectReleaseGroup(`${f.name} ${f.summary} ${f.tag ?? ''}`));
      }
      for (const group of groups) {
        const gm = releaseGroupMeta[group];
        const gBuilds = catBuilds.filter(
          (b) => detectReleaseGroup(`${b.data.title} ${b.data.subtitle ?? ''} ${b.data.tag}`) === group,
        );
        const gFiles = source.files.filter(
          (f) => detectReleaseGroup(`${f.name} ${f.summary} ${f.tag ?? ''}`) === group,
        );
        const gCount = gBuilds.length + gFiles.length;
        pages.push({
          slug: `projects/android/${dev.id}/${category}/group/${group}`,
          kicker: `${dev.data.brand} ${dev.data.name} · ${info.title}`,
          title: gm.label,
          subtitle: `${gm.label} ${info.title.toLowerCase()} for ${dev.data.brand} ${dev.data.name} (${dev.data.codename}).`,
          pills: [plural(gCount, gBuilds.length > 0 ? 'build' : 'file'), dev.data.model, dev.data.soc],
          routeLabel: `/projects/android/${dev.id}/${category}/group/${group}`,
          role: gm.role,
          shape: info.shape,
          decorShape: 'SoftBurst',
        });
      }
    }
  }

  pages.push({
    slug: 'changelog',
    kicker: 'Release timeline · Changelog',
    title: 'Changelog',
    subtitle: 'Every ROM, recovery, and kernel release shipped across every device, newest first.',
    pills: [
      plural(builds.length, 'release'),
      latest ? `Newest: ${latest.data.title}` : 'All builds',
      latest ? formatDate(latest.data.publishedAt) : 'GitHub Releases',
    ],
    routeLabel: '/changelog',
    role: 'secondary',
    shape: 'Gem',
    decorShape: 'Sunny',
  });

  for (const doc of docs) {
    const slug = doc.id.replace(/\/index$/, '').replace(/^index$/, 'home');
    if (pages.some((p) => p.slug === slug)) continue;

    const matchedDevice = devices.find((d) => slug.startsWith(`docs/${d.id}/`));
    let kicker = 'Install guides · Docs';
    let role: OgRole = 'primary';
    let shape: ShapeName = 'Cookie9Sided';
    let pills = ['Docs', 'Step-by-step'];

    if (slug === 'faq') {
      kicker = 'Common questions · FAQ';
      role = 'secondary';
      shape = 'Clover4Leaf';
      pills = ['Devices & Builds', 'Safety', 'Site motion'];
    } else if (slug === 'support') {
      kicker = 'Get help · Bug reports';
      role = 'tertiary';
      shape = 'Sunny';
      pills = ['Telegram', 'Discord', 'GitHub'];
    } else if (matchedDevice) {
      kicker = `${matchedDevice.data.brand} ${matchedDevice.data.name} (${matchedDevice.data.codename}) · Guide`;
      role = 'primary';
      shape = 'Cookie9Sided';
      pills = [matchedDevice.data.model, matchedDevice.data.soc, 'Install guide'];
    }

    pages.push({
      slug,
      kicker,
      title: doc.data.title,
      subtitle: doc.data.description ?? 'Documentation and guides for Varifocal builds.',
      pills,
      routeLabel: `/${slug}`,
      role,
      shape,
      decorShape: 'SoftBurst',
    });
  }

  const staticExtras: OgPage[] = [
    {
      slug: 'blog',
      kicker: 'Blog · Build notes',
      title: 'Blog & Bring-Up Notes',
      subtitle: 'Technical write-ups, ROM bring-up logs, and kernel experiments for Exynos 850 and beyond.',
      pills: ['Articles', 'Android ROMs', 'Dev logs'],
      routeLabel: '/blog',
      role: 'primary',
      shape: 'Cookie9Sided',
      decorShape: 'SoftBurst',
    },
    {
      slug: 'blog/board',
      kicker: 'Blog · Gallery',
      title: 'ROM Screenshots & Photos',
      subtitle: 'Screenshots and device photos from recent ROM and kernel builds across supported devices.',
      pills: ['Gallery', 'Screenshots', 'Live board'],
      routeLabel: '/blog/board',
      role: 'tertiary',
      shape: 'SoftBurst',
      decorShape: 'Sunny',
    },
    {
      slug: 'docs',
      kicker: 'Install guides · Docs',
      title: 'Documentation & Flashing Guides',
      subtitle: 'Step-by-step bootloader unlock, ROM install, kernel flashing, and root guides for every device.',
      pills: ['Step-by-step', 'Galaxy A12/M12/A13', 'K8 Plus'],
      routeLabel: '/docs',
      role: 'primary',
      shape: 'Cookie9Sided',
      decorShape: 'SoftBurst',
    },
    {
      slug: 'faq',
      kicker: 'Common questions · FAQ',
      title: 'Frequently Asked Questions',
      subtitle: 'Answers on supported devices, flashing safety, backups, and site controls.',
      pills: ['Devices & Builds', 'Safety', 'Support'],
      routeLabel: '/faq',
      role: 'secondary',
      shape: 'Clover4Leaf',
      decorShape: 'SoftBurst',
    },
    {
      slug: 'support',
      kicker: 'Get help · Bug reports',
      title: 'Support & Bug Reports',
      subtitle: 'How to reach me on Telegram, Discord, or GitHub with logs and device details.',
      pills: ['Telegram', 'Discord', 'GitHub'],
      routeLabel: '/support',
      role: 'tertiary',
      shape: 'Sunny',
      decorShape: 'SoftBurst',
    },
  ];
  for (const extra of staticExtras) {
    if (!pages.some((p) => p.slug === extra.slug)) pages.push(extra);
  }

  return pages;
}

const g = globalThis as typeof globalThis & { __vfResvgWasmReady?: Promise<void> };
let fontsReady: Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> | undefined;

function ensureWasm(): Promise<void> {
  if (!g.__vfResvgWasmReady) {
    g.__vfResvgWasmReady = (async () => {
      const require = createRequire(import.meta.url);
      const wasmPath = require.resolve('@resvg/resvg-wasm/index_bg.wasm');
      const wasmBytes = await readFile(wasmPath);
      try {
        await initWasm(wasmBytes);
      } catch (err) {
        if (!String(err).includes('Already initialized')) throw err;
      }
    })();
  }
  return g.__vfResvgWasmReady;
}

function loadFonts(): Promise<{ regular: ArrayBuffer; bold: ArrayBuffer }> {
  if (!fontsReady) {
    fontsReady = (async () => {
      const dir = path.resolve(process.cwd(), 'src/assets/fonts');
      const [regularBuf, boldBuf] = await Promise.all([
        readFile(path.join(dir, 'og-google-sans-400.ttf')),
        readFile(path.join(dir, 'og-google-sans-700.ttf')),
      ]);
      return {
        regular: regularBuf.buffer.slice(regularBuf.byteOffset, regularBuf.byteOffset + regularBuf.byteLength),
        bold: boldBuf.buffer.slice(boldBuf.byteOffset, boldBuf.byteOffset + boldBuf.byteLength),
      };
    })();
  }
  return fontsReady;
}

function avatarSvg(size: number) {
  return {
    type: 'svg',
    props: {
      width: size,
      height: size,
      viewBox: '0 0 460 460',
      children: [
        { type: 'rect', props: { width: 460, height: 460, fill: '#5c5c5c' } },
        { type: 'path', props: { d: AVATAR_MID, fill: '#3b3b3b' } },
        { type: 'path', props: { d: AVATAR_DARK, fill: '#000000' } },
      ],
    },
  };
}

/** Render a 1200x630 Material 3 Expressive PNG banner for any site page. */
export async function renderOgPng(page: OgPage): Promise<Uint8Array> {
  const [, fonts] = await Promise.all([ensureWasm(), loadFonts()]);
  const theme = ROLES[page.role];
  const title = clip(page.title, 58);
  const subtitle = clip(page.subtitle, 118);
  const titleSize = title.length <= 18 ? 72 : title.length <= 34 ? 60 : 50;

  const decorPath = shapePath(page.decorShape);
  const badgePath = shapePath(page.shape);

  const tree = {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '1200px',
        height: '630px',
        backgroundColor: '#1a1313',
        fontFamily: 'Google Sans Flex',
      },
      children: {
        type: 'div',
        props: {
          style: {
            position: 'relative',
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'space-between',
            width: '1148px',
            height: '578px',
            padding: '42px 48px',
            borderRadius: '44px',
            backgroundColor: theme.container,
            color: theme.onContainer,
            overflow: 'hidden',
          },
          children: [
            // Soft ambient Material 3 shape in top-right background
            {
              type: 'svg',
              props: {
                width: 480,
                height: 480,
                viewBox: '0 0 1 1',
                style: {
                  position: 'absolute',
                  top: '-120px',
                  right: '-90px',
                  opacity: 0.2,
                },
                children: {
                  type: 'path',
                  props: { d: decorPath, fill: theme.accent },
                },
              },
            },
            // Secondary subtle bottom-left Material shape accent
            {
              type: 'svg',
              props: {
                width: 240,
                height: 240,
                viewBox: '0 0 1 1',
                style: {
                  position: 'absolute',
                  bottom: '-110px',
                  left: '-50px',
                  opacity: 0.1,
                },
                children: {
                  type: 'path',
                  props: { d: badgePath, fill: theme.accent },
                },
              },
            },
            // Left content column
            {
              type: 'div',
              props: {
                style: {
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  width: '740px',
                },
                children: [
                  // Top brand + kicker row
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                      },
                      children: [
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              width: '44px',
                              height: '44px',
                              borderRadius: '13px',
                              overflow: 'hidden',
                            },
                            children: avatarSvg(44),
                          },
                        },
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              fontSize: '26px',
                              fontWeight: 700,
                              letterSpacing: '-0.02em',
                              color: theme.onContainer,
                            },
                            children: 'Varifocal',
                          },
                        },
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              padding: '8px 18px',
                              borderRadius: '999px',
                              backgroundColor: 'rgba(26, 19, 19, 0.36)',
                              color: theme.onContainer,
                              fontSize: '18px',
                              fontWeight: 700,
                            },
                            children: page.kicker,
                          },
                        },
                      ],
                    },
                  },
                  // Main title + subtitle
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '16px',
                      },
                      children: [
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              fontSize: `${titleSize}px`,
                              fontWeight: 700,
                              lineHeight: 1.05,
                              letterSpacing: '-0.03em',
                              color: '#fff6f5',
                            },
                            children: title,
                          },
                        },
                        {
                          type: 'div',
                          props: {
                            style: {
                              display: 'flex',
                              fontSize: '24px',
                              fontWeight: 400,
                              lineHeight: 1.38,
                              color: theme.onContainer,
                              opacity: 0.9,
                            },
                            children: subtitle,
                          },
                        },
                      ],
                    },
                  },
                  // Bottom contextual pills
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                      },
                      children: page.pills.slice(0, 3).map((pill, i) => ({
                        type: 'div',
                        props: {
                          style: {
                            display: 'flex',
                            padding: '10px 22px',
                            borderRadius: '999px',
                            backgroundColor: i === 0 ? theme.badgeBg : 'rgba(26, 19, 19, 0.38)',
                            color: i === 0 ? theme.badgeFg : theme.onContainer,
                            fontSize: '19px',
                            fontWeight: 700,
                          },
                          children: pill,
                        },
                      })),
                    },
                  },
                ],
              },
            },
            // Right visual badge stage
            {
              type: 'div',
              props: {
                style: {
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '270px',
                },
                children: [
                  { type: 'div', props: { style: { display: 'flex', height: '12px' } } },
                  // Scalloped Material shape + circular grey Varifocal avatar layered cleanly on top
                  {
                    type: 'div',
                    props: {
                      style: {
                        position: 'relative',
                        display: 'flex',
                        width: '248px',
                        height: '248px',
                      },
                      children: [
                        {
                          type: 'svg',
                          props: {
                            width: 248,
                            height: 248,
                            viewBox: '0 0 1 1',
                            style: { position: 'absolute', top: '0px', left: '0px' },
                            children: {
                              type: 'path',
                              props: { d: badgePath, fill: page.greyHalo ? '#707070' : theme.accent },
                            },
                          },
                        },
                        {
                          type: 'div',
                          props: {
                            style: {
                              position: 'absolute',
                              top: '31px',
                              left: '31px',
                              display: 'flex',
                              width: '186px',
                              height: '186px',
                              borderRadius: '999px',
                              overflow: 'hidden',
                              border: `6px solid ${theme.container}`,
                              backgroundColor: '#5c5c5c',
                            },
                            children: avatarSvg(174),
                          },
                        },
                      ],
                    },
                  },
                  // Route path pill at bottom right
                  {
                    type: 'div',
                    props: {
                      style: {
                        display: 'flex',
                        padding: '8px 16px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(26, 19, 19, 0.34)',
                        color: theme.onContainer,
                        fontSize: '16px',
                        fontWeight: 400,
                        opacity: 0.92,
                      },
                      children: clip(page.routeLabel, 30),
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    },
  };

  const svg = await satori(tree as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Google Sans Flex', data: fonts.regular, weight: 400, style: 'normal' },
      { name: 'Google Sans Flex', data: fonts.bold, weight: 700, style: 'normal' },
    ],
  });

  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } });
  return resvg.render().asPng();
}
