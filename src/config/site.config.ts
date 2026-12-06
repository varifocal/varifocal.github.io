// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Single source of truth for Varifocal's site identity, navigation tabs,
 * footer links, quick jumps, Starlight docs/blog chrome, and sidebar structure.
 *
 * To add a new top-level section, footer link, quick jump, or sidebar entry,
 * edit this file once and every nav bar, footer, header chip, search dialog,
 * and 404 destination updates automatically.
 */

import type { ShapeName } from '../lib/shapes';

export const site = {
  name: 'Varifocal',
  tagline: 'Android ROMs, kernels, and open-source tools',
  description:
    'LineageOS 24.0, Evolution X 12.4, Muru and SukiSU kernels, install guides, and open-source tools by Varifocal (a12s-dev / TheMiddleZone).',
  author: 'varifocal',
  email: 'varifocall@gmail.com',
  repo: 'https://github.com/varifocal/varifocal.github.io',
  sourceUrl: 'https://github.com/varifocal/varifocal.github.io',
  editBaseUrl: 'https://github.com/varifocal/varifocal.github.io/edit/main/src/content/docs/',
  issuesUrl: 'https://github.com/varifocal/varifocal.github.io/issues',
  pullsUrl: 'https://github.com/varifocal/varifocal.github.io/pulls',
  license: 'GNU AGPLv3',
  licenseUrl: 'https://github.com/varifocal/varifocal.github.io/blob/main/LICENSE',
  org: 'https://github.com/a12s-dev',
} as const;

/**
 * Master maintenance mode toggle.
 * When `enabled` is true, `npm run build` and GitHub Actions skip compiling
 * Astro/Starlight components and emit only a standalone Material 3 Expressive
 * maintenance screen to `dist/`.
 */
export const maintenance = {
  enabled: false,
  title: 'Site is being reworked',
  message: 'Sorry for the disappointing visit. We are reworking things behind the scenes and will be back shortly.',
  eta: '',
} as const;

/**
 * Disfora embedded comments configuration (guest comments enabled in Disfora
 * dashboard, floating auth button disabled, isolated per-page threads).
 *
 * Domain verification is served via `.well-known/disfora-verify.txt`.
 */
export const disfora = {
  enabled: true,
  scriptSrc: 'https://disfora.com/public/disfora.js',
} as const;

/**
 * Public read-only Cloudinary viewer config for the Blog Image Board.
 *
 * SECURITY: Never put a Cloudinary API Secret in client JS or git.
 * Instead, set your public `cloudName` here and uncheck "Resource list" under
 * Cloudinary Settings -> Security -> Restricted media types. The viewer pulls
 * tagged images dynamically at runtime from:
 *   https://res.cloudinary.com/<cloudName>/image/list/<tag>.json
 */
export const cloudinary = {
  cloudName: 'h427vdbw',
  boardTag: 'board',
} as const;

export const socials = [
  { label: 'GitHub', href: 'https://github.com/varifocal', handle: 'github.com/varifocal', icon: 'github' },
  { label: 'Telegram', href: 'https://t.me/Varifocal', handle: 't.me/Varifocal', icon: 'telegram' },
  { label: 'Discord', href: 'https://discord.gg/rmVETGuNx6', handle: 'discord.gg/rmVETGuNx6', icon: 'discord' },
  { label: 'Email', href: `mailto:${site.email}`, handle: site.email, icon: 'mail' },
] as const;

/** Destinations in the floating bottom toolbar, in order. */
export const sections = [
  { id: 'home', label: 'Home', icon: 'home', href: '/' },
  { id: 'projects', label: 'Projects', icon: 'deployed_code', href: '/projects/' },
  { id: 'android', label: 'Android', icon: 'android', href: '/projects/android/' },
  { id: 'docs', label: 'Docs', icon: 'menu_book', href: '/docs/' },
  { id: 'blog', label: 'Blog', icon: 'description', href: '/blog/' },
  { id: 'about', label: 'About', icon: 'info', href: '/about/' },
] as const;

export type SectionId = (typeof sections)[number]['id'];

/** Full list of pages shown in the site footer. */
export const footerPages = [
  { label: 'Home', href: '/' },
  { label: 'Projects', href: '/projects/' },
  { label: 'Android ROMs', href: '/projects/android/' },
  { label: 'Docs', href: '/docs/' },
  { label: 'Blog', href: '/blog/' },
  { label: 'Changelog', href: '/changelog/' },
  { label: 'FAQ', href: '/faq/' },
  { label: 'Support', href: '/support/' },
  { label: 'About', href: '/about/' },
] as const;

/** Shared quick-jump cards used in SearchDialog and the 404 page. */
export interface QuickDestination {
  label: string;
  sub: string;
  href: string;
  icon: string;
  shape: ShapeName;
  role: 'primary' | 'secondary' | 'tertiary';
}

export const quickDestinations: readonly QuickDestination[] = [
  {
    label: 'Android ROMs',
    sub: 'Galaxy A12 & Lenovo K8 Plus builds',
    href: '/projects/android/',
    icon: 'android',
    shape: 'Cookie9Sided',
    role: 'primary',
  },
  {
    label: 'Install guides',
    sub: 'Unlock, TWRP, root & GSI walkthroughs',
    href: '/docs/',
    icon: 'menu_book',
    shape: 'Clover4Leaf',
    role: 'secondary',
  },
  {
    label: 'Blog',
    sub: 'Bring-up notes, fixes & release write-ups',
    href: '/blog/',
    icon: 'description',
    shape: 'SoftBurst',
    role: 'tertiary',
  },
  {
    label: 'Projects',
    sub: 'GitHub repos & recent commits',
    href: '/projects/',
    icon: 'deployed_code',
    shape: 'Sunny',
    role: 'secondary',
  },
  {
    label: 'FAQ & Support',
    sub: 'Common flashing questions & fixes',
    href: '/faq/',
    icon: 'help',
    shape: 'Gem',
    role: 'primary',
  },
] as const;

/** Starlight top-bar chip + PageTitle hero metadata keyed by route prefix. */
export interface StarlightSectionMeta {
  prefix: string;
  label: string;
  sub: string;
  kicker: string;
  icon: string;
  role: 'primary' | 'secondary' | 'tertiary';
  shape: ShapeName;
  to: ShapeName;
  transitionName: string;
  href?: string;
}

export const starlightSections: readonly StarlightSectionMeta[] = [
  {
    prefix: '/blog/',
    label: 'Blog',
    sub: 'Build notes',
    kicker: 'Blog · Varifocal',
    icon: 'description',
    role: 'tertiary',
    shape: 'SoftBurst',
    to: 'Cookie12Sided',
    transitionName: 'section-blog',
    href: '/blog/',
  },
  {
    prefix: '/faq/',
    label: 'FAQ',
    sub: 'Common questions',
    kicker: 'Common questions · FAQ',
    icon: 'help',
    role: 'secondary',
    shape: 'Clover4Leaf',
    to: 'Cookie12Sided',
    transitionName: 'section-faq',
  },
  {
    prefix: '/changelog/',
    label: 'Changelog',
    sub: 'All releases',
    kicker: 'Release timeline · Changelog',
    icon: 'history',
    role: 'secondary',
    shape: 'Gem',
    to: 'Sunny',
    transitionName: 'section-changelog',
  },
  {
    prefix: '/support/',
    label: 'Support',
    sub: 'Reach out',
    kicker: 'Get help · Bug reports',
    icon: 'favorite',
    role: 'tertiary',
    shape: 'Sunny',
    to: 'Cookie12Sided',
    transitionName: 'section-support',
  },
  {
    prefix: '/docs/',
    label: 'Docs',
    sub: 'Install guides',
    kicker: 'Install guides · Docs',
    icon: 'menu_book',
    role: 'primary',
    shape: 'Cookie9Sided',
    to: 'Sunny',
    transitionName: 'section-docs',
    href: '/docs/',
  },
] as const;

/** Resolve the matching Starlight section theme for a stripped path. */
export function starlightSectionFor(path: string): StarlightSectionMeta {
  return starlightSections.find((item) => path.startsWith(item.prefix)) ?? starlightSections[starlightSections.length - 1]!;
}

/** Which floating toolbar item a path belongs to, ignoring the base path. */
export function sectionFor(path: string): SectionId {
  if (path.startsWith('/about/')) return 'about';
  if (path.startsWith('/blog/')) return 'blog';
  if (path.startsWith('/projects/android/')) return 'android';
  if (path.startsWith('/projects/')) return 'projects';
  if (
    path.startsWith('/docs/') ||
    path.startsWith('/faq/') ||
    path.startsWith('/changelog/') ||
    path.startsWith('/support/')
  ) {
    return 'docs';
  }
  return 'home';
}

/** Build the direct GitHub Edit URL for any Starlight content file. */
export function githubEditUrl(filePath: string): string {
  const clean = filePath.replace(/^\/+/, '').replace(/^src\/content\/docs\//, '');
  return `${site.editBaseUrl}${clean}`;
}
