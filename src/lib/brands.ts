// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/** Brand identifiers matched to Android ROMs, recoveries, kernels, and packages. */
export type ReleaseBrand =
  | 'lineageos'
  | 'evox'
  | 'infinity'
  | 'crdroid'
  | 'penguin'
  | 'muru'
  | 'sukisu'
  | 'kernelsu'
  | 'twrp'
  | 'magisk'
  | 'gapps'
  | 'tool';

export const releaseBrandMeta: Record<ReleaseBrand, { label: string }> = {
  lineageos: { label: 'LineageOS' },
  evox: { label: 'Evolution X' },
  infinity: { label: 'Project Infinity X' },
  crdroid: { label: 'crDroid' },
  penguin: { label: 'Penguin OS' },
  muru: { label: 'Muru' },
  sukisu: { label: 'SukiSU Ultra' },
  kernelsu: { label: 'KernelSU' },
  twrp: { label: 'TWRP' },
  magisk: { label: 'Magisk & Zygisk' },
  gapps: { label: 'GApps' },
  tool: { label: 'Android Package' },
};

/** Grouping identifiers for category and extra-file subpages; unrecognized items fall into 'uncategorized'. */
export type ReleaseGroupId = Exclude<ReleaseBrand, 'tool'> | 'uncategorized';

export const releaseGroupOrder: ReleaseGroupId[] = [
  'lineageos',
  'evox',
  'infinity',
  'crdroid',
  'penguin',
  'muru',
  'sukisu',
  'kernelsu',
  'twrp',
  'magisk',
  'gapps',
  'uncategorized',
];

export const releaseGroupMeta: Record<
  ReleaseGroupId,
  { label: string; desc: string; role: 'primary' | 'secondary' | 'tertiary' }
> = {
  lineageos: { label: 'LineageOS', desc: 'LineageOS builds and packages.', role: 'primary' },
  evox: { label: 'Evolution X', desc: 'Evolution X ROM builds.', role: 'secondary' },
  infinity: { label: 'Project Infinity X', desc: 'Project Infinity X ROM builds.', role: 'tertiary' },
  crdroid: { label: 'crDroid', desc: 'crDroid ROM builds.', role: 'primary' },
  penguin: { label: 'Penguin OS', desc: 'Penguin OS ROM builds.', role: 'secondary' },
  muru: { label: 'Muru', desc: 'Muru custom kernel releases.', role: 'tertiary' },
  sukisu: { label: 'SukiSU Ultra', desc: 'SukiSU Ultra kernel builds.', role: 'primary' },
  kernelsu: { label: 'KernelSU', desc: 'KernelSU-Next, SuSFS, and kernel-level root tools.', role: 'secondary' },
  twrp: { label: 'TWRP', desc: 'Team Win Recovery Project images.', role: 'primary' },
  magisk: { label: 'Magisk & Zygisk', desc: 'Magisk, ReZygisk, NeoZygisk, Vector, and root modules for Magisk and KernelSU.', role: 'primary' },
  gapps: { label: 'GApps', desc: 'MindTheGapps (Android 13-17), OpenGApps, and Play Services helpers.', role: 'tertiary' },
  uncategorized: { label: 'No category', desc: 'Uncategorized builds, files, and utilities.', role: 'secondary' },
};

/** Detects the best matching Android project logo from a release title, tag, or category. */
export function detectReleaseBrand(text: string, fallbackCategory?: string): ReleaseBrand {
  const s = text.toLowerCase();
  if (/\b(gapps|deviceid|nikgapps|mindthegapps|opengapps)\b/.test(s)) return 'gapps';
  if (/\b(twrp|team\s?win)\b/.test(s)) return 'twrp';
  if (/\b(rezygisk|neozygisk|zygisk|lsposed|vector|playintegrity|trickystore|magisk)\b/.test(s)) return 'magisk';
  if (/\b(muru|vmuru)\b/.test(s)) return 'muru';
  if (/\b(susfs|susfs4ksu)\b/.test(s)) return 'kernelsu';
  if (/\b(evolution\s?x|evox)\b/.test(s)) return 'evox';
  if (/\b(infinity[\s-]?x|project\s?infinity)\b/.test(s)) return 'infinity';
  if (/\b(crdroid)\b/.test(s)) return 'crdroid';
  if (/\b(penguin([\s-]?os)?)\b/.test(s)) return 'penguin';
  if (/\b(lineageos|lineage|los\s?\d+)\b/.test(s)) return 'lineageos';
  if (/\b(muru)\b/.test(s)) return 'muru';
  if (/\b(sukisu)\b/.test(s)) return 'sukisu';
  if (/\b(kernelsu|ksun|ksu)\b/.test(s)) return 'kernelsu';
  if (fallbackCategory === 'recoveries') return 'twrp';
  if (fallbackCategory === 'kernels') return 'kernelsu';
  return 'tool';
}

/** Detects the release group for category/more grouping, falling back to 'uncategorized'. */
export function detectReleaseGroup(text: string): ReleaseGroupId {
  const brand = detectReleaseBrand(text);
  return brand === 'tool' ? 'uncategorized' : brand;
}

export function groupLogoBrand(group: ReleaseGroupId): ReleaseBrand | null {
  return group === 'uncategorized' ? null : group;
}
