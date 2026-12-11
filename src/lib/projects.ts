// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import type { ShapeName } from './shapes';

export type ProjectOrg = 'a12s-dev' | 'themiddlezone' | 'varifocal';
export type ProjectKind = 'android' | 'web' | 'tools';

export interface ProjectMeta {
  id: string;
  name: string;
  repo: string;
  org: ProjectOrg;
  kind: ProjectKind;
  /** Shown in the curated org-projects section on /about/. */
  noteworthyOrg: boolean;
  /** Material 3 accent role on cards. */
  role: 'primary' | 'secondary' | 'tertiary';
  icon: string;
  shape: ShapeName;
  summary: string;
  description: string;
  /** Short personal aside shown in the detail popup. */
  note: string;
  stack: string[];
  /** Optional in-site destination (e.g. ROM/kernel downloads). */
  internalHref?: string;
  internalLabel?: string;
  fallbackLanguage?: string;
}

/**
 * Project catalog across a12s-dev, themiddlezone and varifocal.
 * Live stats (stars, forks, language, last push) get merged in from
 * the github-portfolio collection at build time.
 */
export const projectCatalog: ProjectMeta[] = [
  {
    id: 'a12s-lineageos',
    name: 'LineageOS 24.0 & Evolution X (a12s)',
    repo: 'a12s-dev/android_device_samsung_a12s',
    org: 'a12s-dev',
    kind: 'android',
    noteworthyOrg: true,
    role: 'primary',
    icon: 'android',
    shape: 'Cookie9Sided',
    summary: 'Android 17 device tree for the Exynos 850 Samsung Galaxy A12 (SM-A127F).',
    description:
      'Device tree building LineageOS 24.0 and Evolution X 12.4 for the Exynos 850 Galaxy A12, with source-built N23 Camera HAL3, native Gralloc4, AIDL Codec2, and SELinux enforcing.',
    note: 'Samsung stopped updating this phone years ago, yet Android 17 runs on it anyway.',
    stack: ['LineageOS 24.0', 'Evolution X 12.4', 'Android 17', 'Exynos 850'],
    internalHref: '/projects/android/a12s/roms/',
    internalLabel: 'View ROM builds',
    fallbackLanguage: 'Makefile',
  },
  {
    id: 'muru-kernel',
    name: 'Muru Kernel (a12s)',
    repo: 'a12s-dev/muru',
    org: 'a12s-dev',
    kind: 'android',
    noteworthyOrg: true,
    role: 'tertiary',
    icon: 'memory',
    shape: 'Sunny',
    summary: 'Linux 4.19.325 kernel with Clang ThinLTO, KernelSU-Next v3.4.2, and SuSFS v1.5.5.',
    description:
      'Custom performance and battery-balanced Exynos 850 kernel for LineageOS 24.0 and Evolution X 12.4, built with Clang 22.0.2 ThinLTO, 8 ms PELT, 16 ms Mali DVFS polling, and manual-hook KernelSU-Next.',
    note: 'Fits cleanly inside the Exynos 850 EL3 .text window without breaking write protection.',
    stack: ['Linux 4.19', 'Clang ThinLTO', 'KernelSU-Next', 'SuSFS'],
    internalHref: '/projects/android/a12s/kernels/',
    internalLabel: 'View kernel builds',
    fallbackLanguage: 'C',
  },
  {
    id: 'exynos850-kernel',
    name: 'Exynos 850 Kernel + SukiSU',
    repo: 'a12s-dev/android_kernel_samsung_exynos850',
    org: 'a12s-dev',
    kind: 'android',
    noteworthyOrg: true,
    role: 'tertiary',
    icon: 'memory',
    shape: 'Sunny',
    summary: 'Custom Exynos 850 Linux kernel with SukiSU Ultra root support.',
    description:
      'Daily-driver Exynos 850 kernel tree. Bundles touch firmware for non-BOE panels, builds camera DTBOs in GitHub Actions, and packages full Image, DTB, and DTBO flashable zips with SukiSU Ultra.',
    note: 'Fixing touch on non-BOE panels took more kernel rebuilds than I care to count.',
    stack: ['Linux Kernel', 'C', 'SukiSU Ultra', 'DTBO'],
    internalHref: '/projects/android/a12s/kernels/',
    internalLabel: 'View kernel builds',
    fallbackLanguage: 'C',
  },
  {
    id: 'a12s-common',
    name: 'Exynos 850 Common Tree',
    repo: 'a12s-dev/android_device_samsung_a12s-common',
    org: 'a12s-dev',
    kind: 'android',
    noteworthyOrg: true,
    role: 'secondary',
    icon: 'build',
    shape: 'Gem',
    summary: 'Shared HALs, C shims, SELinux policy, and early-boot logging.',
    description:
      'Shared Exynos 850 platform layer underneath a12s builds, including custom C shims for crypto, DSMS, and sensorndkbridge, Android 16 SELinux rules, SoundBooster wiring, and an early-boot /cache logger.',
    note: 'Yes, debugging silent bootloops really did involve dumping early logs straight into /cache.',
    stack: ['C', 'SELinux', 'Android HALs', 'Shims'],
    fallbackLanguage: 'C',
  },
  {
    id: 'parfocal',
    name: 'Parfocal',
    repo: 'themiddlezone/parfocal',
    org: 'themiddlezone',
    kind: 'web',
    noteworthyOrg: true,
    role: 'primary',
    icon: 'terminal',
    shape: 'Clover4Leaf',
    summary: 'Self-hosted server management application built with Astro and Go.',
    description:
      'A TheMiddleZone project pairing a Go backend with an Astro interface to make managing self-hosted services fast and predictable.',
    note: 'Named after parfocal lenses, which stay in focus while zooming in or out.',
    stack: ['Astro', 'Go', 'TypeScript'],
    fallbackLanguage: 'TypeScript',
  },
  {
    id: 'varifocal-site',
    name: 'Varifocal Site (a12s-dev/o)',
    repo: 'a12s-dev/o',
    org: 'a12s-dev',
    kind: 'web',
    noteworthyOrg: true,
    role: 'secondary',
    icon: 'deployed_code',
    shape: 'Arch',
    summary: 'Static Astro and Starlight hub for ROM builds, install guides, and GitHub repos.',
    description:
      'Static Astro and Starlight site built with Material 3 tokens, build-time GitHub release and commit syncing, SHA-256 verification, and Pagefind search.',
    note: 'No backend servers required. Every release, commit, and contribution square syncs at build time.',
    stack: ['Astro', 'Starlight', 'TypeScript', 'M3 Expressive'],
    internalHref: '/docs/',
    internalLabel: 'Read documentation',
    fallbackLanguage: 'Astro',
  },
  {
    id: 'a12s-vendor',
    name: 'Galaxy A12 Vendor Blobs',
    repo: 'a12s-dev/proprietary_vendor_samsung_a12s',
    org: 'a12s-dev',
    kind: 'android',
    noteworthyOrg: false,
    role: 'secondary',
    icon: 'folder_zip',
    shape: 'Pill',
    summary: 'Proprietary Samsung blobs, audio and sensor libraries, and VNDK files.',
    description:
      'Extracted Samsung vendor tree for SM-A127F on LineageOS 23.2, providing virtual proximity HAL, audio and sensor libraries, and cleaned firmware stripped of unrelated a21s files.',
    note: 'Quietly evicting stray a21s blobs until the tree actually belongs to the A12s.',
    stack: ['Vendor Tree', 'Makefiles', 'Android VNDK'],
    fallbackLanguage: 'Makefile',
  },
  {
    id: 'a12s-manifests',
    name: 'a12s-dev Local Manifests',
    repo: 'a12s-dev/local_manifests',
    org: 'a12s-dev',
    kind: 'tools',
    noteworthyOrg: false,
    role: 'tertiary',
    icon: 'description',
    shape: 'Pentagon',
    summary: 'Local manifest XML to sync all Galaxy A12 trees together.',
    description:
      'Drop-in local manifest XML that pulls the device, common, vendor, and kernel repositories in one repo sync.',
    note: 'Drop it into .repo/local_manifests, run repo sync, and go make tea.',
    stack: ['Repo Manifest', 'XML', 'LineageOS'],
    fallbackLanguage: 'XML',
  },
  {
    id: 'exynos850-gki',
    name: 'Exynos 850 5.10 GKI Bring-up',
    repo: 'varifocal/android_kernel_samsung_exynos850-5.10-gki',
    org: 'varifocal',
    kind: 'android',
    noteworthyOrg: false,
    role: 'tertiary',
    icon: 'science',
    shape: 'Cookie4Sided',
    summary: 'Experimental android13-5.10-lts GKI kernel tree for A12s and M12.',
    description:
      'Experimental 5.10 LTS GKI kernel tree targeting Exynos 850 devices (Galaxy A12 and M12) to explore newer kernel support on the platform.',
    note: 'No promises it boots on the first try, which is half the reason it exists.',
    stack: ['Linux 5.10', 'GKI', 'Exynos 850', 'C'],
    fallbackLanguage: 'C',
  },
  {
    id: 'heimdall-termux',
    name: 'Heimdall for Termux',
    repo: 'varifocal/heimdall-termux',
    org: 'varifocal',
    kind: 'tools',
    noteworthyOrg: false,
    role: 'primary',
    icon: 'bolt',
    shape: 'Arrow',
    summary: 'Patched Heimdall build for flashing Samsung devices from Termux over USB.',
    description:
      'Heimdall patched in C++ to operate inside non-rooted Termux via termux-usb, enabling Odin-protocol flashing from another Android device without a PC.',
    note: 'Flashing one Samsung phone from another phone in Termux never stops feeling slightly illegal.',
    stack: ['C++', 'Termux', 'libusb', 'Odin Protocol'],
    fallbackLanguage: 'C++',
  },
  {
    id: 'm12-bringup',
    name: 'Galaxy M12 Bring-up Trees',
    repo: 'varifocal/android_device_samsung_m12-common',
    org: 'varifocal',
    kind: 'android',
    noteworthyOrg: false,
    role: 'secondary',
    icon: 'smartphone',
    shape: 'SoftBurst',
    summary: 'Exynos 850 bring-up trees adapted for the Samsung Galaxy M12.',
    description:
      'Device and vendor bring-up trees for the Samsung Galaxy M12, reusing platform fixes and hardware configuration developed for the Galaxy A12.',
    note: 'Same Exynos 850 silicon underneath, so most platform fixes travel well.',
    stack: ['Exynos 850', 'Makefiles', 'Bring-up'],
    fallbackLanguage: 'Makefile',
  },
];

export interface RepoSnapshot {
  fullName: string;
  name: string;
  owner: string;
  htmlUrl: string;
  homepage: string | null;
  description: string | null;
  fork: boolean;
  archived: boolean;
  language: string | null;
  stars: number;
  forks: number;
  topics: string[];
  pushedAt: string;
  defaultBranch: string;
}

/** Meta/profile repos excluded from the dynamic projects grid. */
export const hiddenProjectRepos = new Set([
  'a12s-dev/.github',
  'themiddlezone/.github',
  'varifocal/.github',
  'varifocal/varifocal.github.io',
]);

const RANDOM_SHAPES: readonly ShapeName[] = [
  'Cookie9Sided',
  'Cookie12Sided',
  'Cookie4Sided',
  'Sunny',
  'Gem',
  'Clover4Leaf',
  'SoftBurst',
  'Arch',
  'Pill',
  'Pentagon',
  'Arrow',
];

const RANDOM_ROLES: readonly ('primary' | 'secondary' | 'tertiary')[] = [
  'primary',
  'secondary',
  'tertiary',
];

// Strictly limited to icons subsetted in scripts/fonts.sh.
const FALLBACK_ICONS: readonly string[] = [
  'deployed_code',
  'terminal',
  'build',
  'bolt',
  'science',
  'memory',
  'folder',
  'description',
  'construction',
];

const FORK_NOTES: readonly string[] = [
  'Forked and tweaked to fit my own setup and workflow.',
  'Upstream repo with my own patches and experiments layered on top.',
  'Tracked as a fork so I can rebase changes cleanly whenever upstream moves.',
];

const ANDROID_NOTES: readonly string[] = [
  'Another piece of the Android bring-up puzzle, one commit closer to a calm daily driver.',
  'Synced automatically by GitHub Actions whenever new device tree changes land.',
  'Part of keeping older hardware running clean, current Android.',
];

const GENERAL_NOTES: readonly string[] = [
  'Pulled straight from GitHub at build time. Check the commit log for what changed last.',
  'Open source on GitHub, complete with whatever commit messages made sense at midnight.',
  'Built from the terminal and synced automatically whenever GitHub Actions rebuilds this site.',
  'Card generated from repository metadata. Open Code to inspect the source directly.',
];

const ACRONYMS = new Map<string, string>([
  ['aosp', 'AOSP'],
  ['gsi', 'GSI'],
  ['gki', 'GKI'],
  ['twrp', 'TWRP'],
  ['rom', 'ROM'],
  ['roms', 'ROMs'],
  ['usb', 'USB'],
  ['cli', 'CLI'],
  ['api', 'API'],
  ['ui', 'UI'],
  ['os', 'OS'],
  ['xml', 'XML'],
  ['dtbo', 'DTBO'],
  ['hal', 'HAL'],
  ['ksu', 'KSU'],
  ['sm', 'SM'],
  ['los', 'LOS'],
  ['a12s', 'A12s'],
  ['m12', 'M12'],
  ['k8', 'K8'],
  ['ndk', 'NDK'],
  ['vndk', 'VNDK'],
]);

/** Deterministic FNV-1a 32-bit hash so auto-generated cards feel varied yet stay stable across builds. */
function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function pick<T>(list: readonly T[], seed: number): T {
  return list[seed % list.length]!;
}

export function normalizeProjectOrg(owner: string): ProjectOrg {
  const lower = owner.toLowerCase();
  if (lower === 'a12s-dev' || lower === 'themiddlezone') return lower;
  return 'varifocal';
}

function humanizeRepoName(name: string): string {
  return name
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => {
      const lower = word.toLowerCase();
      const acronym = ACRONYMS.get(lower);
      if (acronym) return acronym;
      if (/^[a-z]\d+[a-z]?$/i.test(word)) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function inferKind(repo: RepoSnapshot): ProjectKind {
  const haystack = `${repo.name} ${repo.description ?? ''} ${repo.topics.join(' ')} ${repo.owner}`.toLowerCase();
  if (
    repo.owner.toLowerCase() === 'a12s-dev' ||
    /\b(android|lineage|kernel|exynos|samsung|device|vendor|twrp|gsi|gki|recovery|magisk|sukisu|root|marino)\b/.test(
      haystack,
    )
  ) {
    return 'android';
  }
  if (
    /\b(astro|web|site|html|css|react|svelte|nextjs|docs|blog|frontend|dashboard|parfocal)\b/.test(haystack) ||
    repo.language === 'Astro' ||
    repo.language === 'TypeScript' ||
    repo.language === 'HTML' ||
    repo.language === 'CSS'
  ) {
    return 'web';
  }
  return 'tools';
}

function inferIcon(repo: RepoSnapshot, kind: ProjectKind, seed: number): string {
  const haystack = `${repo.name} ${repo.description ?? ''} ${repo.topics.join(' ')}`.toLowerCase();
  if (/\b(kernel|exynos|gki|dtbo|linux)\b/.test(haystack)) return 'memory';
  if (/\b(device|phone|samsung|lenovo|marino|a12|m12|gsi|rom|lineage)\b/.test(haystack)) return 'android';
  if (/\b(guide|docs|wiki|manifest|readme)\b/.test(haystack)) return 'menu_book';
  if (/\b(twrp|recovery|vendor|blob|zip)\b/.test(haystack)) return 'folder_zip';
  if (/\b(usb|flash|heimdall|odin|termux|fastboot)\b/.test(haystack)) return 'bolt';
  if (/\b(test|exp|lab|proto|sandbox)\b/.test(haystack)) return 'science';
  if (kind === 'web') return pick(['deployed_code', 'terminal', 'bolt'] as const, seed);
  if (kind === 'android') return pick(['android', 'smartphone', 'build', 'memory'] as const, seed);
  return pick(FALLBACK_ICONS, seed);
}

/**
 * Generates a full M3 Expressive card definition for any GitHub repository
 * that does not have a hand-written entry in `projectCatalog`.
 */
export function synthesizeProject(repo: RepoSnapshot): ProjectMeta {
  const key = repo.fullName.toLowerCase();
  const h1 = hashString(key);
  const h2 = hashString(`${key}:role`);
  const h3 = hashString(`${key}:icon`);
  const h4 = hashString(`${key}:note`);

  const org = normalizeProjectOrg(repo.owner);
  const kind = inferKind(repo);
  const shape = pick(RANDOM_SHAPES, h1);
  const role = pick(RANDOM_ROLES, h2);
  const icon = inferIcon(repo, kind, h3);

  const cleanDesc = repo.description?.replace(/\s*\u2014\s*/g, ', ').trim();
  const langPhrase = repo.language ? `${repo.language} ` : '';
  const summary = cleanDesc
    ? cleanDesc.length > 110
      ? `${cleanDesc.slice(0, 107).trimEnd()}…`
      : cleanDesc
    : repo.fork
      ? `Forked ${langPhrase}repository under ${repo.owner}.`
      : `${langPhrase ? `${langPhrase}repository` : 'Open-source repository'} under ${repo.owner}.`;

  const description =
    cleanDesc ??
    (repo.fork
      ? `Forked ${langPhrase}project maintained under ${repo.owner} on the ${repo.defaultBranch} branch.`
      : `Public ${langPhrase}repository hosted under ${repo.owner} (default branch: ${repo.defaultBranch}).`);

  const notePool = repo.fork ? FORK_NOTES : kind === 'android' ? ANDROID_NOTES : GENERAL_NOTES;
  const note = pick(notePool, h4);

  const stackSet = new Set<string>();
  if (repo.language) stackSet.add(repo.language);
  for (const topic of repo.topics.slice(0, 4)) {
    stackSet.add(humanizeRepoName(topic));
  }
  if (repo.fork) stackSet.add('Fork');
  if (repo.archived) stackSet.add('Archived');
  if (stackSet.size === 0) stackSet.add(orgInfo[org].label);

  const id = repo.fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return {
    id,
    name: humanizeRepoName(repo.name),
    repo: repo.fullName,
    org,
    kind,
    noteworthyOrg: false,
    role,
    icon,
    shape,
    summary,
    description,
    note,
    stack: [...stackSet],
    fallbackLanguage: repo.language ?? undefined,
  };
}

export const orgInfo: Record<ProjectOrg, { label: string; href: string; tagline: string }> = {
  'a12s-dev': {
    label: 'a12s-dev',
    href: 'https://github.com/a12s-dev',
    tagline: 'ROMs, kernels, recoveries, and device trees for the Galaxy A12.',
  },
  themiddlezone: {
    label: 'TheMiddleZone',
    href: 'https://github.com/themiddlezone',
    tagline: 'Parfocal and self-hosted web software projects.',
  },
  varifocal: {
    label: 'Personal',
    href: 'https://github.com/varifocal',
    tagline: 'Kernel experiments, Termux flashing tools, and personal repositories.',
  },
};
