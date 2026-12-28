'use client';

import {
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useRef,
} from 'react';

/** Gestures that start this close to a screen edge belong to the browser (iOS back swipe). */
const EDGE_GUARD = 24;
/** Movement before the gesture picks a direction, and how horizontal it must be. */
const DIRECTION_LOCK = 10;
const HORIZONTAL_RATIO = 1.5;
/** Release past this share of the width, or faster than this (px/ms), closes. */
const CLOSE_PROGRESS = 0.3;
const CLOSE_VELOCITY = 0.5;
/** Full close and spring-back durations (ms); must match chrome.css (--menu-close-ms, data-spring). */
const CLOSE_MS = 350;
const SPRING_MS = 300;
/** A release this long after the last move carries no flick. */
const FLICK_WINDOW_MS = 80;
const MAX_SHIFT = 24;

/**
 * Swipe toward the hamburger side: rewinds the opening while the finger moves, then closes or
 * springs back on release. Returns the pointer handlers to spread on the panel; what they write
 * (custom properties, data-dragging / data-spring / data-swiped) goes on the menu root.
 */
export function useMenuGestures({
  rootRef,
  open,
  flag,
  clearTransient,
  closeMenu,
}: {
  rootRef: RefObject<HTMLDivElement | null>;
  open: boolean;
  flag: (name: string, ms: number, onEnd?: () => void) => void;
  clearTransient: () => void;
  closeMenu: (options: { keepTransient: true }) => void;
}) {
  const drag = useRef({
    id: -1,
    startX: 0,
    startY: 0,
    dx: 0,
    lastX: 0,
    lastT: 0,
    velocity: 0,
    mode: 'idle' as 'idle' | 'pending' | 'drag' | 'ignore',
    frame: 0,
    width: 1,
    dir: 1,
    suppressClick: false,
  });

  const writeDrag = () => {
    const d = drag.current;
    d.frame = 0;
    const root = rootRef.current;
    if (!root) return;
    // p: share of the width travelled toward the hamburger (0 to 1).
    let p = (d.dx * d.dir) / d.width;
    // The wrong way: a little rubber band (at most -0.12), and nothing grows.
    if (p < 0) p = -0.12 * (1 - 1 / (1 + Math.abs(p) * 4));
    const progress = Math.max(0, Math.min(1, p));
    const min = parseFloat(root.style.getPropertyValue('--menu-min')) || 0.02;
    root.style.setProperty('--menu-scale', String(1 - progress * (1 - min)));
    root.style.setProperty('--menu-shift', `${(Math.min(1, p * 4) * MAX_SHIFT * d.dir).toFixed(2)}px`);
    root.style.setProperty('--menu-fade', String(1 - progress * 0.6));
  };

  const clearDragVars = (root: HTMLElement) => {
    root.style.removeProperty('--menu-scale');
    root.style.removeProperty('--menu-shift');
    root.style.removeProperty('--menu-fade');
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    d.suppressClick = false;
    if (e.pointerType === 'mouse' || !open) return;
    const width = window.innerWidth;
    if (e.clientX < EDGE_GUARD || e.clientX > width - EDGE_GUARD) return;
    Object.assign(d, {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      lastX: e.clientX,
      lastT: e.timeStamp,
      velocity: 0,
      mode: 'pending',
      width,
      // Toward the hamburger: right in LTR, left in RTL.
      dir: document.documentElement.dir === 'rtl' ? -1 : 1,
    });
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id || d.mode === 'idle' || d.mode === 'ignore') return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.mode === 'pending') {
      if (Math.hypot(dx, dy) < DIRECTION_LOCK) return;
      if (Math.abs(dx) > Math.abs(dy) * HORIZONTAL_RATIO) {
        d.mode = 'drag';
        clearTransient();
        e.currentTarget.setPointerCapture(e.pointerId);
        rootRef.current?.setAttribute('data-dragging', '');
      } else {
        d.mode = 'ignore';
        return;
      }
    }
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.velocity = ((e.clientX - d.lastX) / dt) * d.dir;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    d.dx = dx;
    if (!d.frame) d.frame = requestAnimationFrame(writeDrag);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (e.pointerId !== d.id) return;
    const wasDragging = d.mode === 'drag';
    d.mode = 'idle';
    d.id = -1;
    if (!wasDragging) return;
    d.suppressClick = true;
    cancelAnimationFrame(d.frame);
    d.frame = 0;
    const root = rootRef.current;
    if (!root) return;
    // Final position from the release itself; a flick only counts if the finger was still moving.
    if (e.type === 'pointerup') d.dx = e.clientX - d.startX;
    const velocity = e.timeStamp - d.lastT > FLICK_WINDOW_MS ? 0 : d.velocity;
    const progress = Math.max(0, Math.min(1, (d.dx * d.dir) / d.width));
    const closing =
      e.type === 'pointerup' && (progress > CLOSE_PROGRESS || (progress > 0 && velocity > CLOSE_VELOCITY));
    if (closing) {
      // Carry on from here, with time in proportion to the distance left. The panel keeps its
      // dragged shift and fade until the close is over.
      // data-open goes off in this same task (React's commit later is a no-op), so the disc's first
      // transition is straight toward the X, never a frame back toward full size.
      root.removeAttribute('data-open');
      root.style.setProperty('--menu-close-ms', `${Math.max(120, Math.round(CLOSE_MS * (1 - progress)))}ms`);
      root.style.removeProperty('--menu-scale');
      flag('data-swiped', CLOSE_MS + 150, () => {
        root.style.removeProperty('--menu-close-ms');
        clearDragVars(root);
      });
      root.removeAttribute('data-dragging');
      closeMenu({ keepTransient: true });
    } else {
      flag('data-spring', SPRING_MS + 50);
      clearDragVars(root);
      root.removeAttribute('data-dragging');
    }
  };

  // A drag must not end as a tap on whatever link it started on.
  const onClickCapture = (e: ReactMouseEvent) => {
    if (drag.current.suppressClick) {
      drag.current.suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onClickCapture,
  };
}
