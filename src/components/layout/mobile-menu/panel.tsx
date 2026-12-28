'use client';

import {
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useRouter } from '@/i18n/navigation';
import type { NavItem, SiteView } from '@/lib/content';
import { HeaderLogo } from '../header-logo';
import { useMenuGestures } from './gestures';
import { type Labels, MenuLinks } from './links';
import { usePageLock } from './page-lock';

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
 *
 * Split into: panel.tsx (this file: open/close, history, geometry, focus, dialog shell), gestures.ts
 * (swipe to close), links.tsx (nav items, accordion, footer buttons), page-lock.ts (scroll lock).
 */

const DESKTOP_QUERY = '(min-width: 64rem)';
/** Longest the disc moves (550ms open), plus margin: when will-change comes off again. */
const ANIMATING_MS = 700;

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
  const router = useRouter();
  const isClient = useIsClient();
  const menuId = useId();

  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  /** A history entry was pushed for the open menu (so Back closes it). */
  const pushedRef = useRef(false);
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
  const { lockPage, unlockPage } = usePageLock(rootRef);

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
  const gestures = useMenuGestures({ rootRef, open, flag, clearTransient, closeMenu });

  // ---------------------------------------------------------------- links
  const go = (href: string) => (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    closeMenu({ href });
  };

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
        {...gestures}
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

        <MenuLinks
          items={items}
          labels={labels}
          whatsappUrl={whatsappUrl}
          menuId={menuId}
          go={go}
          onClose={closeMenu}
        />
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
