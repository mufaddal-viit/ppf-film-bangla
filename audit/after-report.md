# Responsive audit: after

Generated 2026-12-12T09:10:19.026Z from `audit\after\data`.

Fails on: horizontal overflow, tap targets under 44x44 (inline text links excluded), form controls under 16px, links/buttons without a name, images over 150 KB at 390px.
Reported only: body text under 16px and any text under 12px.

## Summary

| Check                   | Failing cases |
| ----------------------- | ------------- |
| Any failure             | 2 / 140       |
| Horizontal overflow     | 0             |
| Tap targets < 44px      | 0             |
| Inputs < 16px           | 0             |
| Unnamed links/buttons   | 0             |
| Images > 150 KB (390px) | 2             |

## Pass / fail matrix

| Route-locale      | 360  | 390  | 430  | 768  | 900  | 1024 | 1440 |
| ----------------- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| about-ar          | pass | pass | pass | pass | pass | pass | pass |
| about-en          | pass | pass | pass | pass | pass | pass | pass |
| blog-ar           | pass | pass | pass | pass | pass | pass | pass |
| blog-en           | pass | pass | pass | pass | pass | pass | pass |
| blog-post-ar      | pass | pass | pass | pass | pass | pass | pass |
| blog-post-en      | pass | pass | pass | pass | pass | pass | pass |
| contact-ar        | pass | pass | pass | pass | pass | pass | pass |
| contact-en        | pass | pass | pass | pass | pass | pass | pass |
| home-ar           | pass | FAIL | pass | pass | pass | pass | pass |
| home-en           | pass | FAIL | pass | pass | pass | pass | pass |
| privacy-ar        | pass | pass | pass | pass | pass | pass | pass |
| privacy-en        | pass | pass | pass | pass | pass | pass | pass |
| service-detail-ar | pass | pass | pass | pass | pass | pass | pass |
| service-detail-en | pass | pass | pass | pass | pass | pass | pass |
| services-ar       | pass | pass | pass | pass | pass | pass | pass |
| services-en       | pass | pass | pass | pass | pass | pass | pass |
| terms-ar          | pass | pass | pass | pass | pass | pass | pass |
| terms-en          | pass | pass | pass | pass | pass | pass | pass |
| warranty-ar       | pass | pass | pass | pass | pass | pass | pass |
| warranty-en       | pass | pass | pass | pass | pass | pass | pass |

## Image bytes at 390px

| Page                  | Requests | Total  | Largest | Largest `w=` |
| --------------------- | -------- | ------ | ------- | ------------ |
| about-ar-390          | 3        | 35 KB  | 18 KB   | 640          |
| about-en-390          | 3        | 35 KB  | 18 KB   | 640          |
| blog-ar-390           | 1        | 2 KB   | 2 KB    | 128          |
| blog-en-390           | 1        | 2 KB   | 2 KB    | 128          |
| blog-post-ar-390      | 1        | 2 KB   | 2 KB    | 128          |
| blog-post-en-390      | 1        | 2 KB   | 2 KB    | 128          |
| contact-ar-390        | 9        | 86 KB  | 17 KB   | 128          |
| contact-en-390        | 9        | 86 KB  | 17 KB   | 128          |
| home-ar-390           | 6        | 195 KB | 153 KB  | 640          |
| home-en-390           | 8        | 227 KB | 153 KB  | 640          |
| privacy-ar-390        | 1        | 2 KB   | 2 KB    | 128          |
| privacy-en-390        | 1        | 2 KB   | 2 KB    | 128          |
| service-detail-ar-390 | 2        | 16 KB  | 13 KB   | 640          |
| service-detail-en-390 | 2        | 16 KB  | 13 KB   | 640          |
| services-ar-390       | 6        | 63 KB  | 17 KB   | 640          |
| services-en-390       | 6        | 63 KB  | 17 KB   | 640          |
| terms-ar-390          | 1        | 2 KB   | 2 KB    | 128          |
| terms-en-390          | 1        | 2 KB   | 2 KB    | 128          |
| warranty-ar-390       | 1        | 2 KB   | 2 KB    | 128          |
| warranty-en-390       | 1        | 2 KB   | 2 KB    | 128          |

## Failures

### home-ar-390 [shot](after/home-ar-390.jpg)

- **Heavy image** 153 KB: /images/hero/car-blue.webp

### home-en-390 [shot](after/home-en-390.jpg)

- **Heavy image** 153 KB: /images/hero/car-blue.webp

## Small text (reported, not failed)

| Kind        | Size | Selector                                 | Pages                    |
| ----------- | ---- | ---------------------------------------- | ------------------------ |
| body < 16px | 12px | `span.c-product-meta-label`              | services-ar, services-en |
| body < 16px | 12px | `p#warranty-number-hint.c-warranty-hint` | warranty-ar, warranty-en |

## Inline text links under 44px (exempt, listed for review)

- `div.flex.items-start > label > a.underline`
- `a.c-card-link`
