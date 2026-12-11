// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Varifocal. Licensed under the GNU AGPL v3.0 or later. See LICENSE.
/**
 * Material 3 Expressive pointer-origin radial ripple + GPU-composited
 * interruptible spring physics for buttons, cards, nav items, and
 * neighbor-push recoil across the entire site (including Starlight docs,
 * blog posts, and custom help pages).
 *
 * Uses analytical damped harmonic oscillator keyframes on the Web Animations
 * API compositor thread with zero layout reflow during animation, smooth
 * mid-flight interruption, and crisp M3 Expressive overshoot.
 */

const RIPPLE_SELECTOR = [
  '.btn',
  '.state',
  '.segment',
  '.list-row',
  '.sl-link-card',
  '.pagination-links a',
  '.sidebar-content a',
  '.sidebar-content summary',
  'starlight-toc a',
  'mobile-starlight-toc .toggle',
  '.sl-edit-pencil',
  '.switch-pill',
  '.icon-btn',
  '.shot-btn',
  '.page-btn',
  '.page-nav',
  '.faq-summary',
  '.filter-pill',
  '.support-channel',
  '.cl-card',
  '.result',
  '.search-chip',
  '.footer-pill',
  '.account-card',
  '.guide-card',
  '.side-link',
].join(', ');

/** Every card, row, and interactive container across custom pages, docs, blog, and help pages. */
const SPRING_CARD_SELECTOR = [
  '.xcard',
  '.tile',
  '.device-card',
  '.category-card',
  '.build-row',
  '.other-files',
  '.android-hub',
  '.hero',
  '.card',
  '.list-row',
  '.shot',
  '.shot-btn',
  '.post-card',
  '.contrib-card',
  '.mdx-dl-card',
  '.mdx-callout',
  '.spec-strip > div',
  '.sl-link-card',
  '.pagination-links a',
  '.sl-steps > li',
  '.result',
  '.folder-head',
  '.crumb-chip',
  '.starlight-aside',
  '.faq-item',
  '.cl-card',
  '.support-channel',
  '.support-sponsor',
  '.support-step',
  '.blog-meta-pill',
  '.account-card',
  '.guide-card',
  '.ethos-card',
].join(', ');

/** Controls that widen slightly on press/hover and push adjacent siblings outward. */
const PUSH_CONTROL_SELECTOR = [
  '.btn',
  '.segment',
  '.icon-btn',
  '.page-btn',
  '.page-nav',
  '.floating-toolbar .item',
  '.crumb-chip',
  '.crumb-link',
  '.brand',
  '.sl-edit-pencil',
  '.sidebar-content a',
  'starlight-toc a',
  '.filter-pill',
  '.search-chip',
  '.meta-tag',
  '.footer-pill',
  '.side-link',
  '.toc-item-link',
].join(', ');

/** Horizontal control groups that also get subtle pointer-fine hover neighbor nudge. */
const HOVER_NUDGE_CONTAINER_SELECTOR = [
  '.button-group',
  '.connected-group',
  '.trail',
  '.floating-toolbar',
  '.filter-pills',
  '.search-chips',
  '.meta-tags',
  '.footer-row',
  '.device-pills',
].join(', ');

/** Siblings eligible to be nudged outward by an adjacent pressed/hovered control or card. */
const NUDGEABLE_SIBLING_SELECTOR = [
  'li',
  '.btn',
  '.segment',
  '.icon-btn',
  '.page-btn',
  '.page-nav',
  '.device-card',
  '.category-card',
  '.build-row',
  '.list-row',
  '.card',
  '.post-card',
  '.shot-item',
  '.sl-link-card',
  '.shot',
  '.crumb-chip',
  '.crumb-link',
  '.brand',
  '.sep',
  '.filter-pill',
  '.search-chip',
  '.meta-tag',
  '.faq-item',
  '.cl-card',
  '.support-channel',
  '.support-step',
  '.footer-pill',
  '.account-card',
  '.guide-card',
  '.side-link',
  'a',
  'button',
].join(', ');

const MIN_PRESS_MS = 90;
const MOVE_CANCEL_PX = 12;

interface Pose {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

interface SpringSpec {
  stiffness: number;
  dampingRatio: number;
  durationMs: number;
}

interface SpringJob {
  from: Pose;
  to: Pose;
  spec: SpringSpec;
  startedAt: number;
  anim: Animation;
}

const IDENTITY: Pose = { x: 0, y: 0, sx: 1, sy: 1 };

const PRESS_SPRING: SpringSpec = { stiffness: 640, dampingRatio: 0.76, durationMs: 220 };
const HOVER_SPRING: SpringSpec = { stiffness: 560, dampingRatio: 0.72, durationMs: 320 };
const RELEASE_EXPRESSIVE: SpringSpec = { stiffness: 500, dampingRatio: 0.54, durationMs: 460 };
const RELEASE_STANDARD: SpringSpec = { stiffness: 860, dampingRatio: 0.86, durationMs: 260 };

const activeJobs = new WeakMap<HTMLElement, SpringJob>();
const holdTimers = new WeakMap<HTMLElement, number>();

/** Analytical damped harmonic oscillator progress p(t), with expressive overshoot when dampingRatio < 1. */
function evalSpring(tSec: number, stiffness: number, dampingRatio: number): number {
  if (tSec <= 0) return 0;
  const wn = Math.sqrt(stiffness);
  if (dampingRatio < 1) {
    const sq = Math.sqrt(1 - dampingRatio * dampingRatio);
    const wd = wn * sq;
    const decay = Math.exp(-dampingRatio * wn * tSec);
    return 1 - decay * (Math.cos(wd * tSec) + (dampingRatio / sq) * Math.sin(wd * tSec));
  }
  const decay = Math.exp(-wn * tSec);
  return 1 - decay * (1 + wn * tSec);
}

function lerp(a: number, b: number, p: number): number {
  return a + (b - a) * p;
}

function poseAt(job: SpringJob, now: number): Pose {
  const elapsedMs = now - job.startedAt;
  if (elapsedMs >= job.spec.durationMs) return job.to;
  const p = evalSpring(elapsedMs / 1000, job.spec.stiffness, job.spec.dampingRatio);
  return {
    x: lerp(job.from.x, job.to.x, p),
    y: lerp(job.from.y, job.to.y, p),
    sx: lerp(job.from.sx, job.to.sx, p),
    sy: lerp(job.from.sy, job.to.sy, p),
  };
}

function poseToTransform(pose: Pose): string {
  return `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0) scale(${pose.sx.toFixed(4)}, ${pose.sy.toFixed(4)})`;
}

function isIdentity(pose: Pose): boolean {
  return (
    Math.abs(pose.x) < 0.01 &&
    Math.abs(pose.y) < 0.01 &&
    Math.abs(pose.sx - 1) < 0.0005 &&
    Math.abs(pose.sy - 1) < 0.0005
  );
}

function springTo(el: HTMLElement, to: Pose, spec: SpringSpec, holdFinal: boolean): void {
  const now = performance.now();
  const prev = activeJobs.get(el);
  const from = prev ? poseAt(prev, now) : IDENTITY;
  if (prev) prev.anim.cancel();

  const steps = 20;
  const keyframes: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const p = i === steps ? 1 : evalSpring((frac * spec.durationMs) / 1000, spec.stiffness, spec.dampingRatio);
    const pose: Pose = {
      x: lerp(from.x, to.x, p),
      y: lerp(from.y, to.y, p),
      sx: lerp(from.sx, to.sx, p),
      sy: lerp(from.sy, to.sy, p),
    };
    keyframes.push({
      offset: frac,
      transform: i === steps && isIdentity(to) ? 'none' : poseToTransform(pose),
    });
  }

  const anim = el.animate(keyframes, {
    duration: spec.durationMs,
    easing: 'linear',
    fill: holdFinal ? 'forwards' : 'none',
  });

  const job: SpringJob = { from, to, spec, startedAt: now, anim };
  activeJobs.set(el, job);

  if (!holdFinal) {
    anim.onfinish = () => {
      if (activeJobs.get(el) === job) {
        activeJobs.delete(el);
      }
    };
  }
}

interface NudgeTarget {
  el: HTMLElement;
  nx: number;
  ny: number;
}

/** Pure DOM-read pass: computes immediate visual neighbors and outward push vectors. */
function measureNeighbors(originEl: HTMLElement, strengthPx: number): NudgeTarget[] {
  const layoutItem =
    originEl.parentElement?.tagName === 'LI' && originEl.parentElement.parentElement
      ? originEl.parentElement
      : originEl;

  const parent = layoutItem.parentElement;
  if (!parent) return [];
  if (/^(BODY|HTML|MAIN|SECTION|ARTICLE)$/i.test(parent.tagName)) return [];

  const siblings = Array.from(parent.children).filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement &&
      child !== layoutItem &&
      !child.hidden &&
      !child.hasAttribute('data-filtered-out') &&
      (child.matches(NUDGEABLE_SIBLING_SELECTOR) || parent.classList.contains('spec-strip')),
  );
  if (siblings.length === 0) return [];

  const rect = layoutItem.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return [];

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxGap = 60;
  const results: NudgeTarget[] = [];

  for (const sib of siblings) {
    const sr = sib.getBoundingClientRect();
    if (sr.width === 0 || sr.height === 0) continue;

    const gapX = Math.max(0, sr.left - rect.right, rect.left - sr.right);
    const gapY = Math.max(0, sr.top - rect.bottom, rect.top - sr.bottom);
    const edgeDist = Math.hypot(gapX, gapY);

    const sameRow = gapY === 0 && gapX <= 150;
    if (edgeDist > maxGap && !sameRow) continue;

    const scx = sr.left + sr.width / 2;
    const scy = sr.top + sr.height / 2;
    const vx = scx - cx;
    const vy = scy - cy;
    const len = Math.hypot(vx, vy);
    if (len < 1) continue;

    const falloff = edgeDist <= maxGap ? 1 : 0.45;
    const push = strengthPx * falloff;
    results.push({
      el: sib,
      nx: (vx / len) * push,
      ny: (vy / len) * push,
    });
  }

  return results;
}

function getLayer(host: HTMLElement): HTMLElement {
  let layer = host.querySelector<HTMLElement>(':scope > .vf-ripple-layer');
  if (!layer) {
    layer = document.createElement('span');
    layer.className = 'vf-ripple-layer';
    layer.setAttribute('aria-hidden', 'true');
    host.prepend(layer);
  }
  return layer;
}

function reducedMotion(): boolean {
  return (
    document.documentElement.dataset.motion === 'lite' ||
    document.documentElement.dataset.bare === '1' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function initRipples(): void {
  const win = window as Window & { __vfRippleBound?: boolean };
  if (win.__vfRippleBound) return;
  win.__vfRippleBound = true;

  // Track active hover-nudge group so siblings spring back cleanly on leave.
  let hoveredEl: HTMLElement | null = null;
  let hoveredNeighbors: NudgeTarget[] = [];

  const clearHoverNudge = () => {
    if (!hoveredEl) return;
    const releaseSpec =
      document.documentElement.dataset.motion === 'standard' ? RELEASE_STANDARD : RELEASE_EXPRESSIVE;
    springTo(hoveredEl, IDENTITY, releaseSpec, false);
    for (const n of hoveredNeighbors) {
      springTo(n.el, IDENTITY, releaseSpec, false);
    }
    hoveredEl = null;
    hoveredNeighbors = [];
  };

  // Subtle M3 Expressive hover neighbor-push inside horizontal button/chip/nav groups on mouse
  document.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType !== 'mouse' || reducedMotion()) return;
      if (document.documentElement.dataset.motion === 'standard') return;
      const target = (event.target as Element | null)?.closest<HTMLElement>(PUSH_CONTROL_SELECTOR);
      if (!target || target === hoveredEl) return;
      const group = target.closest<HTMLElement>(HOVER_NUDGE_CONTAINER_SELECTOR);
      if (!group) return;

      clearHoverNudge();
      const neighbors = measureNeighbors(target, 3.5);
      if (neighbors.length === 0) return;

      hoveredEl = target;
      hoveredNeighbors = neighbors;
      springTo(target, { x: 0, y: 0, sx: 1.03, sy: 1.01 }, HOVER_SPRING, true);
      for (const n of neighbors) {
        springTo(n.el, { x: n.nx, y: n.ny, sx: 1, sy: 1 }, HOVER_SPRING, true);
      }

      const onLeave = () => {
        target.removeEventListener('pointerleave', onLeave);
        if (hoveredEl === target) clearHoverNudge();
      };
      target.addEventListener('pointerleave', onLeave, { passive: true });
    },
    { passive: true },
  );

  // Primary pointerdown: full M3 Expressive press squish + neighbor push + bouncy spring release + radial ripple
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      if (reducedMotion()) return;

      const target = event.target as Element | null;
      if (!target) return;

      // Clear any active hover nudge so press owns the spring cleanly
      if (hoveredEl) {
        hoveredEl = null;
        hoveredNeighbors = [];
      }

      // ---- 1. Pure READ phase (batch all geometry reads before any DOM write) ----
      const control = target.closest<HTMLElement>(PUSH_CONTROL_SELECTOR);
      const card = target.closest<HTMLElement>(SPRING_CARD_SELECTOR);
      const isButtonPress =
        Boolean(control) &&
        (!card || (card.contains(control!) && control !== card && !control!.classList.contains('xcard-trigger')));
      const springTarget = isButtonPress ? control! : card;
      const springAllowed =
        Boolean(springTarget) &&
        !springTarget!.hasAttribute('disabled') &&
        springTarget!.getAttribute('aria-disabled') !== 'true';

      let primaryRect: DOMRect | null = null;
      let neighbors: NudgeTarget[] = [];
      if (springAllowed && springTarget) {
        primaryRect = springTarget.getBoundingClientRect();
        if (primaryRect.width > 0 && primaryRect.height > 0) {
          neighbors = measureNeighbors(springTarget, isButtonPress ? 8 : 6);
        } else {
          primaryRect = null;
        }
      }

      const rippleHost = target.closest<HTMLElement>(RIPPLE_SELECTOR);
      const rippleAllowed =
        Boolean(rippleHost) &&
        !rippleHost!.hasAttribute('disabled') &&
        rippleHost!.getAttribute('aria-disabled') !== 'true' &&
        !rippleHost!.hasAttribute('data-no-ripple');
      const rippleRect = rippleAllowed && rippleHost ? rippleHost.getBoundingClientRect() : null;

      // ---- 2. Pure WRITE phase (GPU compositor animations + radial ripple) ----
      const releaseSpec =
        document.documentElement.dataset.motion === 'standard' ? RELEASE_STANDARD : RELEASE_EXPRESSIVE;

      if (springTarget && primaryRect) {
        const prevHold = holdTimers.get(springTarget);
        if (prevHold) clearTimeout(prevHold);

        const targetPose: Pose = isButtonPress
          ? { x: 0, y: 0, sx: 1.05, sy: 0.945 }
          : {
              x: 0,
              y: 0,
              sx: primaryRect.width > 560 ? 0.984 : primaryRect.width > 380 ? 0.974 : 0.962,
              sy: primaryRect.width > 560 ? 0.984 : primaryRect.width > 380 ? 0.974 : 0.962,
            };

        springTo(springTarget, targetPose, PRESS_SPRING, true);
        for (const n of neighbors) {
          springTo(n.el, { x: n.nx, y: n.ny, sx: 1, sy: 1 }, PRESS_SPRING, true);
        }

        const startX = event.clientX;
        const startY = event.clientY;
        const downAt = performance.now();
        let ended = false;

        const finishSpring = (cancelled: boolean) => {
          if (ended) return;
          ended = true;
          window.removeEventListener('pointerup', onSpringUp);
          window.removeEventListener('pointercancel', onSpringCancel);
          window.removeEventListener('pointermove', onSpringMove);

          const releaseAll = () => {
            springTo(springTarget, IDENTITY, releaseSpec, false);
            for (const n of neighbors) {
              springTo(n.el, IDENTITY, releaseSpec, false);
            }
          };

          const elapsed = performance.now() - downAt;
          if (cancelled || elapsed >= MIN_PRESS_MS) {
            releaseAll();
          } else {
            const t = window.setTimeout(releaseAll, MIN_PRESS_MS - elapsed);
            holdTimers.set(springTarget, t);
          }
        };

        const onSpringUp = () => finishSpring(false);
        const onSpringCancel = () => finishSpring(true);
        const onSpringMove = (moveEvent: PointerEvent) => {
          if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) > MOVE_CANCEL_PX) {
            finishSpring(true);
          }
        };

        window.addEventListener('pointerup', onSpringUp, { passive: true });
        window.addEventListener('pointercancel', onSpringCancel, { passive: true });
        window.addEventListener('pointermove', onSpringMove, { passive: true });
      }

      if (rippleHost && rippleRect && rippleRect.width > 0 && rippleRect.height > 0) {
        const x = event.clientX - rippleRect.left;
        const y = event.clientY - rippleRect.top;
        const maxX = Math.max(x, rippleRect.width - x);
        const maxY = Math.max(y, rippleRect.height - y);
        const diameter = Math.hypot(maxX, maxY) * 2;

        const wave = document.createElement('span');
        wave.className = 'vf-ripple-wave';
        wave.style.width = `${diameter}px`;
        wave.style.height = `${diameter}px`;
        wave.style.left = `${x - diameter / 2}px`;
        wave.style.top = `${y - diameter / 2}px`;

        const layer = getLayer(rippleHost);
        layer.append(wave);

        requestAnimationFrame(() => {
          wave.dataset.active = '';
        });

        let released = false;
        const releaseRipple = () => {
          if (released) return;
          released = true;
          wave.dataset.fade = '';
          const cleanup = () => {
            wave.remove();
            if (layer.childElementCount === 0) layer.remove();
          };
          wave.addEventListener('transitionend', cleanup, { once: true });
          window.setTimeout(cleanup, 460);
        };

        const onUp = () => {
          releaseRipple();
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          rippleHost.removeEventListener('pointerleave', onUp);
        };

        window.addEventListener('pointerup', onUp, { passive: true });
        window.addEventListener('pointercancel', onUp, { passive: true });
        rippleHost.addEventListener('pointerleave', onUp, { passive: true });
      }
    },
    { passive: true },
  );
}
