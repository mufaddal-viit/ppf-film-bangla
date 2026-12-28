import { expect, test, type Page } from '@playwright/test';

/** Every test gets its own client IP, so the per-IP rate limit of one never affects another. */
const uniqueIp = () => `198.18.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`;

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': uniqueIp() });
});

async function openForm(page: Page, locale = 'en') {
  await page.goto(`/${locale}/contact`);
  await page.locator('.c-contact-form').scrollIntoViewIfNeeded();
  const form = page.locator('form.c-step-form');
  await expect(form).toBeVisible();
  return form;
}

const NAME = 'What is your name?';
const PHONE = 'What is your phone number?';

test('walks through name, phone and thanks with the keyboard', async ({ page }) => {
  const form = await openForm(page);
  await form.getByLabel(NAME).fill('Playwright Test');
  await page.keyboard.press('Enter');

  const phone = form.getByLabel(PHONE);
  await expect(phone).toBeFocused();
  await expect(phone).toHaveAttribute('type', 'tel');
  await page.keyboard.type('050 123 4567');
  await phone.press('Enter');

  await expect(page.getByRole('heading', { name: 'Thank you, Playwright Test' })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.c-step-thanks')).toBeFocused();
});

test('does not leave a step until its answer is valid', async ({ page }) => {
  const form = await openForm(page);
  await form.getByRole('button', { name: 'Continue' }).click();
  await expect(form.getByText('This field is required.')).toBeVisible();
  await expect(form.getByLabel(NAME)).toBeFocused();

  await form.getByLabel(NAME).fill('Sara');
  await expect(form.getByText('This field is required.')).toBeHidden();
  await page.keyboard.press('Enter');

  await form.getByLabel(PHONE).fill('123');
  await form.getByRole('button', { name: 'Call me back' }).click();
  await expect(form.getByText('Enter a valid phone number.')).toBeVisible();
  await expect(form.getByLabel(PHONE)).toBeFocused();
});

test('a double click neither skips a step nor sends twice', async ({ page }) => {
  let posts = 0;
  page.on('request', (request) => (posts += request.method() === 'POST' ? 1 : 0));
  const form = await openForm(page);
  await form.getByLabel(NAME).fill('Double Click');
  await form.getByRole('button', { name: 'Continue' }).dblclick();
  await expect(form.getByLabel(PHONE)).toBeFocused();
  await expect(form.getByRole('alert')).toHaveCount(0);

  await form.getByLabel(PHONE).fill('0501234567');
  await form.getByRole('button', { name: 'Call me back' }).dblclick();
  await expect(page.locator('.c-step-thanks')).toContainText('+971 50 123 4567');
  expect(posts).toBe(1);
});

test('back keeps both answers', async ({ page }) => {
  const form = await openForm(page);
  await form.getByLabel(NAME).fill('Sara');
  await page.keyboard.press('Enter');
  await form.getByLabel(PHONE).fill('0501234567');
  await form.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(form.getByLabel(NAME)).toBeFocused();
  await expect(form.getByLabel(NAME)).toHaveValue('Sara');
  await page.waitForTimeout(400); // past the double-click guard
  await page.keyboard.press('Enter');
  await expect(form.getByLabel(PHONE)).toHaveValue('0501234567');
});

test('recovers when the request never reaches the server', async ({ page }) => {
  const form = await openForm(page);
  await form.getByLabel(NAME).fill('Sara');
  await page.keyboard.press('Enter');
  await form.getByLabel(PHONE).fill('0501234567');
  await page.route('**/contact', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  await form.getByRole('button', { name: 'Call me back' }).click();
  await expect(form.getByRole('alert')).toContainText('Something went wrong');
  await expect(form.getByRole('button', { name: 'Call me back' })).toBeVisible();
});

test('limits submissions per IP', async ({ page }) => {
  // Each round reloads the page and submits; the sixth inside ten minutes is refused.
  test.setTimeout(90_000);
  for (let attempt = 1; attempt <= 6; attempt++) {
    const form = await openForm(page);
    await form.getByLabel(NAME).fill('Rate Limit');
    await page.keyboard.press('Enter');
    await form.getByLabel(PHONE).fill('0501234567');
    // Filled honeypot: counts against the limit but is never stored.
    await page.locator('input[name="extra_info"]').evaluate((el: HTMLInputElement) => (el.value = 'spam'));
    await form.getByRole('button', { name: 'Call me back' }).click();
    if (attempt <= 5) await expect(page.locator('.c-step-thanks')).toBeVisible();
    else await expect(form.getByRole('alert')).toContainText('Too many attempts');
  }
});

test('prompts for each answer, with no checkbox or step count', async ({ page }) => {
  const form = await openForm(page);
  await expect(form.getByPlaceholder('Enter your full name')).toBeVisible();
  await expect(form.getByText(/Step \d/)).toHaveCount(0);
  await form.getByLabel(NAME).fill('Sara');
  await page.keyboard.press('Enter');
  await expect(form.getByPlaceholder('e.g. 050 123 4567')).toBeVisible();
  await expect(form.getByRole('checkbox')).toHaveCount(0);
});

test('works in Arabic', async ({ page }) => {
  const form = await openForm(page, 'ar');
  await form.getByLabel('ما اسمك؟').fill('سارة');
  await page.keyboard.press('Enter');
  await expect(form.getByLabel('ما رقم هاتفك؟')).toBeFocused();
});

test('sends the product with an enquiry from a product page', async ({ page }) => {
  await page.goto('/en/services/apex-gloss-ppf');
  const form = page.locator('.c-product-enquiry form');
  await expect(form.getByText('Phantom Apex 8.5 mil PPF')).toBeVisible();
  await form.getByLabel(NAME).fill('Product Lead');
  await page.keyboard.press('Enter');
  await form.getByLabel(PHONE).fill('0501234567');
  const request = page.waitForRequest((r) => r.method() === 'POST' && r.url().includes('/services/'));
  await form.getByRole('button', { name: 'Get my quote' }).click();
  expect((await request).postData()).toContain('"service":"apex-gloss-ppf"');
  await expect(page.locator('.c-step-thanks')).toContainText('about Phantom Apex 8.5 mil PPF');
});

test('starts afresh on another product', async ({ page }) => {
  await page.goto('/en/services/apex-gloss-ppf');
  const form = page.locator('.c-product-enquiry form');
  await form.getByLabel(NAME).fill('Sara');
  await page.keyboard.press('Enter');
  const related = page.locator('.c-product-related-link').first();
  const name = await related.locator('.c-product-related-name').innerText();
  await related.click();
  await page.waitForURL((url) => !url.pathname.endsWith('apex-gloss-ppf'));
  await page.locator('.c-product-enquiry').scrollIntoViewIfNeeded();
  await expect(form.getByLabel(NAME)).toHaveValue('');
  await expect(form.locator('.c-step-product')).toContainText(new RegExp(name, 'i'));
});
