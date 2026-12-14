'use client';

import { Children, type ReactNode, useEffect, useRef } from 'react';

/**
 * Wraps the product list and marks each row `data-inview` the first time it scrolls into view;
 * products.css plays the 3D entrance from that. Time-based rather than scroll-linked, so it also
 * runs in Safari versions without scroll timelines.
 *
 * The list only opts in (`data-animate`) once this has hydrated, so without JavaScript, or with
 * reduced motion, the rows are simply shown. Rows already on screen at that moment are marked
 * `data-shown` and left alone: they were painted by the server, and hiding them to replay an
 * entrance would read as a flash.
 */
export function ProductIndexReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  const count = Children.count(children);

  useEffect(() => {
    const list = ref.current;
    if (!list || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.inview = '';
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -12% 0px', threshold: 0.15 },
    );

    const viewportHeight = window.innerHeight;
    for (const row of Array.from(list.children) as HTMLElement[]) {
      if ('inview' in row.dataset || 'shown' in row.dataset) continue;
      const { top, bottom } = row.getBoundingClientRect();
      if (top < viewportHeight && bottom > 0) row.dataset.shown = '';
      else observer.observe(row);
    }
    list.dataset.animate = '';
    return () => observer.disconnect();
  }, [count]);

  return (
    <ol ref={ref} className="c-product-index">
      {children}
    </ol>
  );
}
