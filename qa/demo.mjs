import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const credentials = JSON.parse(
  await readFile(path.join(root, '.local-demo', 'studio-accounts.json'), 'utf8')
);
const output = path.join(root, 'qa', 'evidence', 'studios');
const origin = 'http://127.0.0.1:5173';
const executablePath =
  process.env.CHROME_PATH ||
  (process.platform === 'win32'
    ? path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe')
    : undefined);
const browser = await chromium.launch({ executablePath, headless: true });
const errors = [];
await mkdir(output, { recursive: true });
async function pageFor(key) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(origin + '/login');
  await page.getByLabel('Email address').fill(credentials[key].email);
  await page.getByLabel('Password', { exact: true }).fill(credentials[key].password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL(key === 'maya' ? origin + '/' : origin + '/orders');
  return page;
}
async function capture(page, name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    for (const image of document.images) image.loading = 'eager';
    await Promise.all([...document.images].map((image) => image.decode()));
    window.scrollTo(0, 0);
  });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    name + ' fits the viewport'
  );
  await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true, animations: 'disabled' });
}
try {
  const customer = await pageFor('maya');
  assert.equal(await customer.locator('#project-name').innerText(), 'Kustomize');
  await customer.getByRole('heading', { name: 'Northline Studio' }).waitFor();
  assert.equal(await customer.locator('.discovery-card').count(), 3);
  await capture(customer, 'explore-desktop');
  await customer.getByRole('button', { name: 'Clothing', exact: true }).click();
  assert.equal(await customer.locator('.discovery-card').count(), 1);
  await customer.getByRole('heading', { name: 'Loop Threadworks' }).click();
  await customer.getByRole('link', { name: /Request a custom piece/ }).waitFor();
  await customer.getByRole('heading', { name: 'Selected work' }).waitFor();
  await capture(customer, 'studio-desktop');
  await customer.goto(origin + '/orders');
  await customer.getByRole('heading', { name: 'Sculpted oak entry bench' }).waitFor();
  assert.equal(await customer.locator('.order-widget').count(), 3);
  const active = customer.locator('.order-widget').filter({ hasText: 'Sculpted oak entry bench' });
  assert.equal(await active.locator('[aria-current="step"]').innerText(), 'Design');
  await customer.getByAltText('Botanical embroidered hoodie').waitFor();
  await capture(customer, 'orders-desktop');
  await active.getByRole('link', { name: 'Review design' }).click();
  await customer.getByRole('button', { name: 'Approve design' }).waitFor();
  await customer.getByAltText('Design preview version 1').waitFor();
  await capture(customer, 'review-desktop');
  await customer.setViewportSize({ width: 390, height: 844 });
  await capture(customer, 'review-mobile');
  await customer
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'My orders' })
    .click();
  await customer.getByRole('heading', { name: 'Anniversary espresso cups' }).waitFor();
  await capture(customer, 'orders-mobile');
  await customer
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'Explore' })
    .click();
  await customer.getByRole('heading', { name: 'Loop Threadworks' }).waitFor();
  await capture(customer, 'explore-mobile');
  const maker = await pageFor('northline');
  await maker.getByRole('heading', { name: /Needs attention/ }).waitFor();
  await maker.getByRole('link', { name: /Walnut bedside table/ }).waitFor();
  await capture(maker, 'queue-desktop');
  await maker.setViewportSize({ width: 390, height: 844 });
  await capture(maker, 'queue-mobile');
  assert.deepEqual(errors, []);
  console.log(
    'PASS: three branded studios, search filters, shareable profile, three distinct customer orders, current design, maker queue, desktop/mobile, zero console errors.'
  );
} finally {
  await browser.close();
}
