import { Icon } from '@/components/ui/icon';
import { ScrollStack, ScrollStackItem } from '@/components/ui/scroll-stack';
import { Section } from '@/components/ui/section';
import { TechAccordion } from './tech-accordion';
import type { SectionProps } from './types';

type Point = SectionProps<'climate'>['section']['points'][number];

/**
 * One flat structure for every points section: index, icon, title, body and proof are direct
 * children of the row, so story.css can lay the same markup out as an editorial list, open
 * columns, wide bands or long-form rows (chosen per section from its id / data-section).
 */
function PointList({ points }: { points: readonly Point[] }) {
  return (
    <ul className="c-points">
      {points.map((point, index) => (
        <li key={point.title} className="c-points-item" data-reveal>
          <span aria-hidden="true" className="c-point-index">
            {String(index + 1).padStart(2, '0')}
          </span>
          <Icon name={point.icon} className="c-point-icon" />
          <h3 className="c-point-title">{point.title}</h3>
          <p className="c-point-body">{point.body}</p>
          {point.proof && <p className="c-point-proof">{point.proof}</p>}
        </li>
      ))}
    </ul>
  );
}

/** Card themes, in turn, so every card reads apart from the one it lands on. */
const STACK_TONES = ['ink', 'primary', 'light', 'deep'] as const;

/**
 * The points as a scroll stack: each card pins below the header and the next slides over it.
 * Card: count ("01 / 04") and icon on top, a large outlined numeral behind, then title, body and
 * the proof line on a hairline at the bottom. Exposed as a list (roles) for assistive tech.
 */
function PointStack({ points }: { points: readonly Point[] }) {
  const total = String(points.length).padStart(2, '0');
  return (
    <ScrollStack list className="c-feature-stack">
      {points.map((point, index) => {
        const number = String(index + 1).padStart(2, '0');
        return (
          <ScrollStackItem
            key={point.title}
            className="c-feature-card"
            data-tone={STACK_TONES[index % STACK_TONES.length]}
          >
            <span aria-hidden="true" className="c-feature-card-ghost">
              {number}
            </span>
            <div className="c-feature-card-top">
              {/* Visual only: the list already announces "1 of 4". */}
              <span aria-hidden="true" className="c-feature-card-count">
                <span className="c-feature-card-number">{number}</span> / {total}
              </span>
              <span className="c-feature-card-icon">
                <Icon name={point.icon} className="size-6" />
              </span>
            </div>
            <div className="c-feature-card-main">
              <h3 className="c-feature-card-title">{point.title}</h3>
              <p className="c-feature-card-body">{point.body}</p>
            </div>
            {point.proof && <p className="c-feature-card-proof">{point.proof}</p>}
          </ScrollStackItem>
        );
      })}
    </ScrollStack>
  );
}

export function Climate({ section }: SectionProps<'climate'>) {
  const layout = section.layout ?? 'list';
  return (
    <Section
      id={section.id}
      name="climate"
      heading={section.heading}
      intro={section.intro}
      // The accordion is a dark band, like the reference: the inverse tone gives it the dark tokens.
      tone={layout === 'accordion' ? 'inverse' : undefined}
      className={`c-climate c-climate-${layout}`}
    >
      {layout === 'stack' && <PointStack points={section.points} />}
      {layout === 'accordion' && <TechAccordion points={section.points} />}
      {layout === 'list' && <PointList points={section.points} />}
    </Section>
  );
}

export function WhyChooseUs({ section }: SectionProps<'whyChooseUs'>) {
  return (
    <Section
      id={section.id}
      name="whyChooseUs"
      heading={section.heading}
      intro={section.intro}
      className="c-why-choose-us"
    >
      <PointList points={section.points} />
    </Section>
  );
}
