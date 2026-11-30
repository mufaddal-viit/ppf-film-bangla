# Plan: owner sales (normal version) with the vendor portal hidden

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
