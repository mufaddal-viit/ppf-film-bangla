'use client';

import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import { type CSSProperties, type MouseEvent as ReactMouseEvent, useState } from 'react';
import { WhatsAppIcon } from '@/components/icons/brand';
import { Link, usePathname } from '@/i18n/navigation';
import type { NavItem } from '@/lib/content';

/** `notes`: a short line under a menu link, keyed by its href (translated in messages.json, navNotes). */
export type Labels = {
  nav: string;
  open: string;
  close: string;
  quote?: string;
  home?: string;
  notes?: Record<string, string>;
};

/** Everything below the panel's top row: the nav list (with its products accordion) and the footer buttons. */
export function MenuLinks({
  items,
  labels,
  whatsappUrl,
  menuId,
  go,
  onClose,
}: {
  items: NavItem[];
  labels: Labels;
  whatsappUrl?: string;
  menuId: string;
  /** Click handler for an internal link: closes the menu and navigates. */
  go: (href: string) => (e: ReactMouseEvent<HTMLAnchorElement>) => void;
  onClose: () => void;
}) {
  const [subOpen, setSubOpen] = useState(true);
  const pathname = usePathname();

  let stagger = 0;
  const nextIndex = () => stagger++;

  return (
    <>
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
                      {labels.notes?.[item.href] && <span className="c-menu-link-note">{labels.notes[item.href]}</span>}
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
            onClick={() => onClose()}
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
    </>
  );
}
