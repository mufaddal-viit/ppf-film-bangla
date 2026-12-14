'use client';

import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import {
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { WhatsAppIcon } from '@/components/icons/brand';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { NavItem, SiteView } from '@/lib/content';
import { HeaderLogo } from './header-logo';

/*
 * Full-screen mobile menu (below lg) that grows as a circle out of the hamburger.
 *
 * - Open: a disc centred on the hamburger scales from the button's size to the farthest viewport
 *   corner (transform only, so it stays on the compositor); content follows in a stagger.
 * - Close (X, Escape, link, back button, swipe): content fades out, the disc collapses into the X.
 *   Every motion is a CSS transition, so a tap mid-animation reverses it from where it is.
 * - Swipe toward the hamburger side rewinds the opening; release closes or springs back.
 * - Geometry and drag state are written as custom properties on the root (.c-menu); the look and
 *   timing live in chrome.css (--menu-* tokens).
 */

const DESKTOP_QUERY = '(min-width: 64rem)';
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
/** Longest the disc moves (550ms open), plus margin: when will-change comes off again. */
const ANIMATING_MS = 700;
/** A release this long after the last move carries no flick. */
const FLICK_WINDOW_MS = 80;
const MAX_SHIFT = 24;

const noopSubscribe = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

function BurgerIcon({ open }: { open: boolean }) {
  return (
    <span className="c-burger" data-open={open || undefined} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

type Labels = { nav: string; open: string; close: string; quote?: string; home?: string };

export function MobileMenu({
  items,
  labels,
  site,
  whatsappUrl,
}: {
  items: NavItem[];
  labels: Labels;
  site?: SiteView;
  whatsappUrl?: string;
}) {
  const [open, setOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(true);
  const pathname = usePathname();
  const router = useRouter();
  const isClient = useIsClient();
  const menuId = useId();

  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  /** A history entry was pushed for the open menu (so Back closes it). */
  const pushedRef = useRef(false);
  /** Saved scroll position while the page is pinned. */
  const scrollYRef = useRef(0);
  const inertRef = useRef<Element[]>([]);
  /** history.back() was called and its popstate hasn't arrived yet. */
  const backPendingRef = useRef(false);
  /** Re-opened while that back was pending: push the menu entry once it lands. */
  const pushAfterBackRef = useRef(false);
  /** Timers for the short-lived states (data-animating / data-spring / data-swiped). */
  const timersRef = useRef<Record<string, number>>({});

  /** Sets a state attribute on the root for `ms`, replacing any earlier timer for it. */
  const flag = useCallback((name: string, ms: number, onEnd?: () => void) => {
    const root = rootRef.current;
    if (!root) return;
    window.clearTimeout(timersRef.current[name]);
    root.setAttribute(name, '');
    timersRef.current[name] = window.setTimeout(() => {
      root.removeAttribute(name);
      onEnd?.();
    }, ms);
  }, []);

  /** Ends spring / swipe states early (a new drag, open or close starts from a clean slate). */
  const clearTransient = useCallback(() => {
    const root = rootRef.current;
    for (const name of ['data-spring', 'data-swiped'] as const) {
      window.clearTimeout(timersRef.current[name]);
      root?.removeAttribute(name);
    }
    for (const prop of ['--menu-close-ms', '--menu-scale', '--menu-shift', '--menu-fade']) {
      root?.style.removeProperty(prop);
    }
  }, []);

  // ---------------------------------------------------------------- geometry
  /** Centre of the hamburger and the radius that reaches the farthest viewport corner. */
  const measure = useCallback(() => {
    const root = rootRef.current;
    const trigger = triggerRef.current;
    if (!root || !trigger) return;
    const r = trigger.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const radius = Math.ceil(
      Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)),
    );
    root.style.setProperty('--menu-x', `${x}px`);
    root.style.setProperty('--menu-y', `${y}px`);
    root.style.setProperty('--menu-r', `${radius}px`);
    root.style.setProperty('--menu-min', String(r.width / 2 / radius));
    root.style.setProperty('--menu-row-top', `${r.top}px`);
  }, []);

  // ---------------------------------------------------------------- page lock (iOS-safe)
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
  }, []);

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

  // ---------------------------------------------------------------- open / close
  /** Adds the history entry that Back pops to close the menu. */
  const pushMenuEntry = useCallback(() => {
    history.pushState({ ...history.state, phantomMenu: true }, '');
    pushedRef.current = true;
  }, []);

  const openMenu = useCallback(() => {
    clearTransient();
    measure();
    // Push before pinning the page, so the entry we return to keeps the real scroll position.
    if (backPendingRef.current) pushAfterBackRef.current = true;
    else pushMenuEntry();
    lockPage();
    flag('data-animating', ANIMATING_MS);
    setOpen(true);
  }, [clearTransient, flag, lockPage, measure, pushMenuEntry]);

  /**
   * Starts the close. The page is unpinned (scroll restored) straight away, so the real page, sticky
   * header in place, is what the disc collapses onto.
   * - plain close: pops the menu's history entry (so Back history stays as it was);
   * - with `href`: replaces that entry with the new route (history ends old page -> new page,
   *   exactly like a normal link) and navigates at once;
   * - `fromPop`: the entry is already gone (Back was pressed).
   */
  const closeMenu = useCallback(
    (options: { href?: string; instant?: boolean; fromPop?: boolean; keepTransient?: boolean } = {}) => {
      const root = rootRef.current;
      if (!root) return;
      if (!options.keepTransient) clearTransient();
      if (options.instant) {
        root.setAttribute('data-instant', '');
        requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-instant')));
      }
      flag('data-animating', ANIMATING_MS);
      unlockPage(true);
      setOpen(false);
      pushAfterBackRef.current = false;
      const hadEntry = pushedRef.current;
      pushedRef.current = false;
      if (options.href) {
        if (hadEntry) router.replace(options.href);
        else router.push(options.href);
        return;
      }
      if (hadEntry && !options.fromPop) {
        backPendingRef.current = true;
        history.back();
      }
      triggerRef.current?.focus({ preventScroll: true });
    },
    [clearTransient, flag, router, unlockPage],
  );

  // Back button pops our entry -> close. Also tidies entries left behind by a reload or Forward.
  useEffect(() => {
    // A menu entry restored by a reload: drop the flag (the menu isn't open).
    if ((history.state as { phantomMenu?: boolean } | null)?.phantomMenu) {
      const state = { ...(history.state as Record<string, unknown>) };
      delete state.phantomMenu;
      history.replaceState(state, '');
    }
    const onPopState = (e: PopStateEvent) => {
      if (backPendingRef.current) {
        // The pop we asked for (after closing). Re-opened in between? Push its entry now.
        backPendingRef.current = false;
        if (pushAfterBackRef.current) {
          pushAfterBackRef.current = false;
          pushMenuEntry();
        }
        return;
      }
      if (pushedRef.current) {
        pushedRef.current = false;
        closeMenu({ fromPop: true });
        return;
      }
      // Forward onto a stale menu entry while closed: step back off it so Back never looks dead.
      if ((e.state as { phantomMenu?: boolean } | null)?.phantomMenu) history.back();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [closeMenu, pushMenuEntry]);

  // While open: focus the first link, trap Tab, Escape closes, follow resizes.
  useEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    const panel = panelRef.current;
    if (!root || !panel) return;

    const focusFirst = requestAnimationFrame(() =>
      panel.querySelector<HTMLElement>('.c-menu-nav a[href]')?.focus({ preventScroll: true }),
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(
        (el) => el.tabIndex >= 0,
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    const desktop = window.matchMedia(DESKTOP_QUERY);
    const onResize = () => {
      if (desktop.matches) closeMenu({ instant: true });
      else measure();
    };

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      cancelAnimationFrame(focusFirst);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [open, closeMenu, measure]);

  // Unmount with the menu open: never leave the page pinned, or timers running.
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      unlockPage(false);
      for (const id of Object.values(timers)) window.clearTimeout(id);
    };
  }, [unlockPage]);

  // ---------------------------------------------------------------- swipe to close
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

  // ---------------------------------------------------------------- links
  const go = (href: string) => (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    closeMenu({ href });
  };

  let stagger = 0;
  const nextIndex = () => stagger++;

  const menu = (
    <div ref={rootRef} className="c-menu lg:hidden" data-open={open || undefined}>
      <div className="c-menu-disc" aria-hidden="true" />

      <div
        ref={panelRef}
        id={menuId}
        className="c-menu-panel"
        role="dialog"
        aria-modal="true"
        aria-label={labels.nav}
        inert={!open}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
      >
        {/* Lined up with the header: same container, and its top at the hamburger's top. */}
        <div className="c-menu-top c-container">
          <Link
            href="/"
            className="c-menu-logo flex min-h-11 min-w-0 items-center"
            onClick={go('/')}
            aria-label={site ? `${site.name}, ${labels.home ?? ''}` : labels.home}
          >
            <HeaderLogo alt={site?.name ?? ''} />
          </Link>
          <button
            type="button"
            className="c-burger-btn c-menu-close -me-2.5"
            aria-label={labels.close}
            onClick={() => closeMenu()}
          >
            <BurgerIcon open={open} />
          </button>
        </div>

        <nav aria-label={labels.nav} className="c-menu-nav c-container">
          <ul className="c-menu-list">
            {items.map((item) => {
              const current = pathname === item.href;
              const children = item.children ?? [];

              if (children.length === 0) {
                return (
                  <li key={item.href} className="c-menu-item" style={{ '--i': nextIndex() } as CSSProperties}>
                    <Link
                      href={item.href}
                      className="c-menu-link"
                      aria-current={current ? 'page' : undefined}
                      onClick={go(item.href)}
                    >
                      <span className="min-w-0">
                        <span className="block">{item.label}</span>
                        {item.href === '/about' && (
                          <span className="c-menu-link-note">Studio Story & Cleanroom Standards</span>
                        )}
                        {item.href === '/contact' && (
                          <span className="c-menu-link-note">Concierge, Hours & Directions</span>
                        )}
                      </span>
                      <ArrowUpRight className="c-menu-link-icon rtl:-scale-x-100" aria-hidden="true" />
                    </Link>
                  </li>
                );
              }

              const sectionActive = current || children.some((child) => pathname === child.href);
              return (
                <li key={item.href} className="c-menu-item" style={{ '--i': nextIndex() } as CSSProperties}>
                  <div className="flex items-center gap-2">
                    <Link
                      href={item.href}
                      className="c-menu-link flex-1"
                      aria-current={current ? 'page' : undefined}
                      data-section={sectionActive || undefined}
                      onClick={go(item.href)}
                    >
                      {item.label}
                    </Link>
                    <button
                      type="button"
                      className="c-menu-toggle"
                      aria-expanded={subOpen}
                      aria-controls={`${menuId}-sub`}
                      aria-label={item.label}
                      onClick={() => setSubOpen((v) => !v)}
                    >
                      <ChevronDown className="size-6" aria-hidden="true" />
                    </button>
                  </div>
                  <div id={`${menuId}-sub`} className="c-menu-sub" data-open={subOpen || undefined} inert={!subOpen}>
                    <ul className="min-h-0 overflow-hidden">
                      {children.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className="c-menu-sublink"
                            aria-current={pathname === child.href ? 'page' : undefined}
                            onClick={go(child.href)}
                          >
                            <span className="truncate">{child.label}</span>
                            {child.badge && <span className="c-menu-badge">{child.badge}</span>}
                            <ArrowRight className="ms-auto size-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="c-menu-footer c-container">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="c-menu-btn"
              data-variant="whatsapp"
              onClick={() => closeMenu()}
            >
              <WhatsAppIcon className="size-5" />
              <span>WhatsApp</span>
            </a>
          )}
          <Link href="/contact" className="c-menu-btn" data-variant="primary" onClick={go('/contact')}>
            <span>{labels.quote ?? 'Contact us'}</span>
            <ArrowUpRight className="size-5 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="c-burger-btn -me-2.5 lg:hidden"
        aria-label={open ? labels.close : labels.open}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? closeMenu() : openMenu())}
      >
        <BurgerIcon open={false} />
      </button>
      {isClient && createPortal(menu, document.body)}
    </>
  );
}
