import { pagesConfig } from '@/lib/config';
import { ROUTES, type ResolvedContent, type SiteView } from '@/lib/content';

/**
 * /llms.txt: a plain-language summary for AI assistants. Every fact comes from the
 * same config and content as the pages, so answers stay consistent with the site.
 */
export function buildLlmsTxt({
  site,
  content,
  url,
  otherLocales,
}: {
  site: SiteView;
  content: ResolvedContent;
  url: (path: string) => string;
  otherLocales: Array<{ code: string; url: string }>;
}): string {
  const pages = (['services', 'prices', 'gallery', 'about', 'contact'] as const)
    .filter((key) => !pagesConfig[key].noindex)
    .map((key) => ({
      title: content.pages[key].title,
      path: ROUTES[key],
    }));
  const lines = [
    `# ${site.name}`,
    '',
    `> ${site.description}`,
    '',
    '## Key facts',
    // Location lines only when config/site.ts publishes a location. City and emirate are often the same: print it once.
    ...(site.address
      ? [
          `- Address: ${[...new Set([site.address.street, site.address.area, site.address.city, site.address.emirate].filter(Boolean))].join(', ')}`,
        ]
      : []),
    `- Phone: ${site.phone.display}`,
    `- WhatsApp: ${site.whatsapp.url}`,
    `- Email: ${site.email}`,
    `- Opening hours (${site.timezone}): ${site.hoursText}`,
    ...(site.areaServed ? [`- Areas served: ${site.areaServed}`] : []),
    ...(site.mapUrl ? [`- Map: ${site.mapUrl}`] : []),
    ...(site.founder ? [`- Founder: ${site.founder.name}`] : []),
    ...(site.facts.yearsOfExperience ? [`- Experience: ${site.facts.yearsOfExperience}+ years`] : []),
    ...(site.facts.jobsCompleted > 0 ? [`- Clients served: ${site.facts.jobsCompleted}+`] : []),
    `- Warranty: up to ${site.facts.warrantyYearsMax} years`,
    ...(site.facts.rating
      ? [
          `- Rating: ${site.facts.rating.value}/5 on ${site.facts.rating.source}${site.facts.rating.count ? ` (${site.facts.rating.count} reviews)` : ''}`,
        ]
      : []),
    ...(site.social.length > 0 ? [`- Social: ${site.social.map((s) => s.url).join(', ')}`] : []),
    '',
    '## Services',
    ...content.services.map((s) => {
      const facts = [
        s.priceFromLabel && `from ${s.priceFromLabel}`,
        s.warrantyLabel && `warranty up to ${s.warrantyLabel}`,
        s.turnaroundLabel && `about ${s.turnaroundLabel}`,
      ].filter(Boolean);
      return `- [${s.name}](${url(s.href)}): ${s.answer}${facts.length ? ` (${facts.join('; ')})` : ''}`;
    }),
    '',
    '## Packages',
    ...content.packages.map((p) => `- ${p.name}: from ${p.priceFromLabel}. ${p.description}`),
    '',
    '## Frequently asked questions',
    ...content.faqs.flatMap((f) => [`### ${f.question}`, f.answer, '']),
    '## Pages',
    ...pages.map((p) => `- [${p.title}](${url(p.path)})`),
    ...otherLocales.map((l) => `- [Site in ${l.code}](${l.url})`),
    '',
  ];
  return lines.join('\n');
}
