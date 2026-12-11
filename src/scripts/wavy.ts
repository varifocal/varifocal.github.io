// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Real-time Material 3 Expressive wavy linear progress renderer.
 * Draws exact C1-smooth cubic Bezier sinusoidal paths with true rounded
 * endcaps, M3 track gaps, and amplitude damping near 0% and 100%.
 *
 * Uses zero layout thrashing: only updates SVG `d` attributes while visible,
 * and pauses continuous flow in Lite / reduced-motion modes.
 */

const HEIGHT = 12;
const CY = HEIGHT / 2;

interface BarState {
  el: HTMLElement;
  svg: SVGSVGElement;
  track: SVGPathElement;
  active: SVGPathElement;
  mode: 'scroll' | 'determinate' | 'indeterminate';
  compact: boolean;
  width: number;
  visible: boolean;
  target: number;
  current: number;
  phase: number;
  indetTime: number;
  dirty: boolean;
}

const bars = new Set<BarState>();
let raf = 0;
let lastTs = 0;
let scrollWired = false;
let reducedMotion = false;

function isLiteMotion(): boolean {
  return reducedMotion || document.documentElement.dataset.motion === 'lite';
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Smooth Material-style ease-in-out curve for indeterminate bar heads/tails. */
function easeInOut(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

function easeOut(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

function windowProgress(t: number, start: number, end: number): number {
  return clamp01((t - start) / (end - start));
}

/**
 * Appends an analytically accurate Hermite cubic-Bezier sine wave from x0 to x1
 * with rounded endcaps and zero clipping artifacts.
 */
function appendWave(
  parts: string[],
  x0: number,
  x1: number,
  amp: number,
  wavelength: number,
  phase: number,
): void {
  const len = x1 - x0;
  if (len < 0.5) return;

  if (amp < 0.08) {
    parts.push(`M${x0.toFixed(2)} ${CY} L${x1.toFixed(2)} ${CY}`);
    return;
  }

  const k = (Math.PI * 2) / wavelength;
  const step = wavelength / 6;
  const yAt = (x: number) => CY + Math.sin((x - phase) * k) * amp;
  const dyAt = (x: number) => Math.cos((x - phase) * k) * amp * k;

  let x = x0;
  let y = yAt(x);
  let dy = dyAt(x);
  parts.push(`M${x.toFixed(2)} ${y.toFixed(2)}`);

  while (x < x1 - 0.01) {
    const nx = Math.min(x + step, x1);
    const h = nx - x;
    const ny = yAt(nx);
    const ndy = dyAt(nx);
    const c1x = x + h / 3;
    const c1y = y + (h / 3) * dy;
    const c2x = nx - h / 3;
    const c2y = ny - (h / 3) * ndy;
    parts.push(
      `C${c1x.toFixed(2)} ${c1y.toFixed(2)},${c2x.toFixed(2)} ${c2y.toFixed(2)},${nx.toFixed(2)} ${ny.toFixed(2)}`,
    );
    x = nx;
    y = ny;
    dy = ndy;
  }
}

function appendFlat(parts: string[], x0: number, x1: number): void {
  if (x1 - x0 < 0.5) return;
  parts.push(`M${x0.toFixed(2)} ${CY} L${x1.toFixed(2)} ${CY}`);
}

function measureScrollRatio(): number {
  const doc = document.documentElement;
  const max = doc.scrollHeight - doc.clientHeight;
  return max > 24 ? clamp01(window.scrollY / max) : 0;
}

function drawBar(bar: BarState): void {
  const w = bar.width;
  if (w <= 4) return;

  const stroke = bar.compact ? 3 : 3.8;
  const pad = stroke / 2 + 1;
  const left = pad;
  const right = w - pad;
  const span = Math.max(0, right - left);
  // Center-to-center gap so visual clear space between rounded caps is ~4.5px.
  const gap = stroke + 5;
  const wavelength = bar.compact ? 36 : 40;
  const baseAmp = bar.compact ? 2.4 : 3.0;

  const activeParts: string[] = [];
  const trackParts: string[] = [];

  if (bar.mode === 'indeterminate') {
    const t = bar.indetTime;
    const segs: [number, number][] = [];

    const h1 = easeOut(windowProgress(t, 0.0, 0.56));
    const t1 = easeInOut(windowProgress(t, 0.16, 0.74));
    if (h1 - t1 > 0.01) segs.push([left + t1 * span, left + h1 * span]);

    const h2 = easeOut(windowProgress(t, 0.52, 0.94));
    const t2 = easeInOut(windowProgress(t, 0.66, 1.0));
    if (h2 - t2 > 0.01) segs.push([left + t2 * span, left + h2 * span]);

    segs.sort((a, b) => a[0] - b[0]);

    let cursor = left;
    for (const [s0, s1] of segs) {
      if (s0 - gap > cursor) {
        appendFlat(trackParts, cursor, s0 - gap);
      }
      const damp = smoothstep(0, 26, s1 - s0);
      appendWave(activeParts, s0, s1, baseAmp * damp, wavelength, bar.phase);
      cursor = Math.max(cursor, s1 + gap);
    }
    if (right > cursor) {
      appendFlat(trackParts, cursor, right);
    }
  } else {
    const p = clamp01(bar.current);
    const activeEnd = left + p * span;

    // Signature M3 Expressive amplitude damping at 0% and 100%.
    const inDamp = smoothstep(0, 0.07, p);
    const outDamp = 1 - smoothstep(0.93, 1.0, p);
    const amp = baseAmp * inDamp * outDamp;

    if (p > 0.002) {
      appendWave(activeParts, left, activeEnd, amp, wavelength, bar.phase);
      if (right > activeEnd + gap) {
        appendFlat(trackParts, activeEnd + gap, right);
      }
    } else {
      appendFlat(trackParts, left, right);
    }
  }

  bar.track.setAttribute('d', trackParts.join(' '));
  bar.active.setAttribute('d', activeParts.join(' '));
  bar.dirty = false;
}

function isRendered(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.closest('[hidden]')) return false;
  const dialog = el.closest('dialog');
  if (dialog && !dialog.open) return false;
  return true;
}

function needsLoop(bar: BarState): boolean {
  if (!bar.visible || !isRendered(bar.el) || bar.width <= 4) return false;
  if (bar.dirty) return true;
  const lite = isLiteMotion();
  if (bar.mode === 'indeterminate') return true;
  if (bar.mode === 'scroll') {
    if (Math.abs(bar.target - bar.current) > 0.0008) return true;
    // Flow calmly when scrolled and not in lite mode and not settled at 100%.
    return !lite && bar.current > 0.004 && bar.current < 0.996;
  }
  return !lite && bar.current > 0.004 && bar.current < 0.996;
}

function step(ts: number): void {
  raf = 0;
  if (document.visibilityState === 'hidden') {
    lastTs = 0;
    return;
  }
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 1 / 60;
  lastTs = ts;

  const lite = isLiteMotion();
  let keepGoing = false;

  for (const bar of bars) {
    if (!bar.el.isConnected) {
      bars.delete(bar);
      continue;
    }
    if (!bar.visible || !isRendered(bar.el)) continue;

    if (bar.width <= 4) {
      const rect = bar.el.getBoundingClientRect();
      if (rect.width > 4) {
        bar.width = rect.width;
        bar.svg.setAttribute('viewBox', `0 0 ${bar.width.toFixed(1)} ${HEIGHT}`);
      } else {
        continue;
      }
    }

    if (bar.mode === 'indeterminate') {
      const period = lite ? 3.2 : 1.85;
      bar.indetTime = (bar.indetTime + dt / period) % 1;
      if (!lite) bar.phase = (bar.phase + 44 * dt) % 4000;
      drawBar(bar);
      keepGoing = true;
    } else {
      // Smooth spring-like catch-up for scroll/determinate changes.
      const diff = bar.target - bar.current;
      if (Math.abs(diff) > 0.0005) {
        const factor = lite ? 1 : 1 - Math.exp(-18 * dt);
        bar.current += diff * factor;
        if (Math.abs(bar.target - bar.current) <= 0.0005) bar.current = bar.target;
        bar.dirty = true;
      }

      if (!lite && bar.current > 0.004 && bar.current < 0.996) {
        // Calm forward wave drift (left-to-right, matching reading direction).
        bar.phase = (bar.phase + 22 * dt) % 4000;
        bar.dirty = true;
      }

      if (bar.dirty) drawBar(bar);
      if (needsLoop(bar)) keepGoing = true;
    }
  }

  if (keepGoing) {
    raf = requestAnimationFrame(step);
  } else {
    lastTs = 0;
  }
}

function kick(): void {
  if (!raf && bars.size > 0) {
    lastTs = 0;
    raf = requestAnimationFrame(step);
  }
}

function syncScrollBars(): void {
  const ratio = measureScrollRatio();
  const pct = Math.round(ratio * 100);
  let anyActive = false;

  for (const bar of bars) {
    if (bar.mode !== 'scroll') continue;
    bar.target = ratio;
    bar.el.setAttribute('aria-valuenow', String(pct));
    bar.el.toggleAttribute('data-scrolled', ratio > 0.004);
    bar.dirty = true;
    anyActive = true;
  }
  if (anyActive) kick();
}

const intersection =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          for (const bar of bars) {
            if (bar.el === entry.target) {
              bar.visible = entry.isIntersecting;
              if (bar.visible) {
                bar.dirty = true;
                kick();
              }
            }
          }
        }
      })
    : undefined;

const resizeObserver =
  typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver((entries) => {
        for (const entry of entries) {
          for (const bar of bars) {
            if (bar.el === entry.target) {
              const w = entry.contentRect.width;
              if (w > 4 && Math.abs(w - bar.width) > 0.5) {
                bar.width = w;
                bar.svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${HEIGHT}`);
                bar.dirty = true;
                kick();
              }
            }
          }
        }
      })
    : undefined;

/** Initializes all wavy linear progress bars on the page. */
export function startWavyBars(): void {
  if (!scrollWired) {
    scrollWired = true;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = mq.matches;
    mq.addEventListener('change', (e) => {
      reducedMotion = e.matches;
      refreshWavyBars();
    });

    window.addEventListener('scroll', syncScrollBars, { passive: true });
    window.addEventListener('resize', syncScrollBars, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        syncScrollBars();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        lastTs = 0;
      }
    });

    // Re-evaluate when user switches motion mode (Expressive / Standard / Lite).
    new MutationObserver(() => refreshWavyBars()).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion'],
    });
  }

  document.querySelectorAll<HTMLElement>('[data-wavy-progress]').forEach((el) => {
    if (el.dataset.wavyBound) return;
    const svg = el.querySelector<SVGSVGElement>('.wavy-canvas');
    const track = el.querySelector<SVGPathElement>('.wavy-track');
    const active = el.querySelector<SVGPathElement>('.wavy-active');
    if (!svg || !track || !active) return;

    el.dataset.wavyBound = '1';
    const mode = (el.dataset.wavyProgress as BarState['mode']) ?? 'indeterminate';
    const initial =
      mode === 'scroll'
        ? measureScrollRatio()
        : mode === 'determinate'
          ? clamp01(Number(el.dataset.wavyValue ?? 0) / 100)
          : 0;

    const width = el.getBoundingClientRect().width;
    if (width > 4) {
      svg.setAttribute('viewBox', `0 0 ${width.toFixed(1)} ${HEIGHT}`);
    }

    const state: BarState = {
      el,
      svg,
      track,
      active,
      mode,
      compact: el.hasAttribute('data-wavy-compact'),
      width,
      visible: true,
      target: initial,
      current: initial,
      phase: 0,
      indetTime: 0,
      dirty: true,
    };

    if (mode === 'scroll') {
      el.setAttribute('aria-valuenow', String(Math.round(initial * 100)));
      el.toggleAttribute('data-scrolled', initial > 0.004);
    }

    bars.add(state);
    intersection?.observe(el);
    resizeObserver?.observe(el);
    drawBar(state);
  });

  kick();
}

/** Wakes up wavy bars after their container (dialog, nav loader) becomes visible. */
export function refreshWavyBars(): void {
  for (const bar of bars) {
    const w = bar.el.getBoundingClientRect().width;
    if (w > 4) {
      bar.width = w;
      bar.svg.setAttribute('viewBox', `0 0 ${w.toFixed(1)} ${HEIGHT}`);
    }
    bar.dirty = true;
  }
  kick();
}
