// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
import { springToCss, type Spring } from './spring';

/**
 * Material 3 Expressive & Standard motion schemes (m3.material.io/styles/motion).
 *
 * Spatial springs move, resize, and reshape elements and may overshoot in the
 * Expressive scheme. Effects springs animate colour and opacity and are always
 * critically damped (dampingRatio = 1) so they never bounce.
 */
export const springs = {
  'fast-spatial': { stiffness: 800, dampingRatio: 0.6 },
  'default-spatial': { stiffness: 380, dampingRatio: 0.8 },
  'slow-spatial': { stiffness: 200, dampingRatio: 0.8 },
  'fast-effects': { stiffness: 3800, dampingRatio: 1 },
  'default-effects': { stiffness: 1600, dampingRatio: 1 },
  'slow-effects': { stiffness: 800, dampingRatio: 1 },
} satisfies Record<string, Spring>;

/**
 * Official Material 3 Standard spatial springs: functional, snappy, near
 * critically damped (0.9) with minimal overshoot. Used for utilitarian UI
 * controls and when the user picks Standard motion mode.
 */
export const standardSpatialSprings = {
  'fast-spatial': { stiffness: 1400, dampingRatio: 0.9 },
  'default-spatial': { stiffness: 700, dampingRatio: 0.9 },
  'slow-spatial': { stiffness: 300, dampingRatio: 0.9 },
} satisfies Record<string, Spring>;

export type SpringName = keyof typeof springs;

let cached: string | undefined;

/**
 * Custom properties for every spring, e.g.
 *   transition: transform var(--spring-fast-spatial);
 *   transition: translate var(--spring-std-fast-spatial);
 * where the value is "<duration> <easing>".
 * Standard mode swaps spatial springs to the M3 Standard scheme; Lite mode
 * zeroes all spring durations.
 */
export function motionCss(): string {
  if (cached) return cached;

  const expressive: string[] = [];
  const standard: string[] = [];
  const lite: string[] = [];

  for (const [name, spring] of Object.entries(springs)) {
    const { easing, duration } = springToCss(spring);
    expressive.push(`--ease-${name}: ${easing};`);
    expressive.push(`--duration-${name}: ${duration}ms;`);
    expressive.push(`--spring-${name}: var(--duration-${name}) var(--ease-${name});`);
    lite.push(`--duration-${name}: 0ms;`);
  }

  for (const [name, spring] of Object.entries(standardSpatialSprings)) {
    const { easing, duration } = springToCss(spring);
    // Dedicated --spring-std-* tokens for utilitarian controls in any scheme.
    expressive.push(`--ease-std-${name}: ${easing};`);
    expressive.push(`--duration-std-${name}: ${duration}ms;`);
    expressive.push(`--spring-std-${name}: var(--duration-std-${name}) var(--ease-std-${name});`);
    // When Standard scheme is active globally, override the main spatial tokens.
    standard.push(`--ease-${name}: ${easing};`);
    standard.push(`--duration-${name}: ${duration}ms;`);
    lite.push(`--duration-std-${name}: 0ms;`);
  }

  cached =
    `:root{${expressive.join('')}}` +
    `:root[data-motion='standard']{${standard.join('')}}` +
    `:root[data-motion='lite']{${lite.join('')}}`;
  return cached;
}
