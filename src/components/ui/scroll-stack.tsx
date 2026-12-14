'use client';

import {
  Children,
  type ComponentProps,
  Fragment,
  isValidElement,
  type ReactNode,
  useLayoutEffect,
  useRef,
} from 'react';

/*
 * Scroll stack: cards pin one after another below the header and pile up, the ones underneath
 * shrinking and dimming as the next slides over them.
 *
 * Adapted from React Bits "ScrollStack" (reactbits.dev/components/scroll-stack, MIT + Commons
 * Clause). Changes for this site:
 * - window scroll only, and no wheel hijacking or snapping: native scrolling stays native on
 *   phones and trackpads;
 * - the pin position comes from CSS (--stack-top on .c-stack, per breakpoint, below the sticky
 *   header), read back from the computed `top`, so it is right at every width;
 * - reduced motion keeps the stacking (it is plain sticky positioning) but drops scale and dim;
 * - CSS only pins on viewports tall enough to show a whole card; unpinned, nothing is scaled;
 * - every card is given the tallest card's height (--stack-card-h), so the pile releases together;
 * - the scroll listener is attached only while the stack is near the viewport;
 * - styles live in src/app/styles/stack.css.
 */

type StackSettings = {
  /** Space between cards before they stack, px. */
  itemDistance: number;
  /** How much of each card underneath stays visible, px. */
  itemStackDistance: number;
  /** Scale lost per card stacked on top. */
  itemScale: number;
  /** Lowest scale a buried card reaches. */
  baseScale: number;
  /** Darkening per card stacked on top (0 to 1). */
  dimAmount: number;
  /** Scroll distance the finished stack holds before the section moves on, px. */
  holdDistance: number;
};

const DEFAULTS: StackSettings = {
  itemDistance: 48,
  itemStackDistance: 18,
  itemScale: 0.04,
  baseScale: 0.86,
  dimAmount: 0.14,
  holdDistance: 96,
};

export function ScrollStackItem({ children, className = '', ...rest }: ComponentProps<'div'>) {
  return (
    <div {...rest} className={`c-stack-card ${className}`.trim()}>
      {children}
      <span className="c-stack-card-shade" aria-hidden="true" />
    </div>
  );
}

export function ScrollStack({
  children,
  className = '',
  list = false,
  ...overrides
}: {
  children: ReactNode;
  className?: string;
  /** Expose the cards as a list (role=list / listitem; the spacers between them stay out of it). */
  list?: boolean;
} & Partial<StackSettings>) {
  const settings = { ...DEFAULTS, ...overrides };
  const innerRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef(settings);
  const scheduleRef = useRef<(() => void) | null>(null);
  const items = Children.toArray(children);

  useLayoutEffect(() => {
    settingsRef.current = settings;
    scheduleRef.current?.();
  });

  useLayoutEffect(() => {
    const inner = innerRef.current;
    const end = endRef.current;
    if (!inner || !end) return;

    const root = inner.parentElement!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cache = new Map<string, string>();
    let frame = 0;
    let measuredWidth = -1;

    const slotsOf = () => Array.from(inner.children).filter((c): c is HTMLElement => c.hasAttribute('data-stack-slot'));

    // Give every card the tallest card's natural height. Only when the width changes: that is
    // what reflows the text (and setting the height must not feed back into another measure).
    const equalize = () => {
      const width = inner.clientWidth;
      if (width === measuredWidth) return;
      measuredWidth = width;
      root.style.removeProperty('--stack-card-h');
      const tallest = Math.max(
        0,
        ...slotsOf().map((slot) => (slot.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0),
      );
      if (tallest) root.style.setProperty('--stack-card-h', `${tallest}px`);
    };

    const write = (key: string, value: string, apply: (v: string) => void) => {
      if (cache.get(key) === value) return;
      cache.set(key, value);
      apply(value);
    };

    const update = () => {
      frame = 0;
      const s = settingsRef.current;
      const slots = slotsOf();
      if (!slots.length) return;
      equalize();

      write('end', `${s.holdDistance}px`, (v) => (end.style.height = v));

      const stackTop = parseFloat(getComputedStyle(slots[0]!).top) || 0;
      const offset = s.itemStackDistance;
      const heights = slots.map((slot) => slot.offsetHeight);
      const tops = slots.map((slot) => slot.getBoundingClientRect().top);

      // How far each card is buried: +1 for every later card that has fully slid over it.
      const depths = slots.map(() => 0);
      for (let j = 1; j < slots.length; j++) {
        const pinBefore = stackTop + (j - 1) * offset;
        const start = pinBefore + heights[j - 1]!;
        const span = Math.max(1, start - pinBefore - offset);
        const cover = Math.min(1, Math.max(0, (start - tops[j]!) / span));
        for (let i = 0; i < j; i++) depths[i]! += cover;
      }

      // Unpinned (short viewport, see stack.css) or reduced motion: no scale, no dim.
      const still = motion.matches || getComputedStyle(slots[0]!).position !== 'sticky';
      const dimStep = Math.min(Math.max(s.dimAmount, 0), 1);
      slots.forEach((slot, i) => {
        const card = slot.firstElementChild as HTMLElement | null;
        if (!card) return;
        const depth = still ? 0 : depths[i]!;
        const scale = Math.max(Math.min(s.baseScale, 1), 1 - depth * s.itemScale);
        write(`t${i}`, depth < 0.0005 ? '' : `scale(${scale.toFixed(4)})`, (v) => (card.style.transform = v));
        write(`d${i}`, (1 - Math.pow(1 - dimStep, depth)).toFixed(3), (v) => card.style.setProperty('--stack-dim', v));
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // Follow scroll only while the stack is on (or near) screen.
    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) window.addEventListener('scroll', schedule, { passive: true });
      else window.removeEventListener('scroll', schedule);
      schedule();
    };
    const visibility = new IntersectionObserver(([entry]) => listen(Boolean(entry?.isIntersecting)), {
      rootMargin: '25% 0px',
    });
    visibility.observe(inner);

    const resize = new ResizeObserver(schedule);
    resize.observe(inner);
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    void document.fonts?.ready.then(() => {
      measuredWidth = -1;
      schedule();
    });
    scheduleRef.current = schedule;
    update();

    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      listen(false);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      scheduleRef.current = null;
    };
  }, []);

  return (
    <div className={`c-stack ${className}`.trim()}>
      <div ref={innerRef} className="c-stack-inner" role={list ? 'list' : undefined}>
        {items.map((child, index) => {
          const gap = settings.itemDistance - (items.length - index) * settings.itemStackDistance;
          return (
            <Fragment key={isValidElement(child) ? (child.key ?? index) : index}>
              {index > 0 && (
                <div aria-hidden="true" style={{ height: Math.max(0, gap), marginTop: Math.min(0, gap) }} />
              )}
              <div
                data-stack-slot=""
                role={list ? 'listitem' : undefined}
                className="c-stack-slot"
                style={{
                  top: `calc(var(--stack-top) + ${index * settings.itemStackDistance}px)`,
                  marginBottom: (items.length - 1 - index) * settings.itemStackDistance,
                  zIndex: index + 1,
                }}
              >
                {child}
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef} aria-hidden="true" />
      </div>
    </div>
  );
}
