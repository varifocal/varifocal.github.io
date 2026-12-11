// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Lightweight Material 3 Expressive press ripple and neighbor nudge.
 *
 * Performance optimizations vs legacy version:
 * - Zero `getBoundingClientRect` sibling layout thrashing on mobile/standard/lite.
 * - Uses 2-keyframe compositor-only transforms instead of 28-step JS keyframes.
 * - Caps neighbor nudges to immediate adjacent siblings inside button/segment groups.
 * - Automatically cleans up ripple nodes even if an animation is interrupted.
 */

import { isCoarsePointer, isExpressiveMotion, prefersReducedMotion } from './motion-state';

const RIPPLE_TARGET =
  '.btn, .icon-btn, .state, .segment, .toolbar-item, .list-row, .group-card, .device-card, .cat-card';

const GROUP_PARENT = '.button-group, .connected-group';

function spawnRipple(host: HTMLElement, event: PointerEvent): void {
  if (prefersReducedMotion()) return;
  if (host.hasAttribute('disabled') || host.getAttribute('aria-disabled') === 'true') return;

  const rect = host.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const x = event.clientX ? event.clientX - rect.left : rect.width / 2;
  const y = event.clientY ? event.clientY - rect.top : rect.height / 2;
  const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));

  const wave = document.createElement('span');
  wave.className = 'vf-ripple';
  wave.setAttribute('aria-hidden', 'true');
  wave.style.cssText =
    `position:absolute;pointer-events:none;border-radius:50%;` +
    `left:${x - radius}px;top:${y - radius}px;` +
    `width:${radius * 2}px;height:${radius * 2}px;` +
    `background:currentColor;opacity:0.14;transform:scale(0);z-index:0;`;

  host.appendChild(wave);

  const anim = wave.animate(
    [
      { transform: 'scale(0)', opacity: 0.18 },
      { transform: 'scale(1)', opacity: 0 },
    ],
    {
      duration: 420,
      easing: 'cubic-bezier(0.2, 0, 0, 1)',
      fill: 'forwards',
    },
  );

  const cleanup = () => wave.remove();
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
  window.setTimeout(cleanup, 520);
}

function nudgeNeighbors(host: HTMLElement): void {
  if (!isExpressiveMotion() || isCoarsePointer()) return;
  const group = host.closest(GROUP_PARENT);
  if (!group) return;

  const prev = host.previousElementSibling as HTMLElement | null;
  const next = host.nextElementSibling as HTMLElement | null;

  if (prev && prev.matches(RIPPLE_TARGET)) {
    prev.animate(
      [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: 'translate3d(-3px, 0, 0)', offset: 0.35 },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 300, easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.90)' },
    );
  }
  if (next && next.matches(RIPPLE_TARGET)) {
    next.animate(
      [
        { transform: 'translate3d(0, 0, 0)' },
        { transform: 'translate3d(3px, 0, 0)', offset: 0.35 },
        { transform: 'translate3d(0, 0, 0)' },
      ],
      { duration: 300, easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.90)' },
    );
  }
}

const win = window as Window & { __vfRippleBound?: boolean };
if (!win.__vfRippleBound) {
  win.__vfRippleBound = true;
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      const host = target?.closest<HTMLElement>(RIPPLE_TARGET);
      if (!host) return;
      spawnRipple(host, event);
      nudgeNeighbors(host);
    },
    { passive: true },
  );
}
