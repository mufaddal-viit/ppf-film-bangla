# PPF Phantom website.

Marketing site for a UAE car care studio (paint protection film, ceramic coating, window tint, wraps, detailing). Built to generate leads through WhatsApp, calls and quote forms.

This is the **architecture phase**: every section is semantic, accessible and minimally styled, and reads all content from config. Visual design comes next and only needs tokens (`config/theme.ts`) and component classes (`c-*`).

**Stack:** Next.js 16 (App Router, React Server Components), TypeScript strict, Tailwind CSS 4, next-intl (English + Arabic, RTL), MongoDB (official driver), Zod, React Hook Form, TanStack Query, Resend, Upstash rate limiting, Vitest, Playwright.

## Quick start

Requirements: Node.js 22.18+ (24 recommended) and pnpm. No Docker needed.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

`pnpm dev` starts a local MongoDB on `mongodb://127.0.0.1:27018/` (data kept in `.data/mongo`), creates collections and indexes, then runs Next.js at http://localhost:3000. Lead notification emails are logged to the terminal instead of sent.

| Command                     | What it does                                                 |
| --------------------------- | ------------------------------------------------------------ |
| `pnpm dev`                  | Local MongoDB + Next.js dev server                           |
| `pnpm preview`              | Quick build without the type check, then serve it            |
| `pnpm build` / `pnpm start` | Production build / serve it                                  |
| `pnpm typecheck`            | Route type generation + `tsc`                                |
| `pnpm lint` / `pnpm format` | ESLint / Prettier                                            |
| `pnpm knip`                 | Fails on unused files, exports and dependencies              |
| `pnpm test`                 | Unit tests (schemas, action pipeline, JSON-LD)               |
| `pnpm test:e2e`             | Playwright smoke tests (starts `pnpm dev` itself)            |
| `pnpm db:setup`             | Create or update collections, validators and indexes         |
| `pnpm db:seed`              | Insert sample leads (run while `pnpm dev` is running)        |
| `pnpm db:check-tenants`     | Read-only: find installations on another shop's customer     |
| `pnpm db:normalize-phones`  | Rewrite stored customer phones to E.164 (dry run; `--apply`) |
| `pnpm admin:create`         | Create the first admin user, or reset a password             |
| `pnpm blog:seed`            | Add three starter blog posts (English and Arabic)            |
| `pnpm assets:placeholders`  | Regenerate placeholder images                                |

## How the project is organised

```
config/            Site config (TypeScript, Zod-validated): business, catalog, navigation, pages, theme, fonts, SEO, integrations, forms, security, features
content/{locale}/  Copy per language: index.ts, services.ts, faqs.ts, sections.ts, messages.json (UI strings), legal/*.mdx, blog/*.mdx
src/app/           Routes. [locale]/ holds every public page; admin/ is the staff panel; actions/ holds server actions; api/health is the health check
src/components/    sections/ (homepage section system), layout/ (top bar, header, footer, floating actions), forms/, ui/, seo/
src/lib/           config/ (schemas + loader), content/ (loader, view models), db/ (MongoDB client + repositories),
                   actions/ (mutation pipeline), security/, email/, seo/, tracking/, validation/
scripts/           dev runner, db setup, seed, placeholder images
tests/             unit/ (Vitest) and e2e/ (Playwright)
```

### The rules this codebase follows

1. **Nothing is hardcoded in components.** Business facts, URLs, prices, colours and labels come from `config/`, `content/` or env variables.
2. **Components never import config.** `src/lib/content` reads and validates config and content, then returns typed view models; pages pass them down as props. ESLint enforces this boundary.
3. **Invalid config or content fails the build** with a readable message, for example `Invalid config/site.ts: contact.phone: Must be an E.164 phone number`.
4. **Facts live in one place.** Prices, warranty years and turnaround times are numbers in `config/catalog.ts`. Content refers to them with tokens like `{priceFrom}`, so pages, JSON-LD and `/llms.txt` always agree.
5. **All database access goes through repositories** in `src/lib/db/repositories`.

## Change the theme

Edit `config/theme.ts`. Each theme has colour tokens for dark and (optionally) light modes, plus radius, spacing unit, container width, shadows and font keys. `active` picks the theme and `mode` picks light or dark.

Tokens become CSS variables on `<html data-theme data-mode>`, and Tailwind utilities map to them: `bg-background`, `bg-surface`, `text-foreground`, `text-muted-foreground`, `bg-primary`, `text-primary-foreground`, `border-border`, `ring-ring`, `text-success`, `text-warning`, `text-danger`, `rounded-md`, `shadow-md`, `max-w-site`. Tailwind's default palette is removed, so classes like `bg-red-500` do not exist.

To add a font: add a `next/font` loader in `config/fonts.ts`, add its key to `FONT_KEYS` in `src/lib/config/schema.ts`, then reference the key from the theme. Arabic pages automatically use the theme's `arabic` font.

Every component renders stable class hooks (`c-hero`, `c-card`, `c-button`, `c-lead-form`, `data-section="..."`). Restyle them in `src/app/globals.css` without touching component logic.

## Edit content

- **Business details** (name, phone, WhatsApp, address, hours, social links, payment methods, rating): `config/site.ts`. Current values are **dummy placeholders**.
- **Prices, warranties, turnaround**: `config/catalog.ts`.
- **Service text, FAQs, packages, testimonials, portfolio, page titles and SEO**: `content/{en,ar}/`. Each service starts with an `answer`: a self-contained sentence that answers the question directly (for search and AI answers).
- **Section copy**: `content/{locale}/sections.ts`, keyed by the `contentRef` used in `config/pages.ts`.
- **UI strings** (buttons, labels, form errors): `content/{locale}/messages.json`.
- **Blog posts**: add `content/{locale}/blog/<slug>.mdx` that starts with `export const frontmatter = { title, description, publishedAt, author }`.
- **Legal pages**: `content/{locale}/legal/privacy-policy.mdx` and `terms.mdx`. These are templates and need professional review before launch.
- **Images**: files in `public/` are generated placeholders. Replace them, keeping the paths or updating content.

Before launch: replace the sample testimonials, then set `facts.rating` in `config/site.ts` and `reviewStructuredData: true` in `config/features.ts` so Review and AggregateRating JSON-LD are emitted. Only do this with real data.

## Add, remove or reorder sections

Page sections are an ordered list in `config/pages.ts`. Reorder entries, set `enabled: false`, or point `contentRef` at different copy. No code change is needed.

To create a new section type:

1. Add its key to `SECTION_KEYS` in `src/lib/config/schema.ts`.
2. Add its copy schema to `sectionContentSchemas` (and the `sectionCopySchema` union) in `src/lib/content/schema.ts`.
3. Create the component in `src/components/sections/` (props: `SectionProps<'yourKey'>`) and register it in `registry.tsx`.
4. Add copy for every locale in `content/{locale}/sections.ts` and reference it from `config/pages.ts`.

The top bar, header, footer and floating mobile actions are site-wide and controlled by `config/layout.ts`.

## Add a language

1. Add the code to `locale.locales` (and to `rtlLocales` if right-to-left) in `config/site.ts`.
2. Copy `content/en/` to `content/<code>/` and translate it.
3. Register the files in `src/lib/content/source.ts` (one entry per locale).
4. Add a `locale.<code>` label to every `messages.json`.

Routing, hreflang tags, the sitemap and the language switcher pick the new locale up automatically.

## Lead pipeline

Both forms, `callback` (contact section) and `quote` (product pages), are the same step form (`step-lead-form.tsx`: name, phone, thank you); `quote` also sends the product. The server validates with a Zod schema built from `config/forms.ts`; the browser uses the small checks in `src/lib/validation/lead-fields.ts`, so Zod is never sent to visitors. Every submission runs through `src/lib/actions/pipeline.ts`:

origin check → rate limit (per IP, per form, limits in `config/security.ts`) → honeypot → Zod validation (phones normalised to E.164) → duplicate check (an identical enquiry within two minutes is ignored) → MongoDB write → email to staff (sent after the response) → typed result `{ ok: true, data }` or `{ ok: false, code, fieldErrors }`.

The visitor's first landing page, referrer and UTM parameters are stored in the browser and attached to the lead. The forms have no consent checkbox: leads are stored as a contact request (`consent.basis: 'request'`) with the policy version. Logs never contain personal data.

## Analytics

Google Tag Manager is off until you set `gtm.enabled` and `containerId` in `config/integrations.ts`. It then loads only after the visitor accepts the consent banner. The `track()` helper (`src/lib/tracking/track.ts`) sends `form_submit`, `whatsapp_click`, `call_click` and `directions_click` events.

## SEO, AEO and GEO

- Per-page title, description, canonical, hreflang (`en`, `ar`, `x-default`), Open Graph and Twitter tags (`src/lib/seo/metadata.ts`).
- `sitemap.xml`, `robots.txt` (AI crawler policy in `config/seo.ts`, allowed by default), web manifest, and `/llms.txt`, all generated from config and content.
- JSON-LD: LocalBusiness, Organization and WebSite on every page; Service with Offer on service pages; FAQPage wherever FAQs are visible; BreadcrumbList on inner pages.
- All marketing pages are statically generated.
- **Where things live:**
  - business facts (NAP, map pin, hours, profiles, founder, rating): `config/site.ts`;
  - title template, share image and verification codes: `config/seo.ts`;
  - each page's title, description and keywords: `content/{en,ar}/index.ts`;
  - `noindex` for pages without real content yet: `config/pages.ts`.
- **Guard test:** `tests/unit/seo.test.ts` fails the build if:
  - a title passes 60 characters (brand included);
  - a description is outside 100–160 characters;
  - an image has no alt text;
  - the template brand's copy comes back.
- **Icons and share image:** `pnpm assets:brand` rebuilds the favicon set, the manifest icons and the 1200×630 share image (`public/og/phantom-ppf.jpg`) from `public/brand/logo-phantom.png`.

### Launch checklist (phantom-ppf.com)

1. In Vercel > Domains, add `phantom-ppf.com` and `www.phantom-ppf.com`, with www redirecting to the bare domain. Set `NEXT_PUBLIC_SITE_URL=https://phantom-ppf.com` for Production only, then redeploy.
2. Google Search Console:
   - add the domain;
   - choose the HTML tag method and paste the code into `config/seo.ts` > `verification.google`;
   - deploy, verify, then submit `https://phantom-ppf.com/sitemap.xml`.
3. Bing Webmaster Tools: import from Search Console, or paste the meta tag code into `verification.bing`. Bing also feeds ChatGPT search and Copilot.
4. Google Business Profile:
   - use exactly the name, address, phone and hours in `config/site.ts`;
   - set the website to `https://phantom-ppf.com/en`;
   - once the profile shows a review count, add it to `facts.rating.count`.
5. Test a page with Google's Rich Results Test and the share preview with the Facebook Sharing Debugger.
6. A month after launch, check Search Console > Pages for anything excluded and > Performance for the queries you rank for.

## Security

- Headers on every response: CSP, HSTS (on HTTPS), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP.
- **CSP has no nonces by design.** Nonces force every page to render per request, which disables static generation. Scripts are limited to this site plus the configured third parties (GTM). `'unsafe-inline'` is required for Next.js's own inline bootstrap scripts. Extra hosts go in `config/security.ts`.
- Secrets are validated by `src/lib/env.schema.ts` and only read in `server-only` modules. Production deployments must use Resend and Upstash, otherwise validation fails.
- `dangerouslySetInnerHTML` is only allowed for escaped JSON-LD (ESLint enforced). MDX is compiled from the repository at build time.

## Deploy to Vercel

1. Import the GitHub repository in Vercel (framework: Next.js; the `vercel-build` script runs `db:setup` and then `next build`).
2. Add integrations from the Vercel Marketplace: **MongoDB Atlas** (sets `MONGODB_URI`) and **Upstash Redis** (sets `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`).
3. Set the remaining variables from `.env.example` for Production and Preview: `NEXT_PUBLIC_SITE_URL`, `MONGODB_DB`, `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` (a verified Resend domain), `LEAD_NOTIFICATION_TO`, and `RATE_LIMIT_STORE=upstash`.
4. For vehicle photos and stored warranty cards, create a private Cloudflare R2 bucket and an R2 API token with Object Read & Write on that bucket only, then set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` (all four or none). Use a separate bucket for Preview.
5. Use a separate database (or `MONGODB_DB`) for Preview so test leads stay out of production.
6. Point the domain at Vercel and set `NEXT_PUBLIC_SITE_URL` to the canonical `https://` origin.

Uptime monitoring can poll `GET /api/health` (200 when the database is reachable, 503 otherwise).

## CI

`.github/workflows/ci.yml` runs on every pull request: typecheck, lint, Prettier, knip, unit tests, build and dependency audit; Playwright smoke tests; and Lighthouse budgets (LCP < 2.5 s, CLS < 0.1, accessibility and SEO ≥ 95, mobile). Lighthouse has no INP lab metric, so Total Blocking Time is tracked as its proxy.

## Demo seed

`scripts/seed-demo.mts` creates a full test dataset: admin user, products, a vendor with sign-in, customers with vehicles, allocated rolls and sample leads. Run it while `pnpm dev` is running, or against production:

```bash
# Local
npx tsx --conditions=react-server scripts/seed-demo.mts

# Production (set your Atlas URI)
MONGODB_URI="mongodb+srv://..." MONGODB_DB="ppf" npx tsx --conditions=react-server scripts/seed-demo.mts
```

`scripts/seed-vendor-customers.mts` adds vendor-scoped customers for the demo vendor.

## Normal version and pro version

The business runs in one of two modes, set by `vendorPortal` in `config/features.ts`:

- **Normal version (`vendorPortal: false`, the default):** the owner shows the products on the website, sells offline and records each sale in the admin panel ("Record a sale"), which issues the warranty card. The owner sells straight to the car owner; there are no shops.
- **Pro version (`vendorPortal: true`):** adds wholesale vendors. Shops sign in at `/vendor`, the owner gives them rolls of stock, and they record their own installations and warranties.

While the switch is off, the vendor portal is closed on the server, not only hidden: every `/vendor` URL (login and PDF routes included) answers 404 from `src/proxy.ts`, vendor sessions are never read, vendor sign-in and vendor actions are refused, the admin Vendors and Stock pages answer 404 and their actions are refused, and `robots.txt` does not name `/vendor`. Admin lists, counts, tags and exports show only the owner's own customers and sales; a vendor row opened by URL answers 404. Vendor data is never deleted, so switching the portal on brings everything back. Covered by `tests/unit/vendor-portal-switch.test.ts` and `tests/unit/owner-sales.test.ts`. When adding to the pro version: a new vendor page or route calls `requireVendorPortal()` (`src/lib/features.ts`), and an admin action that manages vendors sets `vendorPortal: true` in `adminAction`.

## Admin panel

Staff sign in at `/admin` (English only, outside the locale routes, never indexed).

- **First owner:** `pnpm admin:create --email owner@example.com --name "Owner Name"`. The password is typed at the prompt or read from `ADMIN_PASSWORD`. Run it against production by setting `MONGODB_URI` and `MONGODB_DB` for that one command. Running it again for an existing email resets the password.
- **Roles:** `owner` manages users and products, voids warranties and sees the activity log; `staff` works with leads and customers, records sales and downloads warranty cards. Owners add users and set passwords on the Users page; there is no emailed reset link yet.
- **Dashboard:** lead counts, follow-ups due today.
- **Leads:** search and filter the inbox, change status, add notes, set a follow-up date, export the filtered list to CSV.
- **Customers:** contact details, vehicles, tags, notes and marketing consent. "Convert to customer" on a lead creates the customer (or opens the owner's existing customer with the same phone number, never a shop's client) and marks the lead as Won. The "not contacted in 90 days" retargeting group lists customers who agreed to offers and are due a message. Any group can be exported as CSV. The customer detail page also shows all installations and warranty cards linked to that customer, and a "Record a sale" button. Phone numbers are stored in E.164 and are unique per shop: the owner's own customers count as one shop, so the same car owner can also be a shop's client (pro version). A vehicle that a warranty points to cannot be removed. In the pro version a shop's client is view-only in the admin panel (no edits, notes or vehicle changes, enforced in the database update filter) and is left out of the CSV export.
- **Adding customers and sales:** the Customers page has one **New** menu: "Add customer" (car details optional, then "Record a sale for them now") or "Customer + sale" (`/admin/installations/new-customer`: customer, car and sale in one form; a phone number that is already a customer saves nothing and names who has it). Each customer row has a "Record sale" button, and "Record a sale" can add a new car with the sale ("+ Add a new vehicle").
- **Installations:** every sale and its warranty. "Record a sale" first finds the customer (search, or straight from the customer page, so the form never loads every customer), then takes the vehicle, product (sets the warranty period), area, installer name, metres used, an optional LOT number, hidden tag, notes and vehicle photo, and the installation date (today or up to 365 days back, in the business timezone). Saving issues the warranty number and opens the sale, with "Download PDF" and, for the owner, "Void". There is no invoicing: a sale records the installation and issues its warranty, nothing more. The list can be filtered by search (warranty number, customer name, phone or plate, installer, area, LOT), product, status (active, expiring in 30 days, expired, voided) and installation date range; the filters live in the URL. In the pro version the list also shows vendor installations and can be filtered by vendor.
- **Products:** CRUD for the PPF films the business sells — name, finish type, warranty years, active/retired status. Products are referenced by rolls and warranty cards.
- **Vendors** (pro version): CRUD for installer shops — shop name, contact person, email, phone, address, installer names, active/deactivated status. Each vendor can have multiple sign-in accounts (portal users) with temporary passwords and must-change-password flow.
- **Stock** (pro version): allocate rolls of film to vendors (product, vendor, length in metres, cost), track metres remaining per roll. Vendors can only install and warrant film from allocated rolls. Rolls can be removed by owners.
- **Blog:** write and publish bilingual posts (English required, Arabic optional) stored in the `posts` collection. Markdown subset parsed into React elements (no HTML injection). Drafts, scheduled publishing, one-hour public cache with on-save revalidation, `BlogPosting` structured data. Cover images chosen from existing site photos until uploads are built.
- **Activity log:** the last 200 admin mutations (who, when, what, detail), owner-only.
- **Account:** change own password.
- **Sessions:** a random token in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/admin`; MongoDB stores only its SHA-256 hash. Sessions end after 7 days idle or 30 days in total. Passwords are hashed with scrypt (`src/lib/auth/password.ts`).
- **Adding a mutation:** define it with `adminAction` (`src/lib/admin/action.ts`), which runs the session, origin and role checks and Zod validation, then export it from `src/app/actions/admin.ts`. Render it with `<AdminForm>`. Record it with `auditRepository.record`.
- **Sign-in rate limit:** `rateLimits.adminLogin` in `config/security.ts`, counted per IP and per email.

`src/proxy.ts` redirects visitors without a session cookie to the sign-in page. That is only a shortcut: the real check is `requireSession()` in every page and action.

## Vendor portal (pro version)

Only with `vendorPortal: true` in `config/features.ts`. Installer shops sign in at `/vendor` (English only, outside the locale routes, never indexed). Owners create vendors and their sign-in accounts in the admin panel.

- **Dashboard:** shop details, listed installers, stock summary grouped by product, recent installations.
- **Customers:** each vendor manages their own customers (vendor-scoped via `vendorId` on the customer document). Add customers with name, phone, email and first vehicle. Customer detail page shows vehicles, contact actions (call, WhatsApp, email) and installation history. Vendors can add more vehicles from the detail page. A vendor can never see another vendor's customers.
- **Installations:** record a completed installation by picking a customer, vehicle, roll, installer, area covered, metres used and the date (today or up to 30 days back). The system atomically deducts metres from the roll (with a `$expr` guard to prevent overcommit) and generates a unique warranty number (`PPF-YYYY-NNNNN`). The installations list shows all past work with warranty numbers, status badges (Active / Expired / Voided) and PDF download links. An "Add customer" button on the installation form lets vendors quickly add a customer without leaving the page.
- **Stock:** view every roll allocated to the shop — product, length, metres remaining, allocation date. One vendor can never see another's stock (`rollRepository.listForVendor` filters by session).
- **Account:** change password. First sign-in with a temporary password forces a password change before the rest of the portal is accessible.
- **Sessions:** separate cookie and session store scoped to `/vendor`, same security model as the admin panel (SHA-256 hashed tokens, scrypt passwords, idle and absolute expiry).
- **Tenant isolation:** a vendor reads and changes only rows carrying their own `vendorId`. The id comes from the session, never from the form, and it is part of the database filter itself (`findByIdForVendor`, `findManyForVendor`, `addVehicleForVendor`, `listForCustomer(id, vendorId)`, `deductMetres(id, vendorId, m)`), never a check after loading the row. Another shop's row is answered exactly like a missing one. A customer holds at most 20 vehicles. Covered by `tests/unit/tenant-isolation.test.ts`, which runs the real actions against an in-memory MongoDB.
- **Phone numbers:** stored in E.164 like the admin side. `pnpm db:normalize-phones` rewrites numbers saved before this (dry run by default, `--apply` to write); it never merges customers and lists any number that would duplicate another customer of the same shop.
- **Checking existing data:** `pnpm db:check-tenants` (read-only) lists installations recorded on a customer of another shop or on a retail customer of the owner. Run it once against production: before November 2026 a vendor could record a warranty on any customer.

## Warranty cards and PDFs

Every installation generates a warranty card identified by its warranty number (`PPF-YYYY-NNNNN`).

- **PDF generation:** `pdf-lib` with the built-in Helvetica font draws an A4 portrait card (one page) to the design in `src/lib/pdf/templates/warranty-card.html`: header with the business logo, product name and a QR code of the public check page; warranty ID with a Valid / Expired / Void badge; car owner (name, email, phone); vehicle (year, make, model, trim, VIN, plate); installation shop (the business itself on an owner sale); product (installation date, product, LOT number, hidden tag, coverage period, size, area covered); notes; and the vehicle photo when there is one. The sections share the spare height so the card always fills the page. Code: `src/lib/pdf/` (`warranty-data.ts` loads, `warranty-card.ts` draws, `response.ts` serves). After changing the drawing, bump `CARD_LAYOUT_VERSION` so stored cards are redrawn.
- **Stored in Cloudflare R2:** the first download of a card stores it in R2 (`warranty-cards/{installationId}/{fingerprint}.pdf`); later downloads are read from there instead of being drawn again. The fingerprint is a hash of everything printed on the card plus the layout version and logo, so any change (a corrected email, a new photo, voided, expired) makes a new card and the old file is deleted. If R2 fails, the card is drawn and served anyway. Without the `R2_*` variables cards are drawn on every download. Code: `src/lib/storage/`.
- **Vehicle photo:** one optional photo per sale, added on "Record a sale" and replaced or removed on the installation page (owner and staff; not on a voided sale). The browser shrinks it first; the server accepts JPEG, PNG or WebP up to 2.5 MB and re-encodes it with sharp to a JPEG of at most 1600 px with all metadata (camera GPS location included) removed, then stores it in R2 as `vehicle-photos/{uuid}.jpg`. The bucket is private: the admin page shows the photo through `GET /admin/installations/{id}/photo`, behind the same checks as the PDF. Hidden only when R2 is not configured.
- **English only:** the built-in font prints English and accented Latin letters only. Every field printed on the card (customer name and email, vehicle make, model, trim and plate, area, notes, shop name, installer names, product name and finish) rejects other scripts when entered. The VIN must be 17 characters (no I, O or Q) and is stored uppercase. Anything unprintable already in the database prints as `?` instead of failing, and is logged as `warranty_pdf.unprintable_text`. Long values wrap to two lines, then shrink, then end with `…`.
- **Who can download:**
  - Admin owner and staff: `GET /admin/installations/{id}/pdf`.
  - Vendors (pro version): `GET /vendor/installations/{id}/pdf`, only for their own shop. Any other id answers 404, the same as an id that does not exist.
  - The routes sit under `/admin` and `/vendor` because the session cookies are scoped to those paths. There is no public PDF route.
- **Abuse protection:** each request is checked in order of cost: id format (no I/O), then 30 requests/min per IP (shared by both routes), then session, then shop ownership, then the database. Requests without a session cookie are redirected by `src/proxy.ts` before reaching the route. Responses are `Cache-Control: private, no-store` and `X-Robots-Tag: noindex`. The logo is decoded once per server instance and reused, so a card takes about 4 ms to draw.
- **Public check:** `/{locale}/warranty` has a search form; `/{locale}/warranty/{number}` shows status, product, vehicle make and model, area, coverage dates and shop. No customer name, phone, plate or PDF, because warranty numbers are sequential and easy to guess. Malformed numbers are rejected before the database and lookups are limited to 10/min per IP. Not indexed by search engines.

## UX

- **Loading spinners:** every form button in both portals shows an animated spinner and "Please wait…" during submission. Buttons are disabled while pending to prevent double-submits.
- **Responsive:** the admin panel and vendor portal are designed to work on phones (responsive sidebar, stacked layouts on mobile).

## Not built yet

- **Content editing for non-developers:** content is loaded through the `ContentSource` interface (`src/lib/content/source.ts`), so the admin panel can replace the files without changing components.
- **AI drafting and automatic posting** for the blog, and image uploads.
- **Customer accounts:** the `(account)` route group is reserved for them (currently shows a "coming soon" page).
- **Emailed password reset** for admin and vendor users (passwords are currently set by owners only).
- **Image uploads** for blog cover images and portfolio (currently using existing site photos and generated placeholders).
- **Stock tracking in the normal version:** an owner sale records the product and an optional LOT number, not metres taken off a roll.
