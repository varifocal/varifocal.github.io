// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

import { detectReleaseBrand, detectReleaseGroup, type ReleaseBrand } from './brands';
import { categories, type CategoryId } from './categories';
import { curatedSlug, type Build, type Device } from './data';
import { url } from './url';

/**
 * Companion build or add-on recommended alongside a specific ROM, kernel, or recovery release.
 *
 * Add entries to `RECOMMENDATIONS` below to surface the "Recommended additions" card on any
 * release page across `roms`, `kernels`, and `recoveries`. Pages with no matching entries
 * hide the section completely.
 */
export type RecommendationTarget =
  | {
      kind: 'build';
      /** Target device ID. Defaults to the current release's device. */
      device?: string;
      /** Target Android category ('roms' | 'kernels' | 'recoveries'). */
      category: CategoryId;
      /** Exact GitHub release tag or curated package slug to link to. */
      tag: string;
      /** Optional short highlight pill (e.g. "KernelSU", "Required", "Optional"). */
      badge?: string;
      /** Short explanation of why this addition pairs well with the release. */
      note: string;
    }
  | {
      kind: 'link';
      title: string;
      href: string;
      brand?: ReleaseBrand;
      categoryLabel?: string;
      badge?: string;
      note: string;
    };

export interface RecommendationRule {
  /** Device codename/ID (e.g. 'a12s', 'm12s', 'marino'). */
  device: string;
  /** Release category ('roms' | 'kernels' | 'recoveries'). */
  category: CategoryId;
  /** Optional release group slug (e.g. 'evox', 'muru', 'twrp'). Matches all groups if omitted. */
  group?: string;
  /** Optional specific release tag or curated slug. Matches all releases in the group/category if omitted. */
  tag?: string;
  /** Ordered list of companion recommendations to display. */
  items: RecommendationTarget[];
}

export interface ResolvedRecommendation {
  title: string;
  href: string;
  external: boolean;
  brand: ReleaseBrand;
  categoryLabel: string;
  badge?: string;
  tag?: string;
  note: string;
}

export const RECOMMENDATIONS: RecommendationRule[] = [
  {
    device: 'a12s',
    category: 'roms',
    tag: 'evox-beta-1',
    items: [
      {
        kind: 'build',
        category: 'kernels',
        tag: 'vmuru-20261212-1437458a',
        badge: 'KernelSU',
        note: 'Flash this Vmuru kernel build for KernelSU-Next + SuSFS root access.',
      },
    ],
  },
];

export function resolveRecommendations(
  current: {
    device: string;
    category: CategoryId;
    group: string;
    tag: string;
  },
  builds: Build[],
  devices: Device[],
): ResolvedRecommendation[] {
  const matchingRules = RECOMMENDATIONS.filter(
    (rule) =>
      rule.device === current.device &&
      rule.category === current.category &&
      (rule.group === undefined || rule.group === current.group) &&
      (rule.tag === undefined || rule.tag === current.tag),
  );

  if (matchingRules.length === 0) return [];

  const currentHref = url(
    `/projects/android/${current.device}/${current.category}/group/${current.group}/${current.tag}/`,
  );
  const seen = new Set<string>([currentHref]);
  const resolved: ResolvedRecommendation[] = [];

  for (const rule of matchingRules) {
    for (const item of rule.items) {
      if (item.kind === 'link') {
        const external = /^https?:\/\//.test(item.href);
        const href = external ? item.href : url(item.href);
        if (seen.has(href)) continue;
        seen.add(href);
        resolved.push({
          title: item.title,
          href,
          external,
          brand: item.brand ?? 'tool',
          categoryLabel: item.categoryLabel ?? 'Add-on',
          badge: item.badge,
          note: item.note,
        });
        continue;
      }

      const targetDeviceId = item.device ?? current.device;
      const targetBuild = builds.find(
        (b) =>
          b.data.device === targetDeviceId &&
          b.data.category === item.category &&
          b.data.tag === item.tag,
      );

      if (targetBuild) {
        const targetGroup = detectReleaseGroup(
          `${targetBuild.data.title} ${targetBuild.data.subtitle ?? ''} ${targetBuild.data.tag}`,
        );
        const href = url(
          `/projects/android/${targetDeviceId}/${item.category}/group/${targetGroup}/${targetBuild.data.tag}/`,
        );
        if (seen.has(href)) continue;
        seen.add(href);
        const brand = detectReleaseBrand(
          `${targetBuild.data.title} ${targetBuild.data.subtitle ?? ''} ${targetBuild.data.tag}`,
          item.category,
        );
        resolved.push({
          title: targetBuild.data.title,
          href,
          external: false,
          brand,
          categoryLabel: categories[item.category].singular.replace(/^./, (c) => c.toUpperCase()),
          badge: item.badge,
          tag: targetBuild.data.tag,
          note: item.note,
        });
        continue;
      }

      const targetDevice = devices.find((d) => d.id === targetDeviceId);
      const targetCurated = targetDevice?.data.categories[item.category].files.find(
        (file) => curatedSlug(file.name) === item.tag,
      );

      if (targetCurated) {
        const targetGroup = detectReleaseGroup(targetCurated.name);
        const targetSlug = curatedSlug(targetCurated.name);
        const href = url(
          `/projects/android/${targetDeviceId}/${item.category}/group/${targetGroup}/${targetSlug}/`,
        );
        if (seen.has(href)) continue;
        seen.add(href);
        const brand = detectReleaseBrand(
          `${targetCurated.name} ${targetCurated.summary} ${targetCurated.tag ?? ''}`,
          item.category,
        );
        resolved.push({
          title: targetCurated.name,
          href,
          external: false,
          brand,
          categoryLabel: categories[item.category].singular.replace(/^./, (c) => c.toUpperCase()),
          badge: item.badge,
          note: item.note,
        });
      }
    }
  }

  return resolved;
}
