// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Shared client-side motion and device-tier state.
 * Keeps every interactive script in sync with the active motion preset
 * (`expressive`, `standard`, `lite`) and the OS reduced-motion preference.
 */

export type MotionLevel = 'expressive' | 'standard' | 'lite';
export type MotionPref = 'auto' | MotionLevel;
export type DeviceTier = 'high' | 'mid' | 'potato';

const reducedQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

export function getMotionLevel(): MotionLevel {
  const value = document.documentElement.dataset.motion;
  if (value === 'lite' || value === 'standard' || value === 'expressive') return value;
  return reducedQuery?.matches ? 'lite' : 'expressive';
}

export function getDeviceTier(): DeviceTier {
  const value = document.documentElement.dataset.tier;
  if (value === 'potato' || value === 'mid' || value === 'high') return value;
  return 'high';
}

export function prefersReducedMotion(): boolean {
  return Boolean(reducedQuery?.matches) || getMotionLevel() === 'lite';
}

export function isExpressiveMotion(): boolean {
  return getMotionLevel() === 'expressive' && !reducedQuery?.matches;
}

export function isBareMode(): boolean {
  return document.documentElement.dataset.bare === '1';
}

export function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}
