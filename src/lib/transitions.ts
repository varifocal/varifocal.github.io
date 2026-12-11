// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Hardcoded route-pair page transition resolver.
 *
 * Classifies every route on the site into a semantic node and returns a
 * deliberate M3 Expressive transition type for every main and edge-case route
 * pair, falling back cleanly to 'organic' whenever no explicit pair applies.
 *
 * Also exported as a self-contained inline snippet (`transitionResolverJs`)
 * so SharedHead.astro can run it synchronously inside `pagereveal` before the
 * browser captures the incoming View Transition snapshot.
 */

export type TransitionType =
  | 'drill-forward'
  | 'drill-back'
  | 'detail-expand'
  | 'detail-collapse'
  | 'sheet-up'
  | 'sheet-down'
  | 'tab-right'
  | 'tab-left'
  | 'doc-crossfade'
  | 'search-reveal'
  | 'organic';

export const transitionResolverJs = `
window.__vfResolveTransition = function(fromRaw, toRaw, source) {
  if (source === 'search') return 'search-reveal';

  const norm = (u) => {
    try {
      const p = new URL(u, location.origin).pathname;
      return p.endsWith('/') ? p : p + '/';
    } catch {
      return '/';
    }
  };

  const classify = (p) => {
    if (p === '/') return { kind: 'home', tab: 0, depth: 0 };
    if (p === '/projects/') return { kind: 'projects', tab: 1, depth: 1 };
    if (p === '/projects/android/') return { kind: 'android-hub', tab: 2, depth: 1 };
    if (p === '/projects/android/test/') return { kind: 'android-test', tab: 2, depth: 2 };

    const a = p.match(/^\\/projects\\/android\\/([^/]+)\\/(.*)$/);
    if (a) {
      const dev = a[1];
      const rest = a[2];
      if (!rest) return { kind: 'android-device', dev, tab: 2, depth: 2 };
      if (rest === 'other/') return { kind: 'android-other', dev, tab: 2, depth: 3 };
      if (/^other\\/group\\/[^/]+\\/$/.test(rest)) return { kind: 'android-other-group', dev, tab: 2, depth: 4 };
      if (/^other\\/[^/]+\\/$/.test(rest)) return { kind: 'android-other-item', dev, tab: 2, depth: 5 };
      const cat = rest.match(/^(roms|kernels|recoveries)\\/(.*)$/);
      if (cat) {
        const category = cat[1];
        const sub = cat[2];
        if (!sub) return { kind: 'android-category', dev, category, tab: 2, depth: 3 };
        if (/^group\\/[^/]+\\/$/.test(sub)) return { kind: 'android-group', dev, category, tab: 2, depth: 4 };
        return { kind: 'android-build', dev, category, tab: 2, depth: 5 };
      }
    }

    if (p === '/docs/') return { kind: 'docs-index', tab: 3, depth: 1 };
    if (p.startsWith('/docs/')) return { kind: 'docs-article', tab: 3, depth: 2 };
    if (p === '/faq/' || p === '/support/' || p === '/changelog/') return { kind: 'docs-meta', tab: 3, depth: 2 };
    if (p === '/blog/') return { kind: 'blog-index', tab: 4, depth: 1 };
    if (p === '/blog/board/') return { kind: 'blog-board', tab: 4, depth: 1 };
    if (p.startsWith('/blog/')) return { kind: 'blog-post', tab: 4, depth: 2 };
    if (p === '/about/') return { kind: 'about', tab: 5, depth: 1 };
    return { kind: 'other', tab: -1, depth: 1 };
  };

  const f = classify(norm(fromRaw));
  const t = classify(norm(toRaw));

  // Blog Articles <-> Image Board segmented tab switch
  if (f.kind === 'blog-index' && t.kind === 'blog-board') return 'tab-right';
  if (f.kind === 'blog-board' && t.kind === 'blog-index') return 'tab-left';

  // Build detail expand / collapse
  if (t.kind === 'android-build' && (f.kind === 'android-group' || f.kind === 'android-category' || f.kind === 'android-test' || f.kind === 'docs-meta')) {
    return 'detail-expand';
  }
  if (f.kind === 'android-build' && (t.kind === 'android-group' || t.kind === 'android-category' || t.kind === 'android-test' || t.kind === 'docs-meta')) {
    return 'detail-collapse';
  }

  // Blog post expand / collapse
  if (f.kind === 'blog-index' && t.kind === 'blog-post') return 'detail-expand';
  if (f.kind === 'blog-post' && t.kind === 'blog-index') return 'detail-collapse';

  // Test builds sheet rise / dismiss
  if (t.kind === 'android-test' && (f.kind === 'android-hub' || f.kind === 'android-device' || f.kind === 'home')) {
    return 'sheet-up';
  }
  if (f.kind === 'android-test' && (t.kind === 'android-hub' || t.kind === 'android-device' || t.kind === 'home')) {
    return 'sheet-down';
  }

  // Docs & reference crossfade between sibling articles
  if ((f.kind === 'docs-article' || f.kind === 'docs-meta') && (t.kind === 'docs-article' || t.kind === 'docs-meta')) {
    return 'doc-crossfade';
  }

  // Same-section hierarchical drill-in / drill-back (Android, Docs, Projects)
  if (f.tab === t.tab && f.tab >= 0 && f.depth !== t.depth) {
    return t.depth > f.depth ? 'drill-forward' : 'drill-back';
  }

  // Home <-> Section drill-in / drill-back
  if (f.kind === 'home' && t.depth >= 1) return 'drill-forward';
  if (t.kind === 'home' && f.depth >= 1) return 'drill-back';

  // Projects <-> Android hub drill-in / drill-back
  if (f.kind === 'projects' && t.kind === 'android-hub') return 'drill-forward';
  if (f.kind === 'android-hub' && t.kind === 'projects') return 'drill-back';

  // Top-level bottom toolbar lateral tab switches
  if (f.tab >= 0 && t.tab >= 0 && f.tab !== t.tab && f.depth <= 1 && t.depth <= 1) {
    return t.tab > f.tab ? 'tab-right' : 'tab-left';
  }

  // Sibling pages at same depth inside Android (device <-> device, category <-> category, group <-> group)
  if (f.kind === t.kind && f.kind.startsWith('android-')) {
    return norm(toRaw) > norm(fromRaw) ? 'tab-right' : 'tab-left';
  }

  // Clean organic fallback for any unmapped edge case
  return 'organic';
};
`.trim();
