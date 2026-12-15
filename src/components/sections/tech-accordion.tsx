'use client';

import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Image from 'next/image';
import { useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/lib/icons';

type TechPoint = {
  icon: IconName;
  title: string;
  body: string;
  proof?: string | undefined;
  image?: { src: string; alt: string; width: number; height: number } | undefined;
};

/**
 * "Advanced technology": an accordion of numbered rows beside one photo frame. Opening a row
 * expands its two-line explanation and fact chips, and cross-fades the frame to that row's photo.
 * One row is always open. Accordion semantics: each title is a button (aria-expanded/controls)
 * inside the h3, each panel a region labelled by it. Below lg there is no side frame: each row
 * carries its own photo inside its panel, so the picture opens with the row it belongs to.
 */
/** A closed panel keeps its inner bottom padding (1.25rem, tech.css), so it never reaches 0. */
const CLOSED_PANEL = 20;

export function TechAccordion({ points }: { points: readonly TechPoint[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const current = points[active] ?? points[0]!;
  const panels = useRef<(HTMLDivElement | null)[]>([]);

  /* Stacked layout: opening a lower row collapses the open one above it, which would pull the new
     row up and out of view. Scroll so the new row lands just below the header once things settle. */
  function select(index: number) {
    if (index === active) return;
    const trigger = document.getElementById(`${id}-t${index}`);
    if (trigger && !window.matchMedia('(min-width: 64rem)').matches) {
      const above = index > active ? Math.max((panels.current[active]?.offsetHeight ?? 0) - CLOSED_PANEL, 0) : 0;
      const top = trigger.getBoundingClientRect().top + window.scrollY - above - 96;
      if (top < window.scrollY) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    setActive(index);
  }

  return (
    <div className="c-tech">
      <div className="c-tech-media">
        <div className="c-tech-frame">
          {points.map((point, index) =>
            point.image ? (
              <Image
                key={point.title}
                src={point.image.src}
                alt={index === active ? point.image.alt : ''}
                aria-hidden={index === active ? undefined : true}
                fill
                sizes="(min-width: 1280px) 560px, 44vw"
                className="c-tech-image"
                data-active={index === active || undefined}
              />
            ) : null,
          )}
          {/* Caption chip, re-keyed so it replays its entrance on each change. */}
          <p key={active} className="c-tech-caption" aria-hidden="true">
            <span className="c-tech-caption-dot" />
            <span className="min-w-0 truncate">
              {String(active + 1).padStart(2, '0')} · {current.title}
            </span>
          </p>
        </div>
      </div>

      <ol className="c-tech-list">
        {points.map((point, index) => {
          const open = index === active;
          const number = String(index + 1).padStart(2, '0');
          const chips = point.proof?.split(' · ').filter(Boolean) ?? [];
          return (
            <li key={point.title} className="c-tech-item" data-active={open || undefined}>
              <h3 className="c-tech-heading">
                <button
                  type="button"
                  id={`${id}-t${index}`}
                  className="c-tech-trigger"
                  aria-expanded={open}
                  // One row is always open: the open one can't be collapsed (APG accordion).
                  aria-disabled={open || undefined}
                  aria-controls={`${id}-p${index}`}
                  onClick={() => select(index)}
                >
                  <span className="c-tech-num" aria-hidden="true">
                    {number}
                  </span>
                  <span className="c-tech-title">{point.title}</span>
                  <span className="c-tech-arrow" aria-hidden="true">
                    {open ? (
                      <ArrowRight className="size-4 rtl:rotate-180" />
                    ) : (
                      <ArrowUpRight className="size-4 rtl:-scale-x-100" />
                    )}
                  </span>
                </button>
              </h3>
              <div
                id={`${id}-p${index}`}
                role="region"
                aria-labelledby={`${id}-t${index}`}
                className="c-tech-panel"
                data-open={open || undefined}
                inert={!open}
                ref={(el) => {
                  panels.current[index] = el;
                }}
              >
                <div className="c-tech-panel-inner">
                  {point.image && (
                    <div className="c-tech-inline">
                      <Image
                        src={point.image.src}
                        alt={point.image.alt}
                        fill
                        sizes="(min-width: 1024px) 1px, (min-width: 640px) calc(100vw - 14rem), calc(100vw - 4rem)"
                        className="object-cover"
                      />
                    </div>
                  )}
                  <p className="c-tech-body">{point.body}</p>
                  {chips.length > 0 && (
                    <ul className="c-tech-chips">
                      <li className="c-tech-chip" data-icon aria-hidden="true">
                        <Icon name={point.icon} className="size-3.5" />
                      </li>
                      {chips.map((chip) => (
                        <li key={chip} className="c-tech-chip">
                          {chip}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
