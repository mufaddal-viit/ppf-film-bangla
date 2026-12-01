import Image from 'next/image';
import type { SectionProps } from './types';

/** Text beside one photo (about blocks, the founder). The heading is the section's <h2>. */
export function Story({ section }: SectionProps<'story'>) {
  const headingId = `${section.id}-heading`;
  const { image } = section;

  return (
    <section id={section.id} aria-labelledby={headingId} data-section="story" className="c-section c-story">
      <div className="c-container c-story-grid" data-image-side={section.imageSide}>
        <figure className="c-story-media" data-reveal>
          <div className="c-story-frame">
            <Image
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="c-story-image"
            />
          </div>
          {section.caption && <figcaption className="c-story-caption">{section.caption}</figcaption>}
        </figure>

        <div className="c-story-text" data-reveal>
          {section.eyebrow && <p className="c-story-eyebrow">{section.eyebrow}</p>}
          <h2 id={headingId} className="c-section-heading">
            {section.heading}
          </h2>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="c-story-body">
              {paragraph}
            </p>
          ))}
          {section.signature && <p className="c-story-signature">{section.signature}</p>}
        </div>
      </div>
    </section>
  );
}
