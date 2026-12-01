# Plan: new warranty card design, vehicle photo, PDFs stored in Cloudflare R2

Branch: `feature/owner-sales` (not merged yet). Started 2026-11-30.
Design reference: `src/lib/pdf/templates/warranty-card.html` (A4 portrait).

## Decisions

- The HTML is the design spec; the card is still drawn with pdf-lib + Helvetica (no headless
  browser on Vercel). English-only text, as before.
- Cloudflare R2 (S3 API, signed with `aws4fetch`) stores vehicle photos and generated cards. The
  bucket stays private: files are only ever read by the server, behind the same sign-in, ID check
  and rate limit as today. Replaces the earlier "generate fresh, store nothing" decision.
- A card is stored under `warranty-cards/{installationId}/{fingerprint}.pdf`. The fingerprint is a
  SHA-256 of everything printed on the card (+ layout version + logo), so a later change (customer
  email, photo, voided, expired, new layout) makes a new file automatically. The installation keeps
  `cardPdfKey`; a request whose fingerprint matches is served from R2 without drawing anything.
  The previous file is deleted when a new one replaces it.
- R2 is optional: without the four `R2_*` variables, cards are generated on every request and the
  photo field is hidden. All four or none.
- One vehicle photo per installation, optional. Added on "Record a sale", replaced or removed on the
  installation page (owner and staff, not on voided ones). The browser shrinks it first; the server
  accepts JPEG/PNG/WebP up to 2.5 MB, re-encodes it with sharp (max 1600 px, JPEG, metadata such as
  GPS removed) and stores it as `vehicle-photos/{uuid}.jpg`. A card without a photo leaves the
  photo section out.
- New fields printed on the card: vehicle trim and VIN (on the vehicle), hidden tag and notes (on the
  sale), owner email, shop email. Header: business logo, product name, QR code of the public
  verify page (already printed as text on the old card). Status (valid/expired/voided) as a badge
  beside the warranty ID.
- Owner sales have no roll width, so "Size" prints metres used; vendor installations print
  width x length.

## Tasks

- [x] 1. Env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (all or none),
      `.env.example`. Storage module: put, get, delete with timeouts.
- [x] 2. Vehicle photo processing with sharp (validate, auto-rotate, resize, strip metadata) and the
      card crop (16:10, rounded corners).
- [x] 3. Data: `trim`, `vin` on vehicles; `hiddenTag`, `notes`, `vehiclePhotoKey`, `cardPdfKey` on
      installations; repository methods.
- [x] 4. Forms: trim + VIN on admin and vendor vehicle forms; hidden tag, notes and photo on "Record a
      sale"; photo panel (view, replace, remove) on the admin installation page; photo route.
      `serverActions.bodySizeLimit` 3 MB.
- [x] 5. `loadWarrantyCard` loads the new fields; card fingerprint.
- [x] 6. Rewrite `generateWarrantyCardPdf` to the new design (sections share the spare height, long
      values wrap and stay on one page, QR code, photo).
- [x] 7. `warrantyPdfResponse`: serve from R2 when the fingerprint matches, otherwise generate, store,
      record the key, delete the old file. Any R2 failure falls back to generating; a card whose
      photo could not be read is not stored.
- [x] 8. Tests: storage client, photo processing, schemas, renderer, caching flow, repository.
- [x] 9. Verify: typecheck, lint, test, visual check of the PDF against the HTML, running app.
- [x] 10. README.

## Round 2 (2026-11-30): vehicle photo, end to end

- [x] 11. Photo field always visible on "Record a sale" and the installation page; when R2 is not
      set up it says so instead of disappearing.
- [x] 12. Photo picker: "Take photo" (camera, phones and tablets) and "Choose photo" (gallery or
      files, every device), drag and drop on laptops, preview and "clear".
- [x] 13. A 320 px thumbnail stored next to each photo (`{key}-thumb.jpg`), deleted with it; the
      photo route serves it with `?size=thumb`; own rate limit bucket so pages with many
      thumbnails are not blocked.
- [x] 14. Customer page: thumbnail per installation and the latest photo per vehicle.
- [x] 15. Upload limit: 20 photos per 10 minutes per user, checked before any processing.
- [x] 16. Tests, typecheck, lint, build.

## Round 3 (2026-11-30): onboarding a customer and a sale in fewer steps

Pushed to `main` before this round: `2bc2ebb`.

- [x] 17. "Add customer" takes optional car details (make, model, year, trim, VIN, plate); filled
      in means make and model are required. Saving opens the customer with "Record a sale for them
      now".
- [x] 18. Customers page: one "New" dropdown (plus icon) with "Add customer" and "Customer + sale".
- [x] 19. "Customer + sale" page: customer, vehicle and sale in one form, one save. A phone number
      that is already a customer creates nothing and names that customer; the form keeps its input.
- [x] 20. "Record a sale": "+ Add a new vehicle" in the vehicle list adds the car with the sale; a
      customer without a car no longer blocks the form.
- [x] 21. Shared pieces: vehicle and sale form fields, vehicle input rules, one function that issues
      a sale (used by both sale actions).
- [x] 22. Tests, typecheck, lint, build.

## Round 4 (2026-12-01): installations list filters

- [x] 23. Filters on `/admin/installations`: search (warranty #, customer name, phone or plate,
      installer, area, LOT), product, status (active, expiring in 30 days, expired, voided), installed
      from and to (date pickers), vendor in the pro version. Filters live in the URL, so a filtered list
      can be bookmarked; pagination keeps them; malformed values are dropped; Clear resets.
- [x] 24. Tests (repository filters, URL parsing), typecheck, lint.

## Round 5 (2026-12-01): invoices removed

A sale records the installation and issues its warranty; there is no invoicing.

- [x] 25. Removed invoices everywhere: sidebar links (admin and vendor), admin pages and PDF route,
      vendor pages and PDF route, server actions, repository, invoice PDF, collection type and indexes,
      audit labels, "Create invoice" on the sale page, tests, README.
- [ ] 26. Production database: the `invoices` collection and the `invoice-YYYY` counters are left
      in place until the owner confirms they can be dropped.

## Results

- Tests: `tests/unit/warranty-storage.test.ts` (13, an in-memory R2 behind `fetch`: signed requests,
  key checks, all-or-none env, photo re-encoding and metadata removal, first download stored,
  second served from R2, a change makes a new card and deletes the old one, R2 down still answers,
  a card whose photo could not be read is not kept); `owner-sales.test.ts` +4 (hidden tag, notes,
  trim, VIN, photo key swap, voided refused); `warranty-pdf.test.ts` updated for the new card.
  Full suite: 162 passed, 1 skipped. `pnpm typecheck`, `pnpm lint` (only the existing
  `quotation_script.js` errors) and `pnpm build` pass.
- Found by the tests: `aws4fetch` retries a failing request 10 times with backoff (close to a
  minute); limited to 1 so a broken R2 falls back quickly.
- Visual check: PDFs rendered to PNG and compared with the HTML (normal, very long values, no
  photo). Running app: the new routes redirect signed-out visitors and 404 malformed ids.
- Not checked here: a real upload to R2 and a signed-in sale with a photo, because there are no R2
  credentials or admin sign-in in this environment.

## Notes for the owner

- Set the four `R2_*` variables (see `.env.example`); until then cards are drawn on every download
  and the photo field is hidden.
- The vendor portal installation form does not ask for hidden tag, notes or photo yet (the portal
  is switched off); its cards print those as empty.
- Hidden tag and notes cannot be edited after the sale yet; the photo can.

---

# Previous plan: owner sales (normal version) with the vendor portal hidden

Branch: `feature/owner-sales` (on top of `main` at `ce42ae7`). Started 2026-11-30.
Previous plans (warranty PDF, vendor tenant isolation) are complete and merged into `main`.

## Goal

The normal version: the owner shows products on the website, sells offline, and records each sale
in the admin panel, which issues the warranty card. The vendor portal (multi-tenant, wholesale) is
kept in the code but switched off, ready for a pro version.

## Decisions (agreed 2026-11-30)

- One switch, `features.vendorPortal` in `config/features.ts`. Off in the normal version.
- When off, every entry point is closed on the server, not only hidden: `/vendor` URLs, vendor
  actions, admin vendor and stock pages and actions. Vendor data is not deleted.
- When off, admin lists, stats, marketing and exports show only the owner's own customers.
- An owner sale is an installation without a shop: `vendorId` and `rollId` optional, optional LOT
  number on the installation. No stock tracking in the normal version.
- Owner and staff can record a sale and download its card. Only the owner voids, invoices and
  edits products.
- Installation date: not in the future (business timezone), at most 365 days back for the owner
  and 30 for vendors.

## Tasks

Phase 1: switch and hiding

- [x] 1. `features.vendorPortal` in the config schema and `config/features.ts` (false).
- [x] 2. Close the portal when off: proxy returns 404 for `/vendor`, vendor layout and PDF route
      404, `vendorAction` and vendor login refuse.
- [x] 3. Admin when off: Vendors and Stock out of the menu; their pages 404; vendor and stock
      actions refused; vendor columns and filters hidden; customer lists, stats, tags and export
      limited to the owner's own customers; `robots.txt` stops naming `/vendor`.

Phase 2: owner sales

- [x] 4. Data model: `vendorId` / `rollId` optional on installations and invoices, `lotNumber`
      optional on installations; repositories and every reader handle a missing shop.
- [x] 5. `recordSale` admin action (owner and staff) and "Record a sale" page, linked from the
      installations list and the customer page.
- [x] 6. Warranty card, public warranty page and admin pages show the business when there is no
      shop; LOT number from the installation when there is no roll.
- [x] 7. Invoice from an owner sale.

Phase 3: security fixes A to E

- [x] 8. A: customer phone unique per shop (`{ vendorId, phone }`), old `phone_1` index dropped in
      `db:setup`.
- [x] 9. B: vendor forms normalise phones to E.164; script normalises stored phones and lists
      collisions instead of merging.
- [x] 10. C: vendor clients view-only in the admin for everyone (no edit, notes, vehicle change, export); nobody can
      remove a vehicle that an installation points to.
- [x] 11. D: lead conversion and the lead page match only the owner's own customers.
- [x] 12. E: installation date rules (date only, business timezone, not future, max age per
      portal, safe expiry on 29 February), shared by admin and vendor.

Phase 4: invoices F and G

- [x] 13. F: remove the public `/api/invoice/[number]/pdf`; signed-in invoice PDF routes (admin
      owner; vendor scoped and only issued invoices), same order of checks as warranty PDFs.
- [x] 14. G: status transitions enforced in the update filter (draft -> issued | cancelled,
      issued -> paid | cancelled, paid final); line amounts computed on the server; invoice
      number given on issue; customer details frozen on issue; vendors never see drafts.

Phase 5: finish

- [x] 15. Tests for every task above (switch, owner sale, A to G).
- [x] 16. Verify: `pnpm typecheck`, `pnpm lint`, `pnpm test`, running app.
- [x] 17. README, commit. The user checks and merges.

## Results

- New tests: `tests/unit/vendor-portal-switch.test.ts` (9, every vendor entry point with the
  switch off) and `tests/unit/owner-sales.test.ts` (26, real in-memory MongoDB: owner sales, date
  rules, hidden vendor rows, A to G). Breaking the "own customers only" update filter, the invoice
  transition filter or the owner-sale customer lookup makes them fail. Full suite: 144 passed.
- `pnpm db:setup` on the local database rebuilt `invoices.invoiceNumber_1` as a partial index and
  dropped `customers.phone_1` after `phone_1_vendorId_1` was built.
- Running app, switch off: every `/vendor` URL and the old `/api/invoice/...` URL answer 404;
  robots.txt does not name `/vendor`; owner pages for sales, customers, invoices and export work;
  vendor rows, Vendors and Stock answer 404 even by URL or `?vendor=`; the sale's warranty PDF
  downloads.
- Server-side amounts: the form schema already drops any `amount` the browser sends, and the
  action computes it; two layers.

## Notes for the owner

- `config/site.ts` still has the template's locale: timezone `America/Chicago`, currency `USD`,
  phone region `US`. The installation-date rule and phone normalisation use these, so set them to
  the business (e.g. `Asia/Dubai`, `AED`, `AE`) before going live.
- Production, before or right after deploying: `pnpm db:check-tenants`; and, only if the
  database has vendor customers, `pnpm db:normalize-phones` (dry run first).
