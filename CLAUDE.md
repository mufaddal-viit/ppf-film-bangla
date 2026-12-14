@AGENTS.md

## Global responsive rules

Apply to every change, in TSX and in `@apply` blocks.

- Mobile-first. Base classes are for 375px; add `sm: md: lg: xl:` upward. Never write `max-width` media queries (or `max-*:` variants).
- Must work at 360, 390, 430, 768, 900, 1024, 1440 px. Most bugs hide at 360 and between 768 and 1023.
- No horizontal scroll at any width (`document.documentElement.scrollWidth <= window.innerWidth`). No fixed pixel widths; use `w-full`, `max-w-*`, flex or grid, with `min-w-0` on flex/grid children.
- Body text 16px minimum. Secondary 14px. Never below 12px, only for legal text. Headings fluid: H1 32 to 40px on mobile, up to 56 to 72px on desktop; use `clamp()`.
- Line height: body 1.5 to 1.6, headings 1.1 to 1.25. Line length 35 to 60 characters on mobile.
- Tap targets at least 44×44px with at least 8px between them. Form inputs 44 to 48px tall and `font-size >= 16px`.
- Page side padding 16 to 20px on mobile; section vertical padding 48 to 64px.
- Use `min-h-dvh` / `dvh`, never `h-screen` / `100vh`.
- Fixed elements (header, bottom bar, WhatsApp float) must respect `env(safe-area-inset-*)`. `viewport-fit=cover` is set by the `viewport` export in `src/app/[locale]/layout.tsx`.
- RTL: use logical properties only (`ms-/me-/ps-/pe-/start-/end-`, `inset-inline-*`). No `left`/`right`/`ml`/`mr` for layout. Mirror directional icons and skews. Keep phone numbers and times `dir="ltr"`. Check Arabic line-height. (Exception: compositions deliberately pinned with `dir="ltr"`, such as the hero scene and the comparison slider.)
- Images: every `next/image` gets a correct `sizes` prop, or explicit `width`/`height` matching its rendered size for fixed-size images such as the logo. Set width/height or aspect-ratio to prevent layout shift. Use `preload` (not the deprecated `priority`) only for the LCP image.
- Motion: respect `prefers-reduced-motion`. Decorative duplicates (such as the marquee clone) get `aria-hidden="true"`.
- Do not change copy, brand colors, or desktop visual design unless a rule above requires it.
