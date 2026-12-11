// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Deterministic route classification and hardcoded page-to-page transition
 * matrix for cross-document View Transitions.
 *
 * Every primary route pair and edge case (drill-in, drill-out, top-level
 * sibling switches, Blog/Board segmented tab glide, Android hierarchy,
 * Downloads <-> Docs install guide bridge, 404/500 recovery, and back/forward
 * traversal) resolves to an intentional M3 Expressive transition type.
 * Unmatched custom clicks fall back to the organic button-to-page morph.
 */

export type TransitionType =
  | 'drill-in'
  | 'drill-out'
  | 'sibling-forward'
  | 'sibling-back'
  | 'tab-forward'
  | 'tab-back'
  | 'context-bridge'
  | 'docs-glide'
  | 'error-recover'
  | 'organic';

export interface RouteNode {
  kind:
    | 'home'
    | 'projects'
    | 'android-hub'
    | 'android-test'
    | 'android-device'
    | 'android-category'
    | 'android-group'
    | 'android-build'
    | 'android-other'
    | 'android-other-group'
    | 'android-other-file'
    | 'docs-hub'
    | 'docs-guide'
    | 'faq'
    | 'changelog'
    | 'support'
    | 'blog-hub'
    | 'blog-board'
    | 'blog-post'
    | 'about'
    | 'error'
    | 'unknown';
  section: 'home' | 'projects' | 'android' | 'docs' | 'blog' | 'about' | 'error' | 'unknown';
  navIndex: number;
  depth: number;
  device?: string;
  category?: string;
}

const CATEGORY_ORDER: Record<string, number> = {
  roms: 0,
  recoveries: 1,
  kernels: 2,
  other: 3,
};

const DEVICE_ORDER: Record<string, number> = {
  a12s: 0,
  m12s: 1,
  a13: 2,
  marino: 3,
};

export function normalizeRoutePath(pathname: string, base = '/'): string {
  const cleanBase = base.replace(/\/$/, '');
  let p = pathname;
  if (cleanBase && p.startsWith(cleanBase)) {
    p = p.slice(cleanBase.length);
  }
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/index\.html$/i, '/').replace(/\.html$/i, '/');
  if (p.length > 1 && !p.endsWith('/')) p += '/';
  return p.toLowerCase();
}

export function classifyRoute(pathname: string, base = '/'): RouteNode {
  const p = normalizeRoutePath(pathname, base);

  if (p === '/') return { kind: 'home', section: 'home', navIndex: 0, depth: 0 };
  if (p === '/404/' || p === '/500/') return { kind: 'error', section: 'error', navIndex: -1, depth: 0 };
  if (p === '/projects/') return { kind: 'projects', section: 'projects', navIndex: 1, depth: 1 };
  if (p === '/about/') return { kind: 'about', section: 'about', navIndex: 5, depth: 1 };

  // Blog section
  if (p === '/blog/') return { kind: 'blog-hub', section: 'blog', navIndex: 4, depth: 1 };
  if (p === '/blog/board/') return { kind: 'blog-board', section: 'blog', navIndex: 4, depth: 1 };
  if (p.startsWith('/blog/')) return { kind: 'blog-post', section: 'blog', navIndex: 4, depth: 2 };

  // Docs & companion utility pages
  if (p === '/docs/') return { kind: 'docs-hub', section: 'docs', navIndex: 3, depth: 1 };
  if (p === '/faq/') return { kind: 'faq', section: 'docs', navIndex: 3, depth: 2 };
  if (p === '/changelog/') return { kind: 'changelog', section: 'docs', navIndex: 3, depth: 2 };
  if (p === '/support/') return { kind: 'support', section: 'docs', navIndex: 3, depth: 2 };
  if (p.startsWith('/docs/')) {
    const segs = p.split('/').filter(Boolean);
    return { kind: 'docs-guide', section: 'docs', navIndex: 3, depth: 2, device: segs[1] };
  }

  // Android downloads hierarchy
  if (p === '/projects/android/') return { kind: 'android-hub', section: 'android', navIndex: 2, depth: 1 };
  if (p === '/projects/android/test/') return { kind: 'android-test', section: 'android', navIndex: 2, depth: 2 };

  if (p.startsWith('/projects/android/')) {
    const segs = p.split('/').filter(Boolean); // ['projects', 'android', device, ...]
    const device = segs[2];
    if (segs.length === 3) {
      return { kind: 'android-device', section: 'android', navIndex: 2, depth: 2, device };
    }
    const cat = segs[3];
    if (cat === 'other') {
      if (segs.length === 4) {
        return { kind: 'android-other', section: 'android', navIndex: 2, depth: 3, device, category: 'other' };
      }
      if (segs[4] === 'group') {
        return { kind: 'android-other-group', section: 'android', navIndex: 2, depth: 4, device, category: 'other' };
      }
      return { kind: 'android-other-file', section: 'android', navIndex: 2, depth: 5, device, category: 'other' };
    }
    if (segs.length === 4) {
      return { kind: 'android-category', section: 'android', navIndex: 2, depth: 3, device, category: cat };
    }
    if (segs[4] === 'group' && segs.length === 6) {
      return { kind: 'android-group', section: 'android', navIndex: 2, depth: 4, device, category: cat };
    }
    return { kind: 'android-build', section: 'android', navIndex: 2, depth: 5, device, category: cat };
  }

  return { kind: 'unknown', section: 'unknown', navIndex: -1, depth: 1 };
}

/**
 * Resolve the hardcoded M3 Expressive transition type between two routes.
 * Returns `'organic'` only if neither route maps to a known transition rule.
 */
export function resolveTransitionType(fromPath: string, toPath: string, base = '/'): TransitionType {
  const from = classifyRoute(fromPath, base);
  const to = classifyRoute(toPath, base);

  if (from.kind === 'unknown' || to.kind === 'unknown') return 'organic';
  if (from.kind === 'error' || to.kind === 'error') return 'error-recover';

  // 1. Blog Articles <-> Image Board segmented tab glide
  if (from.kind === 'blog-hub' && to.kind === 'blog-board') return 'tab-forward';
  if (from.kind === 'blog-board' && to.kind === 'blog-hub') return 'tab-back';

  // 2. Android Downloads <-> Matching Docs Install Guide contextual bridge
  if (
    (from.section === 'android' && to.kind === 'docs-guide') ||
    (from.kind === 'docs-guide' && to.section === 'android')
  ) {
    return 'context-bridge';
  }

  // 3. Projects <-> Android Hub contextual bridge
  if (
    (from.kind === 'projects' && to.kind === 'android-hub') ||
    (from.kind === 'android-hub' && to.kind === 'projects')
  ) {
    return 'context-bridge';
  }

  // 4. Same section hierarchical & lateral transitions
  if (from.section === to.section) {
    if (to.depth > from.depth) return 'drill-in';
    if (to.depth < from.depth) return 'drill-out';

    // Same depth within Android: switching devices or switching categories
    if (from.section === 'android') {
      if (from.device && to.device && from.device !== to.device) {
        const a = DEVICE_ORDER[from.device] ?? 99;
        const b = DEVICE_ORDER[to.device] ?? 99;
        return b >= a ? 'sibling-forward' : 'sibling-back';
      }
      if (from.category && to.category && from.category !== to.category) {
        const a = CATEGORY_ORDER[from.category] ?? 99;
        const b = CATEGORY_ORDER[to.category] ?? 99;
        return b >= a ? 'sibling-forward' : 'sibling-back';
      }
    }

    // Same depth within Docs (guide-to-guide, faq, changelog, support)
    if (from.section === 'docs') return 'docs-glide';

    return 'drill-in';
  }

  // 5. Home <-> any top-level or deep section
  if (from.kind === 'home') return 'drill-in';
  if (to.kind === 'home') return 'drill-out';

  // 6. Top-level section-to-section switches via FloatingToolbar or cross-links
  if (from.navIndex >= 0 && to.navIndex >= 0 && from.navIndex !== to.navIndex) {
    return to.navIndex > from.navIndex ? 'sibling-forward' : 'sibling-back';
  }

  return 'organic';
}
