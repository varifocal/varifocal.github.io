import checkIconSvg from '../assets/icons/check.svg?raw';
// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Material 3 Expressive motion enhancers for interactive UI chrome:
 *   1. Smooth WAAPI spring open & close animations for every <details> dropdown
 *      (sidebar groups, mobile ToC drawer, docs/FAQ accordions, About commits).
 *   2. Gliding pill indicator + directional slide-in transitions for Starlight <Tabs>.
 *   3. Full-block radial transform + "Copied!" confirmation & restore for
 *      Expressive Code blocks when clicking the copy button.
 */

const isLite = () =>
  document.documentElement.dataset.motion === 'lite' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------------------
 * 1. Smooth <details> dropdowns (open & close)
 * ------------------------------------------------------------------------- */

const detailsAnims = new WeakMap<HTMLDetailsElement, Animation[]>();

function cancelDetails(details: HTMLDetailsElement) {
  const list = detailsAnims.get(details);
  if (list) {
    for (const a of list) a.cancel();
    detailsAnims.delete(details);
  }
  details.style.height = '';
  details.style.overflow = '';
  delete details.dataset.vfClosing;
}

function getDetailsContent(details: HTMLDetailsElement, summary: HTMLElement): HTMLElement[] {
  return Array.from(details.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child !== summary,
  );
}

function animateFloatingDropdown(details: HTMLDetailsElement, dropdown: HTMLElement, opening: boolean) {
  cancelDetails(details);
  if (isLite()) {
    details.open = opening;
    return;
  }

  if (opening) {
    details.open = true;
    const anim = dropdown.animate(
      [
        { opacity: 0, transform: 'translate3d(0, -10px, 0) scale(0.96)' },
        { opacity: 1, transform: 'translate3d(0, 2px, 0) scale(1.008)', offset: 0.7 },
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
      ],
      { duration: 300, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
    );
    detailsAnims.set(details, [anim]);
    anim.onfinish = () => detailsAnims.delete(details);
  } else {
    details.dataset.vfClosing = '';
    const anim = dropdown.animate(
      [
        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
        { opacity: 0, transform: 'translate3d(0, -8px, 0) scale(0.96)' },
      ],
      { duration: 190, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    );
    detailsAnims.set(details, [anim]);
    anim.onfinish = () => {
      anim.cancel();
      details.open = false;
      delete details.dataset.vfClosing;
      detailsAnims.delete(details);
    };
  }
}

function animateInlineDetails(details: HTMLDetailsElement, summary: HTMLElement, opening: boolean) {
  cancelDetails(details);
  if (isLite()) {
    details.open = opening;
    return;
  }

  const cs = getComputedStyle(details);
  const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
  const borderY = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
  const closedHeight = summary.offsetHeight + padY + borderY;
  const content = getDetailsContent(details, summary);

  if (opening) {
    const startH = details.offsetHeight || closedHeight;
    details.open = true;
    const endH = details.offsetHeight;

    details.style.overflow = 'hidden';
    const anims: Animation[] = [];

    const heightAnim = details.animate(
      [
        { height: `${startH}px` },
        { height: `${endH}px` },
      ],
      { duration: 310, easing: 'cubic-bezier(0.18, 0.92, 0.28, 1)' },
    );
    anims.push(heightAnim);

    for (const child of content) {
      anims.push(
        child.animate(
          [
            { opacity: 0, transform: 'translate3d(0, -8px, 0)' },
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
          ],
          { duration: 280, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
        ),
      );
    }

    detailsAnims.set(details, anims);
    heightAnim.onfinish = () => {
      details.style.height = '';
      details.style.overflow = '';
      detailsAnims.delete(details);
    };
  } else {
    const startH = details.offsetHeight;
    details.dataset.vfClosing = '';
    details.style.overflow = 'hidden';

    const anims: Animation[] = [];
    const heightAnim = details.animate(
      [
        { height: `${startH}px` },
        { height: `${closedHeight}px` },
      ],
      { duration: 230, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards' },
    );
    anims.push(heightAnim);

    for (const child of content) {
      anims.push(
        child.animate(
          [
            { opacity: 1, transform: 'translate3d(0, 0, 0)' },
            { opacity: 0, transform: 'translate3d(0, -6px, 0)' },
          ],
          { duration: 160, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
        ),
      );
    }

    detailsAnims.set(details, anims);
    heightAnim.onfinish = () => {
      for (const a of anims) a.cancel();
      details.open = false;
      details.style.height = '';
      details.style.overflow = '';
      delete details.dataset.vfClosing;
      detailsAnims.delete(details);
    };
  }
}

function initDropdowns() {
  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    const target = event.target as Element | null;
    const summary = target?.closest<HTMLElement>('summary');
    if (!summary) return;
    // Don't hijack link clicks inside a summary.
    if (target?.closest('a')) return;

    const details = summary.parentElement;
    if (!(details instanceof HTMLDetailsElement)) return;

    event.preventDefault();
    const opening = !details.open || details.hasAttribute('data-vf-closing');

    // Starlight's mobile ToC renders a floating overlay .dropdown outside normal flow.
    const floatingDropdown =
      details.id === 'starlight__mobile-toc' ? details.querySelector<HTMLElement>('.dropdown') : null;

    if (floatingDropdown) {
      animateFloatingDropdown(details, floatingDropdown, opening);
    } else {
      animateInlineDetails(details, summary, opening);
    }
  });
}

/* ---------------------------------------------------------------------------
 * 2. Starlight <Tabs> gliding indicator + directional panel transitions
 * ------------------------------------------------------------------------- */

function initTabs() {
  document.querySelectorAll<HTMLElement>('starlight-tabs').forEach((tabsEl) => {
    if (tabsEl.dataset.vfTabsInit) return;
    const tablist = tabsEl.querySelector<HTMLElement>('[role="tablist"]');
    if (!tablist) return;

    tabsEl.dataset.vfTabsInit = '1';

    const indicator = document.createElement('span');
    indicator.className = 'vf-tab-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    tablist.prepend(indicator);

    const getTabs = () => Array.from(tablist.querySelectorAll<HTMLElement>('[role="tab"]'));
    const getPanels = () =>
      Array.from(tabsEl.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement && el.getAttribute('role') === 'tabpanel',
      );

    let activeIndex = getTabs().findIndex((t) => t.getAttribute('aria-selected') === 'true');
    if (activeIndex < 0) activeIndex = 0;

    const positionIndicator = (animate: boolean) => {
      const tabs = getTabs();
      const current = tabs[activeIndex];
      if (!current) return;

      const listRect = tablist.getBoundingClientRect();
      const tabRect = current.getBoundingClientRect();
      if (tabRect.width === 0) return;

      const inset = Math.min(12, Math.floor(tabRect.width * 0.16));
      const x = tabRect.left - listRect.left + tablist.scrollLeft + inset;
      const w = Math.max(16, tabRect.width - inset * 2);
      if (!animate) indicator.style.transition = 'none';
      indicator.style.width = `${w}px`;
      indicator.style.transform = `translate3d(${x}px, 0, 0)`;
      if (!animate) {
        indicator.getBoundingClientRect();
        indicator.style.transition = '';
      }
      indicator.dataset.ready = '';
      tabsEl.dataset.vfTabsReady = '1';
    };

    const animatePanel = (panel: HTMLElement | undefined, dir: number) => {
      if (!panel || isLite()) return;
      const offset = dir >= 0 ? 18 : -18;
      panel.animate(
        [
          { opacity: 0, transform: `translate3d(${offset}px, 0, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' },
        ],
        { duration: 300, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
      );
    };

    requestAnimationFrame(() => positionIndicator(false));

    if ('ResizeObserver' in window) {
      new ResizeObserver(() => positionIndicator(false)).observe(tablist);
    }

    // Observe aria-selected changes so clicks, keyboard navigation, AND Starlight's
    // synced tab groups all animate cleanly.
    const mo = new MutationObserver(() => {
      const tabs = getTabs();
      const nextIndex = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
      if (nextIndex < 0 || nextIndex === activeIndex) return;

      const dir = nextIndex > activeIndex ? 1 : -1;
      activeIndex = nextIndex;
      positionIndicator(!isLite());
      animatePanel(getPanels()[nextIndex], dir);
    });

    mo.observe(tablist, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
  });
}

/* ---------------------------------------------------------------------------
 * 3. Expressive Code block radial "Copied!" transform & self-restore
 * ------------------------------------------------------------------------- */

const copiedTimers = new WeakMap<HTMLElement, number>();

function triggerCodeBlockCopied(frame: HTMLElement, button: HTMLElement) {
  const prevTimer = copiedTimers.get(frame);
  if (prevTimer) clearTimeout(prevTimer);

  // Clean up any existing overlay from a rapid re-click.
  frame.querySelectorAll('.vf-code-copied').forEach((el) => el.remove());

  const frameRect = frame.getBoundingClientRect();
  const btnRect = button.getBoundingClientRect();
  const cx = btnRect.left - frameRect.left + btnRect.width / 2;
  const cy = btnRect.top - frameRect.top + btnRect.height / 2;
  const maxR = Math.hypot(
    Math.max(cx, frameRect.width - cx),
    Math.max(cy, frameRect.height - cy),
  );

  const overlay = document.createElement('div');
  overlay.className = 'vf-code-copied';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.innerHTML =
    '<span class="vf-code-copied-icon" aria-hidden="true">' +
    checkIconSvg +
    '</span>' +
    '<span class="vf-code-copied-text">Copied!</span>';

  frame.append(overlay);
  frame.dataset.vfCopied = '';

  const lite = isLite();

  if (!lite) {
    // Tactile M3 spring pulse on the whole codeblock card.
    frame.animate(
      [
        { transform: 'scale(0.985)' },
        { transform: 'scale(1.01)', offset: 0.45 },
        { transform: 'scale(1)' },
      ],
      { duration: 360, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)' },
    );

    // Radial container-transform veil expanding right out of the copy button.
    overlay.animate(
      [
        { clipPath: `circle(12px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`, opacity: 0.85 },
        { clipPath: `circle(${(maxR + 12).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`, opacity: 1 },
      ],
      { duration: 340, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)', fill: 'forwards' },
    );

    const icon = overlay.querySelector<HTMLElement>('.vf-code-copied-icon');
    const text = overlay.querySelector<HTMLElement>('.vf-code-copied-text');
    icon?.animate(
      [
        { transform: 'scale(0.4) rotate(-35deg)', opacity: 0 },
        { transform: 'scale(1.12) rotate(4deg)', opacity: 1, offset: 0.65 },
        { transform: 'scale(1) rotate(0deg)', opacity: 1 },
      ],
      { duration: 380, delay: 70, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1)', fill: 'both' },
    );
    text?.animate(
      [
        { transform: 'translate3d(8px, 0, 0)', opacity: 0 },
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
      ],
      { duration: 280, delay: 90, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'both' },
    );
  }

  const restore = () => {
    copiedTimers.delete(frame);
    if (!overlay.isConnected) return;

    if (lite) {
      delete frame.dataset.vfCopied;
      overlay.remove();
      return;
    }

    // Re-reveal code as the veil smoothly retracts back into the copy button.
    delete frame.dataset.vfCopied;
    const collapse = overlay.animate(
      [
        { clipPath: `circle(${(maxR + 12).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`, opacity: 1 },
        { clipPath: `circle(0px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`, opacity: 0 },
      ],
      { duration: 290, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' },
    );
    collapse.onfinish = () => overlay.remove();
  };

  const timer = window.setTimeout(restore, 1350);
  copiedTimers.set(frame, timer);
}

const CODE_LANG_LABELS: Record<string, string> = {
  sh: 'Shell',
  bash: 'Shell',
  zsh: 'Shell',
  shell: 'Shell',
  console: 'Terminal',
  powershell: 'PowerShell',
  ps1: 'PowerShell',
  bat: 'Batch',
  cmd: 'Command Prompt',
  text: 'Text',
  txt: 'Text',
  plaintext: 'Text',
  diff: 'Diff',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  toml: 'TOML',
  xml: 'XML',
  html: 'HTML',
  css: 'CSS',
  js: 'JavaScript',
  mjs: 'JavaScript',
  ts: 'TypeScript',
  tsx: 'TSX',
  jsx: 'JSX',
  md: 'Markdown',
  mdx: 'MDX',
  py: 'Python',
  python: 'Python',
  c: 'C',
  cpp: 'C++',
  rs: 'Rust',
  go: 'Go',
  mk: 'Makefile',
  makefile: 'Makefile',
  ini: 'Config',
  conf: 'Config',
  prop: 'Properties',
};

function initCodeBlockLabels() {
  document.querySelectorAll<HTMLElement>('.expressive-code .frame').forEach((frame) => {
    let header = frame.querySelector<HTMLElement>(':scope > .header');
    if (!header) {
      header = document.createElement('figcaption');
      header.className = 'header';
      frame.prepend(header);
    }
    let title = header.querySelector<HTMLElement>('.title');
    if (title && title.textContent?.trim()) return;

    const pre = frame.querySelector<HTMLElement>('pre[data-language]');
    const rawLang = (pre?.dataset.language || '').trim().toLowerCase();
    const label =
      CODE_LANG_LABELS[rawLang] ||
      (rawLang ? rawLang.charAt(0).toUpperCase() + rawLang.slice(1) : frame.classList.contains('is-terminal') ? 'Shell' : 'Code');

    if (!title) {
      title = document.createElement('span');
      title.className = 'title';
      header.prepend(title);
    }
    title.textContent = label;
  });
}

function initCodeBlockCopy() {
  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const btn = target?.closest<HTMLButtonElement>('.expressive-code .copy button');
    if (!btn) return;
    const frame = btn.closest<HTMLElement>('.expressive-code .frame');
    if (!frame) return;

    triggerCodeBlockCopied(frame, btn);
  });
}

export function initDocsMotion(): void {
  initTabs();
  initCodeBlockLabels();

  const win = window as Window & { __vfDocsMotionBound?: boolean };
  if (win.__vfDocsMotionBound) return;
  win.__vfDocsMotionBound = true;

  initDropdowns();
  initCodeBlockCopy();
  document.addEventListener('astro:page-load', () => {
    initTabs();
    initCodeBlockLabels();
  });
}
