'use client';

import { ArrowRight, ChevronDown } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { WhatsAppIcon } from '@/components/icons/brand';
import { Link, usePathname } from '@/i18n/navigation';
import type { NavItem, SiteView } from '@/lib/content';
import { MobileMenu } from './mobile-menu/panel';

interface HeaderNavProps {
  items: NavItem[];
  labels: { nav: string; open: string; close: string; quote?: string; home?: string; notes?: Record<string, string> };
  site?: SiteView;
  whatsappUrl?: string;
}

export function HeaderNav({ items, labels, site, whatsappUrl }: HeaderNavProps) {
  const [productsOpen, setProductsOpen] = useState(false);
  const pathname = usePathname();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const desktopNavRef = useRef<HTMLElement>(null);

  // Close menus on route change.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setProductsOpen(false);
  }

  // Escape closes the products panel (the mobile menu handles its own).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProductsOpen(false);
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

  // Desktop hover delay so cursor travel doesn't flicker the panel.
  const handleMouseEnterProducts = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setProductsOpen(true);
  };
  const handleMouseLeaveProducts = () => {
    timeoutRef.current = setTimeout(() => setProductsOpen(false), 180);
  };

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

      {/* Mobile menu (below lg): hamburger here, full-screen circular-reveal menu portalled to <body>. */}
      <MobileMenu items={items} labels={labels} site={site} whatsappUrl={whatsappUrl} />
    </>
  );
}
