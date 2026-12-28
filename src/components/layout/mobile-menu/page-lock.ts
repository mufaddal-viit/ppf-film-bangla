'use client';

import { type RefObject, useCallback, useRef } from 'react';

/** iOS-safe page lock: pins the body behind the open menu and makes everything but the menu inert. */
export function usePageLock(rootRef: RefObject<HTMLDivElement | null>) {
  /** Saved scroll position while the page is pinned. */
  const scrollYRef = useRef(0);
  const inertRef = useRef<Element[]>([]);

  const lockPage = useCallback(() => {
    const { body, documentElement: html } = document;
    scrollYRef.current = window.scrollY;
    // Keep the scrollbar's space where it takes any (desktop-class browsers at tablet widths), so
    // nothing behind reflows and the X lands exactly on the hamburger.
    if (window.innerWidth > html.clientWidth) html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollYRef.current}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    // Everything except the menu is out of reach for focus and assistive tech.
    inertRef.current = Array.from(body.children).filter((el) => el !== rootRef.current && !el.hasAttribute('inert'));
    for (const el of inertRef.current) el.setAttribute('inert', '');
  }, [rootRef]);

  const unlockPage = useCallback((restoreScroll: boolean) => {
    const { body, documentElement: html } = document;
    if (body.style.position !== 'fixed') return;
    html.style.overflow = '';
    html.style.scrollbarGutter = '';
    for (const prop of ['position', 'top', 'left', 'right', 'width'] as const) body.style[prop] = '';
    if (restoreScroll) window.scrollTo({ top: scrollYRef.current, behavior: 'instant' });
    for (const el of inertRef.current) el.removeAttribute('inert');
    inertRef.current = [];
  }, []);

  return { lockPage, unlockPage };
}
