/**
 * Responsive audit: for every route x locale x width it checks
 *   - no horizontal scroll (documentElement.scrollWidth <= innerWidth), naming the elements that stick out
 *   - every visible interactive element is at least 44x44 (inline text links are reported, not failed)
 *   - form controls use a font size of at least 16px (iOS zooms the page otherwise)
 *   - body text (p, li, dd...) is 16px or more, nothing is under 12px (reported, not failed)
 *   - at 390px, no image response is over 150 KB
 *
 * Run:  pnpm test:responsive              (needs `pnpm dev`, or BASE_URL pointing at a running site)
 *       AUDIT_PHASE=before AUDIT_SCREENSHOTS=1 pnpm test:responsive   writes audit/before/{route}-{locale}-{width}.jpg
 *       pnpm tsx scripts/responsive-report.mts before                  turns audit/before/data into audit/report.md
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { IMAGE_BUDGET_BYTES, IMAGE_WIDTH, LOCALES, MIN_TAP, ROUTES, VIEWPORT_HEIGHT, WIDTHS } from './routes';

const PHASE = process.env.AUDIT_PHASE ?? 'run';
const SCREENSHOTS = !!process.env.AUDIT_SCREENSHOTS;
const OUT = path.join(process.cwd(), 'audit', PHASE);

type Metrics = Awaited<ReturnType<typeof collect>>;

/** Scroll top to bottom so lazy images load and reveal-on-scroll content becomes visible. */
async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 200));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 200));
  });
}

function collect(page: Page, minTap: number) {
  return page.evaluate((minTap) => {
    const vw = window.innerWidth;

    const describe = (el: Element): string => {
      const parts: string[] = [];
      let node: Element | null = el;
      for (let depth = 0; node && depth < 3 && node !== document.body; depth++) {
        let part = node.tagName.toLowerCase();
        if (node.id) part += `#${node.id}`;
        const classes = [...node.classList].filter((c) => !c.includes(':') && !c.includes('[')).slice(0, 2);
        if (classes.length) part += `.${classes.join('.')}`;
        parts.unshift(part);
        if (node.id || [...node.classList].some((c) => c.startsWith('c-'))) break;
        node = node.parentElement;
      }
      return parts.join(' > ');
    };

    const visible = (el: Element) =>
      el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
      !el.closest('[inert],[aria-hidden="true"]');

    // ---- horizontal overflow
    const clipsX = (el: Element) => {
      const ox = getComputedStyle(el).overflowX;
      return ox === 'hidden' || ox === 'clip' || ox === 'auto' || ox === 'scroll';
    };
    const sticksOut = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1);
    };
    const escapes = (el: Element) => {
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        if (p !== document.body && clipsX(p)) return false;
      }
      return true;
    };
    const offenders = [...document.body.querySelectorAll('*')]
      .filter((el) => sticksOut(el) && escapes(el))
      .filter((el) => !(el.parentElement && sticksOut(el.parentElement) && escapes(el.parentElement)))
      .slice(0, 12)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { selector: describe(el), left: Math.round(r.left), right: Math.round(r.right) };
      });

    // ---- tap targets
    const interactive = [
      ...document.querySelectorAll(
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]',
      ),
    ].filter(visible);
    // A link inside running text (display: inline, in a sentence) is exempt, as in WCAG 2.5.8.
    const isInline = (el: Element) => {
      if (el.tagName !== 'A' || getComputedStyle(el).display !== 'inline') return false;
      const block = el.parentElement?.closest('p, li, dd, td, label, figcaption, blockquote');
      return !!block && (block.textContent ?? '').trim().length > (el.textContent ?? '').trim().length + 3;
    };
    const smallTargets: { selector: string; w: number; h: number; text: string; inline: boolean }[] = [];
    for (const el of interactive) {
      // A checkbox or radio wrapped in a label is hit through the label.
      const target =
        el instanceof HTMLInputElement && ['checkbox', 'radio'].includes(el.type) && el.closest('label')
          ? el.closest('label')!
          : el;
      const r = target.getBoundingClientRect();
      // Skip visually hidden elements (sr-only skip links and the like).
      if (r.width <= 2 || r.height <= 2) continue;
      if (r.width < minTap - 0.5 || r.height < minTap - 0.5) {
        smallTargets.push({
          selector: describe(el),
          w: Math.round(r.width),
          h: Math.round(r.height),
          text: ((el as HTMLElement).innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
          inline: isInline(el),
        });
      }
    }

    // ---- accessible names on links and buttons
    const unnamed = interactive
      .filter((el) => ['A', 'BUTTON'].includes(el.tagName))
      .filter(
        (el) =>
          !(el as HTMLElement).innerText.trim() &&
          !el.getAttribute('aria-label') &&
          !el.getAttribute('aria-labelledby') &&
          !el.querySelector('img[alt]:not([alt=""]), svg title, [class*="sr-only"]') &&
          !el.getAttribute('title'),
      )
      .map(describe);

    // ---- type sizes
    const inputs = [
      ...document.querySelectorAll(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), select, textarea',
      ),
    ]
      .filter(visible)
      .map((el) => ({
        selector: describe(el),
        font: parseFloat(getComputedStyle(el).fontSize),
        h: Math.round(el.getBoundingClientRect().height),
      }))
      .filter((i) => i.font < 16);

    const smallText = new Map<string, { selector: string; font: number; kind: 'body' | 'tiny'; count: number }>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent || n.textContent.trim().length < 2) continue;
      const el = n.parentElement;
      if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || !visible(el)) continue;
      const font = parseFloat(getComputedStyle(el).fontSize);
      const inBody =
        !!el.closest('p, li, dd, blockquote') && !el.closest('nav, button, a, label, footer, [class*="eyebrow"]');
      let kind: 'body' | 'tiny' | null = null;
      if (font < 12) kind = 'tiny';
      else if (inBody && font < 16 && el.closest('p')) kind = 'body';
      if (!kind) continue;
      const selector = describe(el);
      const key = `${kind}|${selector}|${font}`;
      const entry = smallText.get(key);
      if (entry) entry.count++;
      else smallText.set(key, { selector, font, kind, count: 1 });
    }

    return {
      innerWidth: vw,
      scrollWidth: document.documentElement.scrollWidth,
      overflow: document.documentElement.scrollWidth > vw,
      offenders,
      smallTargets,
      unnamed: [...new Set(unnamed)],
      inputs,
      smallText: [...smallText.values()],
    };
  }, minTap);
}

for (const locale of LOCALES) {
  for (const route of ROUTES) {
    for (const width of WIDTHS) {
      const id = `${route.name}-${locale}-${width}`;

      test(id, async ({ page }) => {
        await page.setViewportSize({ width, height: VIEWPORT_HEIGHT(width) });

        const images: { url: string; bytes: number; w: string | null }[] = [];
        if (width === IMAGE_WIDTH) {
          page.on('response', async (res) => {
            if (res.request().resourceType() !== 'image') return;
            const bytes = await res
              .body()
              .then((b) => b.length)
              .catch(() => Number(res.headers()['content-length'] ?? 0));
            const url = res.url();
            images.push({ url, bytes, w: new URL(url).searchParams.get('w') });
          });
        }

        await page.goto(`/${locale}${route.path}`, { waitUntil: 'load' });
        await scrollThrough(page);
        await page.waitForLoadState('networkidle').catch(() => {});

        const metrics: Metrics & { id: string; images: typeof images; screenshot?: string } = {
          id,
          ...(await collect(page, MIN_TAP)),
          images,
        };

        mkdirSync(path.join(OUT, 'data'), { recursive: true });
        if (SCREENSHOTS) {
          // JPEG keeps a full 140-page run small; switch to .png when disk space allows.
          metrics.screenshot = `audit/${PHASE}/${id}.jpg`;
          // Scroll-timeline reveals sit at opacity 0 outside the viewport in a full-page capture;
          // reduced motion shows the finished layout instead (measurements above used normal motion).
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.waitForTimeout(300);
          await page.screenshot({
            path: path.join(OUT, `${id}.jpg`),
            type: 'jpeg',
            quality: 55,
            fullPage: true,
            animations: 'disabled',
          });
        }
        writeFileSync(path.join(OUT, 'data', `${id}.json`), JSON.stringify(metrics, null, 2));

        expect
          .soft(
            metrics.overflow,
            `scrollWidth ${metrics.scrollWidth} > innerWidth ${width}; sticking out: ${JSON.stringify(metrics.offenders)}`,
          )
          .toBe(false);
        expect
          .soft(
            metrics.smallTargets.filter((t) => !t.inline),
            'tap targets under 44x44',
          )
          .toEqual([]);
        expect.soft(metrics.inputs, 'form controls under 16px').toEqual([]);
        expect.soft(metrics.unnamed, 'links or buttons without an accessible name').toEqual([]);
        if (width === IMAGE_WIDTH) {
          const heavy = images.filter((i) => i.bytes > IMAGE_BUDGET_BYTES);
          expect.soft(heavy, `image responses over ${IMAGE_BUDGET_BYTES / 1024} KB`).toEqual([]);
        }
      });
    }
  }
}
