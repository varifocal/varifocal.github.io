// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Shared Material 3 Expressive spring physics and FLIP container-transform
 * helpers used by dialogs, expandable cards, and the test builds portal.
 *
 * All animations are compositor-only (transform + opacity) to keep frames
 * locked at 60/90/120fps even on low-end devices.
 */

import { getMotionLevel, prefersReducedMotion } from './motion-state';

export interface SpringSpec {
  stiffness: number;
  damping: number;
}

export const M3E_SPRINGS = {
  fastSpatial: { stiffness: 1400, damping: 0.9 },
  defaultSpatial: { stiffness: 700, damping: 0.9 },
  slowSpatial: { stiffness: 300, damping: 0.9 },
  expressiveFastSpatial: { stiffness: 800, damping: 0.6 },
  expressiveDefaultSpatial: { stiffness: 380, damping: 0.8 },
  expressiveSlowSpatial: { stiffness: 200, damping: 0.8 },
  fastEffects: { stiffness: 3800, damping: 1 },
  defaultEffects: { stiffness: 1600, damping: 1 },
  slowEffects: { stiffness: 800, damping: 1 },
} as const satisfies Record<string, SpringSpec>;

/** Closed-form solution of an underdamped/critically-damped unit spring at time t (seconds). */
export function evalSpring(t: number, stiffness: number, dampingRatio: number): number {
  const omega = Math.sqrt(stiffness);
  if (dampingRatio >= 1) {
    return 1 - (1 + omega * t) * Math.exp(-omega * t);
  }
  const beta = omega * Math.sqrt(1 - dampingRatio * dampingRatio);
  const zeta = dampingRatio;
  const decay = Math.exp(-zeta * omega * t);
  return 1 - decay * (Math.cos(beta * t) + ((zeta * omega) / beta) * Math.sin(beta * t));
}

export function parseCornerRadius(el: Element, fallback = 28): number {
  const raw = parseFloat(getComputedStyle(el).borderTopLeftRadius);
  return Number.isFinite(raw) ? raw : fallback;
}

export interface FlipDelta {
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

export function computeFlip(fromRect: DOMRect, toRect: DOMRect): FlipDelta {
  const dx = fromRect.left + fromRect.width / 2 - (toRect.left + toRect.width / 2);
  const dy = fromRect.top + fromRect.height / 2 - (toRect.top + toRect.height / 2);
  const sx = Math.max(0.08, fromRect.width / Math.max(1, toRect.width));
  const sy = Math.max(0.08, fromRect.height / Math.max(1, toRect.height));
  return { dx, dy, sx, sy };
}

/**
 * Sample a spring-driven FLIP transform into compositor-only WAAPI keyframes.
 * Intentionally avoids animating border-radius per-frame to prevent paint thrash.
 */
export function buildSpringKeyframes(
  flip: FlipDelta,
  opening: boolean,
  spec: SpringSpec,
  durationMs: number,
  steps = 22,
): Keyframe[] {
  const frames: Keyframe[] = [];
  const totalSec = durationMs / 1000;

  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const raw = i === 0 ? 0 : i === steps ? 1 : evalSpring(frac * totalSec, spec.stiffness, spec.damping);
    const p = opening ? raw : 1 - raw;
    const inv = 1 - p;

    const tx = flip.dx * inv;
    const ty = flip.dy * inv;
    const sx = Math.max(0.05, flip.sx + (1 - flip.sx) * p);
    const sy = Math.max(0.05, flip.sy + (1 - flip.sy) * p);
    const opacity = opening ? Math.min(1, 0.35 + frac * 2.4) : Math.max(0, 1 - frac * 1.15);

    frames.push({
      offset: frac,
      transform: `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
      opacity: Number(opacity.toFixed(3)),
    });
  }

  return frames;
}

/**
 * Animate a `<dialog>` opening from a source trigger element with a spring FLIP
 * transform. Falls back gracefully to instant open in `lite` / reduced motion.
 */
export function animateDialogFromSource(dialog: HTMLDialogElement, source: HTMLElement | null): void {
  if (prefersReducedMotion() || !source || typeof dialog.animate !== 'function') return;

  const fromRect = source.getBoundingClientRect();
  if (fromRect.width === 0 || fromRect.height === 0) return;

  const toRect = dialog.getBoundingClientRect();
  if (toRect.width === 0 || toRect.height === 0) return;

  const level = getMotionLevel();
  const isMobileSheet = window.matchMedia('(max-width: 40rem)').matches;

  // On mobile bottom sheets, a clean spring slide-up feels much more native than a 2D card zoom.
  if (isMobileSheet) {
    const dur = level === 'standard' ? 280 : 380;
    dialog.animate(
      [
        { transform: 'translate3d(0, 40px, 0)', opacity: 0.4 },
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
      ],
      {
        duration: dur,
        easing: level === 'standard' ? 'cubic-bezier(0.27, 1.06, 0.18, 1)' : 'cubic-bezier(0.38, 1.21, 0.22, 1)',
        fill: 'none',
      },
    );
    return;
  }

  const flip = computeFlip(fromRect, toRect);
  const spec = level === 'standard' ? M3E_SPRINGS.defaultSpatial : M3E_SPRINGS.expressiveDefaultSpatial;
  const duration = level === 'standard' ? 320 : 420;
  const keyframes = buildSpringKeyframes(flip, true, spec, duration, level === 'standard' ? 14 : 20);

  dialog.getAnimations().forEach((anim) => anim.cancel());
  dialog.animate(keyframes, {
    duration,
    easing: 'linear',
    fill: 'none',
  });
}

/**
 * Animate a `<dialog>` closing back toward its source trigger, then call `dialog.close()`.
 */
export function animateDialogToSource(
  dialog: HTMLDialogElement,
  source: HTMLElement | null,
  onClosed?: () => void,
): void {
  const finish = () => {
    if (dialog.open) dialog.close();
    onClosed?.();
  };

  if (prefersReducedMotion() || typeof dialog.animate !== 'function') {
    finish();
    return;
  }

  const isMobileSheet = window.matchMedia('(max-width: 40rem)').matches;
  const level = getMotionLevel();

  if (isMobileSheet || !source) {
    const anim = dialog.animate(
      [
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        { transform: isMobileSheet ? 'translate3d(0, 32px, 0)' : 'translate3d(0, 12px, 0) scale(0.96)', opacity: 0 },
      ],
      {
        duration: 180,
        easing: 'cubic-bezier(0.34, 0.80, 0.34, 1)',
        fill: 'forwards',
      },
    );
    anim.finished
      .catch(() => {})
      .finally(() => {
        anim.cancel();
        finish();
      });
    return;
  }

  const toRect = dialog.getBoundingClientRect();
  const fromRect = source.getBoundingClientRect();
  if (fromRect.width === 0 || fromRect.height === 0 || toRect.width === 0 || toRect.height === 0) {
    finish();
    return;
  }

  const flip = computeFlip(fromRect, toRect);
  const spec = M3E_SPRINGS.fastSpatial;
  const duration = level === 'standard' ? 200 : 250;
  const keyframes = buildSpringKeyframes(flip, false, spec, duration, 14);

  dialog.getAnimations().forEach((anim) => anim.cancel());
  const anim = dialog.animate(keyframes, {
    duration,
    easing: 'linear',
    fill: 'forwards',
  });
  anim.finished
    .catch(() => {})
    .finally(() => {
      anim.cancel();
      finish();
    });
}
