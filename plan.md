# Plan: vendor tenant isolation

Branch: `fix/vendor-tenant-isolation` (on top of `fix/warranty-pdf-security`). Started 2026-11-28.
The previous plan (warranty PDF) is complete; see commit `ecc19af`.

## The rule being enforced

A vendor can read and change only rows that carry their own `vendorId`. The shop id always comes
from the session, never from the form, and it is part of the database query itself (the filter of
the `find` / `update`), not a check done after loading the row. A row of another shop is answered
exactly like a row that does not exist.

## Holes found (all reachable by any signed-in vendor)

1. `addVendorCustomerVehicle` checks only that the customer belongs to _some_ shop, so a vendor can
   add vehicles to another shop's customers.
2. `recordInstallation` checks the roll but not the customer, so a vendor can issue a warranty on
   another shop's customer (or a retail customer of the owner) and then download that customer's
   name, phone and plate on the warranty PDF.
3. `recordInstallation` takes the metres off the roll before inserting the installation; if the
   insert fails, the metres are lost.
4. Vendor customer page lists every installation of the customer, not only the shop's own.
5. Vehicles can be pushed onto a customer without limit (document growth, up to MongoDB's 16 MB).

## Tasks

- [x] 1. `customerRepository`: `findByIdForVendor`, `findManyForVendor` and `addVehicleForVendor`,
      each with `vendorId` in the query filter; vehicle cap enforced in the update filter.
- [x] 2. Fix `addVendorCustomerVehicle` (hole 1).
- [x] 3. Fix `recordInstallation`: customer looked up with the shop in the filter, roll deduction
      filtered by shop too, metres put back if the installation insert fails (holes 2 and 3).
- [x] 4. Vendor pages: customer detail (scoped customer, own installations only), installations and
      invoices lists (one scoped batch query for customer names instead of one query per row).
- [x] 5. Same vehicle cap on the admin "add vehicle" action (hole 5).
- [x] 6. Integration tests against an in-memory MongoDB for every hole above.
- [x] 7. Read-only check script: lists installations whose customer belongs to another shop, so
      earlier misuse of hole 2 can be spotted. (Hole 1 left no exact trace: the audit log stored
      only the customer's name. From now on it stores the customer id.)
- [x] 8. Verify: `pnpm typecheck`, `pnpm lint`, `pnpm test`, running app.
- [x] 9. README notes, commit. Push only after the user says so.

## Results

- 8 integration tests (`tests/unit/tenant-isolation.test.ts`) on a real in-memory MongoDB. With
  the old code put back, the two cross-shop tests fail; with the fix, all pass. Full suite: 106.
- Running app with a real vendor session: own customer 200, retail customer of the owner 404.
- `pnpm db:check-tenants` found the 2 cross-shop installations planted in the local test data.

## Audit findings waiting for a decision (not changed yet)

Security:

- A. Phone numbers are unique across all tenants. Creating a customer tells a vendor whether a phone
  number already belongs to the owner's retail customers or to another shop ("already exists"),
  and the same car owner cannot be a client of two shops. Fix: unique per shop
  (`{ vendorId, phone }`), with a one-time index migration.
- B. Vendor phone numbers are stored as typed (`+971 50…` and `050…` are different), while the
  admin side normalises to E.164. Fix: normalise in the vendor form too (needed for A).
- C. Staff (not only the owner) can list, edit and CSV-export every vendor's clients, and remove a
  vehicle that a warranty points to. Decide what staff may see; block removing a vehicle with
  installations.
- D. Lead conversion matches by phone across all customers, so a retail lead can be merged into a
  vendor's client. Fix: match only the owner's own customers.
- E. Installation date accepts any date, so a vendor can backdate or forward-date a warranty (e.g.
  installed 2100 -> valid until 2110). Fix: not in the future, not older than N days.
- F. Invoice PDF still downloadable by guessing numbers (known, invoices were out of scope).
- G. Invoice status has no transition rules (paid -> draft -> edit amounts is possible) and vendors
  see drafts.

Design (multi-tenant / wholesale model):

- H. Invoices are made out to the vendor's end client for an installation. In the wholesale model
  the owner bills the vendor for stock (rolls); the vendor bills their own client. Allocation of
  a roll has no price and no link to a sale.
- I. Owner's retail customers and vendors' clients share one collection and one admin list, so
  retail marketing tools (opt-in segments, stats, export) mix in other businesses' clients.
- J. No way for a vendor to order stock; allocation is admin-only and free-form.
- K. Vendor lists are capped silently (200 customers on the list, 500 on the installation form).
