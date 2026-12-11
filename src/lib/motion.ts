// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
/**
 * Material 3 Expressive motion physics.
 *
 * Official M3 Expressive token specs (https://m3.material.io/styles/motion/overview/specs):
 *   Spatial springs carry overshoot for playful, physical movement (size, position, shape).
 *   Effects springs are critically damped (ζ = 1) for crisp opacity and color shifts.
 *   Web cubic-bezier conversion curves are exported alongside `linear()` spring curves.
 */

export interface Spring {
  readonly stiffness: number;
  readonly damping: number;
}

export const expressive = {
  spatial: {
    fast: { stiffness: 800, damping: 0.6 },
    default: { stiffness: 380, damping: 0.8 },
    slow: { stiffness: 200, damping: 0.8 },
  },
  effects: {
    fast: { stiffness: 3800, damping: 1 },
    default: { stiffness: 1600, damping: 1 },
    slow: { stiffness: 800, damping: 1 },
  },
} as const;

export const standard = {
  spatial: {
    fast: { stiffness: 1400, damping: 0.9 },
    default: { stiffness: 700, damping: 0.9 },
    slow: { stiffness: 300, damping: 0.9 },
  },
  effects: {
    fast: { stiffness: 3800, damping: 1 },
    default: { stiffness: 1600, damping: 1 },
    slow: { stiffness: 800, damping: 1 },
  },
} as const;

/** Official M3 Expressive Web Conversion Table (cubic-bezier + duration ms). */
export const webCurves = {
  expressive: {
    fastSpatial: { easing: 'cubic-bezier(0.42, 1.67, 0.21, 0.90)', durationMs: 350 },
    defaultSpatial: { easing: 'cubic-bezier(0.38, 1.21, 0.22, 1.00)', durationMs: 500 },
    slowSpatial: { easing: 'cubic-bezier(0.39, 1.29, 0.35, 0.98)', durationMs: 650 },
    fastEffects: { easing: 'cubic-bezier(0.31, 0.94, 0.34, 1.00)', durationMs: 150 },
    defaultEffects: { easing: 'cubic-bezier(0.34, 0.80, 0.34, 1.00)', durationMs: 200 },
    slowEffects: { easing: 'cubic-bezier(0.34, 0.88, 0.34, 1.00)', durationMs: 300 },
  },
  standard: {
    fastSpatial: { easing: 'cubic-bezier(0.27, 1.06, 0.18, 1.00)', durationMs: 350 },
    defaultSpatial: { easing: 'cubic-bezier(0.27, 1.06, 0.18, 1.00)', durationMs: 500 },
    slowSpatial: { easing: 'cubic-bezier(0.27, 1.06, 0.18, 1.00)', durationMs: 750 },
    fastEffects: { easing: 'cubic-bezier(0.31, 0.94, 0.34, 1.00)', durationMs: 150 },
    defaultEffects: { easing: 'cubic-bezier(0.34, 0.80, 0.34, 1.00)', durationMs: 200 },
    slowEffects: { easing: 'cubic-bezier(0.34, 0.88, 0.34, 1.00)', durationMs: 300 },
  },
} as const;

/** Closed-form unit spring response at t seconds. */
function sample({ stiffness, damping }: Spring, t: number): number {
  const w = Math.sqrt(stiffness);
  if (damping >= 1) {
    return 1 - (1 + w * t) * Math.exp(-w * t);
  }
  const wd = w * Math.sqrt(1 - damping * damping);
  const env = Math.exp(-damping * w * t);
  return 1 - env * (Math.cos(wd * t) + ((damping * w) / wd) * Math.sin(wd * t));
}

/** Time in seconds until displacement and velocity both settle within 0.002 of rest. */
export function settleTime(spring: Spring): number {
  const step = 0.005;
  let lastOutside = 0;
  for (let t = step; t <= 3; t += step) {
    if (Math.abs(1 - sample(spring, t)) > 0.002) lastOutside = t;
  }
  return Math.max(0.12, lastOutside + step);
}

/** Emit a CSS `linear(...)` timing function + duration string for any M3E spring. */
export function cssSpring(spring: Spring, stops = 22): { duration: string; easing: string } {
  const total = settleTime(spring);
  const values: string[] = [];
  for (let i = 0; i <= stops; i++) {
    const v = i === 0 ? 0 : i === stops ? 1 : sample(spring, (total * i) / stops);
    values.push(v.toFixed(4).replace(/\.?0+$/, ''));
  }
  return {
    duration: `${Math.round(total * 1000)}ms`,
    easing: `linear(${values.join(', ')})`,
  };
}

let cachedMotionCss: string | null = null;

/** Generate inline CSS upgrading modern browsers from cubic-bezier fallbacks to true `linear()` springs. */
export function motionCss(): string {
  if (cachedMotionCss) return cachedMotionCss;
  const exFastS = cssSpring(expressive.spatial.fast);
  const exDefS = cssSpring(expressive.spatial.default);
  const exSlowS = cssSpring(expressive.spatial.slow);
  const stFastS = cssSpring(standard.spatial.fast);
  const stDefS = cssSpring(standard.spatial.default);
  const stSlowS = cssSpring(standard.spatial.slow);

  cachedMotionCss = `@supports (animation-timing-function: linear(0, 1)) {
  :root:not([data-motion='lite']):not([data-motion='standard']) {
    --duration-fast-spatial: ${exFastS.duration};
    --duration-default-spatial: ${exDefS.duration};
    --duration-slow-spatial: ${exSlowS.duration};
    --ease-fast-spatial: ${exFastS.easing};
    --ease-default-spatial: ${exDefS.easing};
    --ease-slow-spatial: ${exSlowS.easing};
    --ease-std-fast-spatial: ${stFastS.easing};
    --ease-std-default-spatial: ${stDefS.easing};
    --ease-std-slow-spatial: ${stSlowS.easing};
    --spring-fast-spatial: var(--duration-fast-spatial) var(--ease-fast-spatial);
    --spring-default-spatial: var(--duration-default-spatial) var(--ease-default-spatial);
    --spring-slow-spatial: var(--duration-slow-spatial) var(--ease-slow-spatial);
    --spring-std-fast-spatial: ${stFastS.duration} ${stFastS.easing};
    --spring-std-default-spatial: ${stDefS.duration} ${stDefS.easing};
    --spring-std-slow-spatial: ${stSlowS.duration} ${stSlowS.easing};
  }
}`;
  return cachedMotionCss;
}
