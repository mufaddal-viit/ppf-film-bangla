# Plan: secure and harden the warranty card PDF

Branch: `fix/warranty-pdf-security`. Scope agreed on 2026-11-27.

## Decisions

- Engine stays `pdf-lib` with the built-in Helvetica font. PDFs are English only.
- A PDF is generated fresh on every request. Nothing is stored.
- Out of scope: visual design, public share link / QR (option B, later), customer accounts (later),
  invoices (the invoice PDF route is untouched and still reachable by guessing numbers).
- Priority: nobody can read someone else's warranty, and nobody can cheaply flood the server
  (Vercel free tier). Every request is rejected as early and as cheaply as possible.

## Who gets what after this change

| Who                           | Check                                                          | Gets                                            |
| ----------------------------- | -------------------------------------------------------------- | ----------------------------------------------- |
| Admin owner                   | Admin session (cookie on `/admin`)                             | Any warranty card                               |
| Vendor                        | Vendor session (cookie on `/vendor`), password already changed | Cards for their own shop only, otherwise 404    |
| Anyone with a warranty number | Nothing                                                        | Status check page without personal data, no PDF |

Order of checks in each PDF route: id format (no I/O) -> IP rate limit -> session -> ownership ->
database -> render.

## Tasks

- [x] 1. `src/lib/pdf/text.ts`: the set of characters Helvetica can print, a check for form
      validation, a sanitiser for the renderer (never throws), and a fit/wrap helper.
- [x] 2. English-only validation on every field printed on the card: customer name, vehicle make,
      model and plate (vendor and admin forms), installation area, shop name, installer names,
      product name and finish.
- [x] 3. `src/lib/pdf/warranty-data.ts`: one loader that turns an installation into card data, shared
      by both routes. Missing product, shop or roll gives "—", not a crash.
- [x] 4. Harden `src/lib/pdf/warranty-card.ts` without changing the design: sanitise every string,
      keep long values inside their column, header and footer, and print the real verify URL.
- [x] 5. `src/lib/pdf/response.ts`: one response helper (`no-store`, `noindex`, safe filename).
- [x] 6. Admin route `GET /admin/installations/[id]/pdf` (owner only).
- [x] 7. Vendor route `GET /vendor/installations/[id]/pdf` (own shop only).
- [x] 8. Delete `GET /api/warranty/[number]/pdf` and point every link at the new routes.
- [x] 9. Public `/[locale]/warranty/[number]`: reject bad formats before the database, rate limit per
      IP, remove customer name, plate, installer and void reason, remove the PDF button.
- [x] 10. Unit tests: text helpers, renderer (long text, Arabic, missing data, one page), access
      rules of both routes, English-only validation.
- [x] 11. Measure render time and size; make the logo cheaper to embed if it is the slow part.
- [x] 12. Verify: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm knip`, and the running app.
- [x] 13. Update README (PDF section) and these notes.
- [ ] 14. Commit on the branch. Push or open a pull request only after the user says so.

## Results

- Unit tests: 20 new (`tests/unit/warranty-pdf.test.ts`), full suite 98 passed.
- Live checks against `pnpm dev` with real sessions: no cookie or fake cookie -> login page; vendor A
  gets own card, shop B's card -> 404; admin cookie on the vendor route and vice versa -> login page;
  old `/api/warranty/.../pdf` -> 404; 31st request in a minute -> 429; public page shows no personal
  data, 11th lookup in a minute -> "Too many lookups".
- Render cost: 48 ms -> 4 ms per card after the logo is decoded once.

## Follow-ups (not done, outside this scope)

- Invoice PDF `/api/invoice/[number]/pdf` can still be downloaded by guessing numbers. Same fix as
  warranties, about the same size of change.
- Bug found on the way: `addVendorCustomerVehicle` (`src/lib/vendor/customers.ts`) only checks
  that the customer belongs to _some_ vendor, so one vendor can add a vehicle to another shop's
  customer. Should compare with `session.vendorId`.
- Customers can no longer download their own card from the public page. Comes back with the share
  link / QR (option B) or customer accounts.
- Design: the logo overlaps "WARRANTY CERTIFICATE" (existing layout, left for the design pass).
- `config/site.ts` business details are still placeholders (they print in the card footer).
