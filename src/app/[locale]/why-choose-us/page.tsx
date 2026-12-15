import { SectionPage, sectionPageMetadata } from '../_lib/section-page';

// Page key "about" in config/pages.ts and content/{locale}/index.ts; served as /why-choose-us (/about redirects here).

export async function generateMetadata({ params }: PageProps<'/[locale]/why-choose-us'>) {
  return sectionPageMetadata('about', (await params).locale);
}

export default async function WhyChooseUsPage({ params }: PageProps<'/[locale]/why-choose-us'>) {
  return <SectionPage page="about" locale={(await params).locale} />;
}
