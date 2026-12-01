# Plan: SEO for phantom-ppf.com, real business facts, approved copy

Branch: `feature/seo` (worktree `D:\ppf-seo`, from `feature/owner-sales` 7b379c3). Started 2026-12-01.
Data source: `D:\ppf-old-site\ppfphantom-old-site-data.md` (old site ppfphantom.com).

## Decisions

- **Approved for use:**
  - tagline, footer line, phone, WhatsApp, email, map pin, map link, opening hours, social media, founder, experience, clients, rating;
  - the About, Founder and Why-choose-us copy, word for word.
- **Domain:** `https://phantom-ppf.com`, set in `NEXT_PUBLIC_SITE_URL`. The old site stays separate: no redirects from ppfphantom.com.
- **Services:** decided later. The service pages and their wording stay as they are. Only section headings that say "Fossil" around them change.
- **Arabic:** everything new is written in English and Arabic. A native speaker should proofread the Arabic before launch.
- **Address:** the old site gives only a map pin. It lies on Al Kahrman 2 Street, Al Quoz Industrial Area 2, Dubai (OpenStreetMap), and the address uses that until the client confirms the building or unit.
- **Rating:** 4.9 on Google, shown as a fact. Google's review count is unknown, so there is no AggregateRating markup. Google ignores self-made review markup on a business's own site anyway.
- **Pages without real content:** gallery and prices have none yet. They are `noindex` and left out of the sitemap until they do.
- **Meta keywords:** added per page, as asked. Google ignores them and Bing barely uses them. The real keyword work is in titles, H1s, descriptions and copy.

## Tasks

### A. Business facts and config

- [x] 1. `config/site.ts`: - phone, email, address (area from the pin), geo, map link and embed, hours (every day 09:00–21:00), Instagram and Facebook; - facts: 1000+ clients, rating 4.9 Google, 10-year warranty; - make `street` and the rating `count` optional.
- [x] 2. `config/integrations.ts`: WhatsApp on, +971 52 365 6678.
- [x] 3. `config/seo.ts`: Search Console and Bing verification codes, rendered as meta tags once filled.
- [x] 4. `.env.example` and README: `NEXT_PUBLIC_SITE_URL=https://phantom-ppf.com`.

### B. Brand images (from `public/brand/logo-phantom.png`)

- [x] 5. Favicon set: `favicon.ico` (16/32/48), `icon.png`, `apple-icon.png` (180), manifest icons 192/512 and a maskable icon. A script makes them, so they can be regenerated.
- [x] 6. Share image 1200×630 for Open Graph, X/Twitter and WhatsApp previews: logo, tagline and domain.
- [x] 7. Manifest: description, hex colours (oklch isn't valid there), maskable icon. `theme-color` also becomes hex.

### C. Content (English and Arabic)

- [x] 8. Common copy: tagline (hero H1), footer line, business description (meta, JSON-LD, llms.txt), WhatsApp message.
- [x] 9. New `story` section (eyebrow, heading, paragraphs, image, caption, signature) for the About and Founder blocks. Founder and workshop photos from the old site get descriptive file names and alt text.
- [x] 10. Home: - hero with H1 = tagline, plus stats (7+ years, 1000+ clients, 4.9 Google rating, warranty up to 10 years); - trust strip, About, services grid, Why choose us, Founder, contact; - Fossil sections switched off.
- [x] 11. About page: About, Founder, Why choose us, contact. Fossil story switched off.
- [x] 12. Title, description and keywords for every page (home, services, about, contact, blog, privacy, terms, 404, warranty), in English and Arabic: - titles 60 characters or fewer including the brand; - descriptions 120–160 characters; - main keyword plus "Dubai" or "UAE".
- [x] 13. Privacy policy and terms rewritten for Phantom PPF (UAE, PDPL), replacing Fossil's.
- [x] 14. Remove the remaining "Fossil" wording outside the service pages: section headings, gallery and prices intros, the blog intro.

### D. Technical SEO

- [x] 15. Per-page keywords (optional) in `buildMetadata`. The home page title is written out in full, so the brand isn't printed twice.
- [x] 16. Warranty pages: - proper metadata (canonical, Open Graph); - the double brand in the title fixed; - `/ar/warranty` is the English page again, so it's `noindex`; - `/en/warranty` added to the sitemap.
- [x] 17. Gallery and prices: `noindex` and out of the sitemap while they have no real content.
- [x] 18. JSON-LD: - LocalBusiness and Organization get the real address, geo, hours, `sameAs`, email, slogan, founder (Person) and `areaServed` as text; - AggregateRating only when a review count exists.
- [x] 19. llms.txt: founder, years of experience, clients, rating.

### E. Checks

- [x] 20. Tests: - an SEO guard (title and description lengths in both languages, no "Fossil" in public copy); - config and JSON-LD tests updated.
- [x] 21. Lint, typecheck, unit tests, production build.
- [x] 22. Rendered-HTML check on the built site, every page in both languages: title, description, canonical, hreflang, Open Graph and Twitter tags, exactly one H1, valid JSON-LD, images with alt text.
- [x] 23. README: launch checklist (Vercel env, domain, Search Console, Bing, Google Business Profile, submit the sitemap).

## Still needed from the client (not blocking)

- Exact address: building or warehouse number and street. The pin suggests Al Kahrman 2 St, Al Quoz Industrial Area 2.
- Trade-licence (legal) name. Until then the legal name is "Phantom PPF".
- Google review count and a few real reviews, to switch on review markup.
- Google Search Console and Bing verification codes, after the domain is live.
- Google Business Profile link, if it differs from the map link.
- Services decision (see above).
- Payment methods, founding year (optional).
- Native Arabic proofread.

## Results (2026-12-01)

- **Tests and build:** typecheck, ESLint (changed files), Prettier, 197 unit tests (28 new in `tests/unit/seo.test.ts`) and a production build all pass.
  - Repo-wide `pnpm lint` still fails on `quotation_script.js`, which predates this branch.
- **Rendered-HTML audit** of the built site with `NEXT_PUBLIC_SITE_URL=https://phantom-ppf.com`: 20 pages (10 per language) and 8 files, 0 problems. Every page has:
  - one H1, alt text on every image, valid JSON-LD;
  - an `https://phantom-ppf.com` canonical, hreflang (en, ar, x-default), Open Graph and X tags with the share image;
  - a title of 60 characters or fewer.
  - Gallery, prices and `/ar/warranty` answer `noindex, follow`.
- **Fixed along the way:**
  - the home title had no brand, because the layout template does not reach a page in its own segment;
  - the warranty titles printed the brand twice;
  - `theme-color` and the manifest used `oklch()`, which manifests don't support;
  - the Arabic pages showed the address and area served in English;
  - `streetAddress` would have printed "undefined" without a street.
- **Removed:** Fossil sections (showcase, features, technology, "Our promise", story) and the Fossil share image. The section components are kept.
- **Still Fossil (by decision):** `content/{en,ar}/services.ts` and `config/catalog.ts`, so the services grid, service pages, the sitemap's service URLs and llms.txt's service list name Fossil products until the service line-up is decided.
