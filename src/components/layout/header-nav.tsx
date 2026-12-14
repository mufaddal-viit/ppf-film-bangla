'use client';

import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import Image from 'next/image';
import { type CSSProperties, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { WhatsAppIcon } from '@/components/icons/brand';
import { Link, usePathname } from '@/i18n/navigation';
import type { NavItem, SiteView } from '@/lib/content';
import { HeaderLogo } from './header-logo';

interface HeaderNavProps {
  items: NavItem[];
  labels: { nav: string; open: string; close: string; quote?: string; home?: string };
  site?: SiteView;
  whatsappUrl?: string;
}

/** The menu sheet is for screens below lg (1024px). */
const DESKTOP_QUERY = '(min-width: 64rem)';

const noopSubscribe = () => () => {};
/** True once hydrated on the client, so the sheet can be portalled to <body>. */
const useIsClient = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

/** Three bars that fold into an X. Square, no frame: it reads as part of the header. */
function BurgerIcon({ open }: { open: boolean }) {
  return (
    <span className="c-burger" data-open={open || undefined} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export function HeaderNav({ items, labels, site, whatsappUrl }: HeaderNavProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileAccordionOpen, setMobileAccordionOpen] = useState(true);
  const pathname = usePathname();
  const isClient = useIsClient();
  const menuId = useId();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desktopNavRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close menus on route change.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setDrawerOpen(false);
    setProductsOpen(false);
  }

  // Escape closes everything.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setProductsOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Desktop products panel opened by click (or touch on a tablet in landscape): a tap outside closes it.
  useEffect(() => {
    if (!productsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!desktopNavRef.current?.contains(e.target as Node)) setProductsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [productsOpen]);

  useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    [],
  );

  // While the sheet is open: lock page scroll, move focus into it, keep Tab inside it, and close it
  // if the window grows to desktop width (the sheet is hidden there but the scroll lock would stay).
  useEffect(() => {
    if (!drawerOpen) return;
    const sheet = sheetRef.current;
    const trigger = triggerRef.current;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    const trapTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !sheet) return;
      const focusable = sheet.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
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
    const onBreakpoint = () => desktop.matches && setDrawerOpen(false);

    document.addEventListener('keydown', trapTab);
    desktop.addEventListener('change', onBreakpoint);
    return () => {
      document.removeEventListener('keydown', trapTab);
      desktop.removeEventListener('change', onBreakpoint);
      root.style.overflow = '';
      document.body.style.overflow = '';
      const active = document.activeElement;
      if (!active || active === document.body || sheet?.contains(active)) trigger?.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  // Desktop hover delay so cursor travel doesn't flicker the panel.
  const handleMouseEnterProducts = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setProductsOpen(true);
  };
  const handleMouseLeaveProducts = () => {
    timeoutRef.current = setTimeout(() => setProductsOpen(false), 180);
  };

  const closeDrawer = () => setDrawerOpen(false);

  // Stagger index for the sheet's entrance animation.
  let stagger = 0;
  const nextIndex = () => stagger++;

  const sheet = (
    <>
      <div
        className="c-sheet-backdrop lg:hidden"
        data-open={drawerOpen || undefined}
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <div
        ref={sheetRef}
        id={menuId}
        // Closed, the sheet only slides off-screen: inert keeps it out of the tab order and the accessibility tree.
        inert={!drawerOpen}
        className="c-sheet lg:hidden"
        data-open={drawerOpen || undefined}
        role="dialog"
        aria-modal="true"
        aria-label={labels.nav}
      >
        {/* Same height and layout as the site header, so the brand stays put when the sheet opens. */}
        <div className="c-sheet-top">
          <Link
            href="/"
            className="flex min-h-11 min-w-0 items-center"
            onClick={closeDrawer}
            aria-label={site ? `${site.name}, ${labels.home ?? ''}` : labels.home}
          >
            <HeaderLogo alt={site?.name ?? ''} />
          </Link>
          <button ref={closeRef} type="button" className="c-burger-btn" aria-label={labels.close} onClick={closeDrawer}>
            <BurgerIcon open={drawerOpen} />
          </button>
        </div>

        <nav aria-label={labels.nav} className="c-sheet-body">
          <ul className="c-sheet-list">
            {items.map((item) => {
              const current = pathname === item.href;
              const hasChildren = Boolean(item.children && item.children.length > 0);

              if (!hasChildren) {
                return (
                  <li key={item.href} className="c-sheet-item" style={{ '--i': nextIndex() } as CSSProperties}>
                    <Link
                      href={item.href}
                      className="c-sheet-link"
                      aria-current={current ? 'page' : undefined}
                      onClick={closeDrawer}
                    >
                      <span className="min-w-0">
                        <span className="block">{item.label}</span>
                        {item.href === '/about' && (
                          <span className="c-sheet-link-note">Studio Story & Cleanroom Standards</span>
                        )}
                        {item.href === '/contact' && (
                          <span className="c-sheet-link-note">Concierge, Hours & Directions</span>
                        )}
                      </span>
                      <ArrowUpRight
                        className="size-5 shrink-0 text-muted-foreground rtl:-scale-x-100"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              }

              const sectionActive = current || item.children!.some((child) => pathname === child.href);
              return (
                <li key={item.href} className="c-sheet-item" style={{ '--i': nextIndex() } as CSSProperties}>
                  <div className="flex items-center gap-2">
                    <Link
                      href={item.href}
                      className="c-sheet-link flex-1"
                      aria-current={current ? 'page' : undefined}
                      data-section={sectionActive || undefined}
                      onClick={closeDrawer}
                    >
                      {item.label}
                    </Link>
                    <button
                      type="button"
                      className="c-sheet-toggle"
                      aria-expanded={mobileAccordionOpen}
                      aria-controls={`${menuId}-sub`}
                      aria-label={item.label}
                      onClick={() => setMobileAccordionOpen((v) => !v)}
                    >
                      <ChevronDown
                        className="size-5 transition-transform duration-300"
                        style={{ transform: mobileAccordionOpen ? 'rotate(180deg)' : undefined }}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div id={`${menuId}-sub`} className="c-sheet-sub" data-open={mobileAccordionOpen || undefined}>
                    <ul className="min-h-0 overflow-hidden">
                      {item.children!.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className="c-sheet-sublink"
                            aria-current={pathname === child.href ? 'page' : undefined}
                            onClick={closeDrawer}
                            tabIndex={mobileAccordionOpen ? undefined : -1}
                          >
                            <span className="truncate">{child.label}</span>
                            {child.badge && <span className="c-badge-pill shrink-0">{child.badge}</span>}
                            <ArrowRight
                              className="ms-auto size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                              aria-hidden="true"
                            />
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

        {/* Always visible: pinned under the scrolling links, above the home indicator. */}
        <div className="c-sheet-footer">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="c-sheet-btn"
              data-variant="whatsapp"
            >
              <WhatsAppIcon className="size-5" />
              <span>WhatsApp</span>
            </a>
          )}
          <Link href="/contact" className="c-sheet-btn" data-variant="primary" onClick={closeDrawer}>
            <span>{labels.quote ?? 'Contact us'}</span>
            <ArrowUpRight className="size-5 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* ========================================================
          DESKTOP NAVIGATION (Screen >= lg)
      ======================================================== */}
      <nav ref={desktopNavRef} aria-label={labels.nav} className="c-desktop-nav relative hidden items-center lg:flex">
        <ul className="c-desktop-nav-list">
          {items.map((item) => {
            const current = pathname === item.href;
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const inSection = current || (hasChildren && item.children!.some((child) => pathname === child.href));

            if (hasChildren) {
              // Every child is a product except the trailing "All products" link.
              const productItems = item.children!.filter((c) => c.slug);
              const allServicesItem = item.children!.find((c) => !c.slug);

              return (
                <li
                  key={item.href}
                  className="static"
                  onMouseEnter={handleMouseEnterProducts}
                  onMouseLeave={handleMouseLeaveProducts}
                >
                  <button
                    type="button"
                    className={`c-nav-pill ${inSection || productsOpen ? 'is-active' : ''}`}
                    aria-expanded={productsOpen}
                    aria-haspopup="true"
                    onClick={() => setProductsOpen((v) => !v)}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`size-3.5 transition-transform duration-200 ${
                        productsOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Products panel: one card per product, then a link to all products. */}
                  <div
                    className={`c-desktop-dropdown ${productsOpen ? 'is-visible' : ''}`}
                    role="region"
                    aria-label={item.label}
                  >
                    <ul className="c-product-menu" data-count={productItems.length}>
                      {productItems.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className="c-product-card group"
                            aria-current={pathname === child.href ? 'page' : undefined}
                            onClick={() => setProductsOpen(false)}
                          >
                            <span className="c-product-card-media">
                              {child.image && (
                                <Image
                                  src={child.image.src}
                                  alt=""
                                  width={child.image.width}
                                  height={child.image.height}
                                  sizes="200px"
                                  className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                              )}
                              {child.badge && <span className="c-product-card-badge">{child.badge}</span>}
                            </span>
                            <span className="c-product-card-name">{child.label}</span>
                            {child.description && <span className="c-product-card-text">{child.description}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>

                    <div className="c-product-menu-footer">
                      {allServicesItem && (
                        <Link
                          href={allServicesItem.href}
                          className="group inline-flex items-center gap-1.5 font-semibold text-foreground transition-colors hover:text-primary"
                          onClick={() => setProductsOpen(false)}
                        >
                          {allServicesItem.label}
                          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
                        </Link>
                      )}
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground transition-colors hover:text-success"
                        >
                          <WhatsAppIcon className="size-4" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              );
            }

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`c-nav-pill ${current ? 'is-active' : ''}`}
                  aria-current={current ? 'page' : undefined}
                >
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ========================================================
          MOBILE MENU (Screen < lg)
      ======================================================== */}
      <button
        ref={triggerRef}
        type="button"
        className="c-burger-btn -me-2.5 lg:hidden"
        aria-label={labels.open}
        aria-expanded={drawerOpen}
        aria-controls={menuId}
        onClick={() => setDrawerOpen(true)}
      >
        <BurgerIcon open={false} />
      </button>

      {/* Portalled to <body>: the header's backdrop-filter would otherwise become the containing
          block for these fixed layers and clip them to the header's 68px. */}
      {isClient && createPortal(sheet, document.body)}
    </>
  );
}
