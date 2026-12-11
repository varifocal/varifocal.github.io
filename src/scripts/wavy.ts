// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.

/**
 * Material 3 Expressive wavy progress indicator controller.
 *
 * Performance optimizations:
 * - Pauses rAF immediately when offscreen, tab hidden, in `lite` mode, or at 0%/100%.
 * - Throttles wave phase updates to ~30fps on mid-tier devices and uses a clean
 *   flat progress line in `lite` / reduced-motion mode so low-end devices do zero SVG churn.
 */

import { getDeviceTier, prefersReducedMotion } from './motion-state';

function buildWavePath(width: number, cy: number, amp: number, wavelength: number, phase: number): string {
  if (width <= 1) return '';
  if (amp <= 0.15) return `M 0 ${cy} L ${width.toFixed(1)} ${cy}`;

  const step = Math.max(4, wavelength / 6);
  const parts: string[] = [];
  for (let x = 0; x <= width; x += step) {
    const y = cy + Math.sin((x / wavelength) * Math.PI * 2 + phase) * amp;
    parts.push(`${x === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(2)}`);
  }
  const endY = cy + Math.sin((width / wavelength) * Math.PI * 2 + phase) * amp;
  parts.push(`L ${width.toFixed(1)} ${endY.toFixed(2)}`);
  return parts.join(' ');
}

export function startWavyBars(): void {
  const nodes = document.querySelectorAll<HTMLElement>('[data-wavy-progress]');
  if (!nodes.length) return;

  nodes.forEach((root) => {
    if (root.dataset.wavyBound === '1') return;
    root.dataset.wavyBound = '1';

    const mode = root.dataset.mode || 'scroll';
    const activePath = root.querySelector<SVGPathElement>('[data-wavy-active]');
    const trackPath = root.querySelector<SVGPathElement>('[data-wavy-track]');
    const svg = root.querySelector<SVGSVGElement>('svg');
    if (!activePath || !svg) return;

    const vb = svg.viewBox.baseVal;
    const totalWidth = vb && vb.width > 0 ? vb.width : 1000;
    const cy = vb && vb.height > 0 ? vb.height / 2 : 6;
    const wavelength = Number(root.dataset.wavelength) || 36;
    const baseAmp = Number(root.dataset.amplitude) || 2.5;

    let progress = mode === 'scroll' ? 0 : Number(root.dataset.value || 0.5);
    let phase = 0;
    let rafId = 0;
    let lastTs = 0;
    let isVisible = true;

    const readScrollProgress = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      return Math.max(0, Math.min(1, window.scrollY / max));
    };

    const render = () => {
      const activeWidth = totalWidth * progress;
      const flat = prefersReducedMotion() || progress <= 0.004 || progress >= 0.996;
      const amp = flat ? 0 : baseAmp;

      activePath.setAttribute('d', buildWavePath(activeWidth, cy, amp, wavelength, phase));
      if (trackPath) {
        const gap = activeWidth > 0 && activeWidth < totalWidth ? 6 : 0;
        const start = Math.min(totalWidth, activeWidth + gap);
        trackPath.setAttribute('d', start < totalWidth ? `M ${start.toFixed(1)} ${cy} L ${totalWidth} ${cy}` : '');
      }
      root.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const shouldAnimate = () =>
      isVisible &&
      document.visibilityState === 'visible' &&
      !prefersReducedMotion() &&
      progress > 0.004 &&
      progress < 0.996;

    const tick = (ts: number) => {
      rafId = 0;
      if (!shouldAnimate()) return;

      const minInterval = getDeviceTier() === 'mid' ? 32 : 16;
      if (lastTs && ts - lastTs < minInterval) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      phase = (phase + dt * 3.2) % (Math.PI * 2);
      render();
      rafId = requestAnimationFrame(tick);
    };

    const kick = () => {
      render();
      if (shouldAnimate() && !rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      } else if (!shouldAnimate()) {
        stopLoop();
      }
    };

    if (mode === 'scroll') {
      let scrollQueued = false;
      const onScroll = () => {
        if (scrollQueued) return;
        scrollQueued = true;
        requestAnimationFrame(() => {
          scrollQueued = false;
          progress = readScrollProgress();
          kick();
        });
      };
      progress = readScrollProgress();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          isVisible = Boolean(entries[0]?.isIntersecting);
          kick();
        },
        { rootMargin: '60px 0px' },
      );
      io.observe(root);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') stopLoop();
      else kick();
    });

    window.addEventListener('vf:motion-change', kick);
    kick();
  });
}

startWavyBars();
