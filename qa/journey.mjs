import assert from 'node:assert/strict';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { benchDrawing } from './bench.mjs';

const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
async function tab(page, name) {
  const nav = page.getByRole('navigation', { name: 'Order sections' });
  if (!(await nav.isVisible())) await page.getByText('Order details and history', { exact: true }).click();
  await nav.getByRole('button', { name, exact: true }).click();
}
const saved = (page, text) => page.getByRole('status').filter({ hasText: text }).waitFor();

export async function runJourney({ browser, home, evidence, root, restart }) {
  const errors = [];
  async function newPage() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url);
    });
    return page;
  }
  async function shot(page, name) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: path.join(evidence, name + '.png'),
      fullPage: true,
      animations: 'disabled',
    });
  }
  async function fits(page) {
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'No horizontal page overflow'
    );
  }
  const customer = await newPage();
  const maker = await newPage();
  const password = randomBytes(18).toString('hex');
  try {
    await customer.goto(home);
    assert.equal(await customer.locator('#project-name').innerText(), 'Kustomize');
    await shot(customer, 'home-desktop');
    await customer.setViewportSize({ width: 390, height: 844 });
    await fits(customer);
    await shot(customer, 'home-mobile');
    await customer.setViewportSize({ width: 1440, height: 960 });
    await customer.goto(home + '/orders');
    await customer.waitForURL('**/login');
    await customer.getByRole('link', { name: 'Create an account' }).click();
    await customer.getByLabel('Your name').fill('Maya Farid');
    await customer.getByLabel('Email address').fill('maya@example.test');
    await customer.getByLabel('Password', { exact: true }).fill(password);
    await shot(customer, '01-account');
    await click(customer, 'Create account');
    await customer.waitForURL('**/orders');
    await customer.reload();
    await customer
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Profile' })
      .click();
    await click(customer, 'Sign out');
    await customer.waitForURL('**/login');
    await customer.getByLabel('Email address').fill('maya@example.test');
    await customer.getByLabel('Password', { exact: true }).fill(password);
    await click(customer, 'Sign in');
    await customer.getByRole('heading', { name: 'No studios yet' }).waitFor();
    await maker.goto(home + '/register');
    await maker.getByRole('radio', { name: 'Business' }).check();
    await maker.getByLabel('Your name').fill('Omar Sami');
    await maker.getByLabel('Business name').fill('Northline Studio');
    await maker.getByLabel('Email address').fill('northline@example.test');
    await maker.getByLabel('Password', { exact: true }).fill(password);
    await click(maker, 'Create account');
    await maker.waitForURL('**/orders');
    await maker
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Studio profile' })
      .click();
    await maker.getByLabel('Category', { exact: true }).fill('Furniture');
    await maker.getByLabel(/Location/).fill('Maadi, Cairo');
    await maker.getByLabel('About your studio').fill('Custom furniture in oak and walnut.');
    await maker.getByText('Social links', { exact: true }).click();
    await maker.getByLabel('Instagram').fill('https://www.instagram.com/example');
    await click(maker, 'Save studio details');
    await saved(maker, 'Studio details saved.');
    const reference = path.join(root, 'frontend/public/oak-bench.webp');
    for (const field of ['Studio logo', 'Cover image', 'Add portfolio photo']) {
      if (field === 'Add portfolio photo') await maker.getByLabel(/Photo caption/).fill('Sculpted bench');
      const upload = maker.waitForResponse(
        (r) => r.url().includes('/api/studio/images/') && r.request().method() === 'POST'
      );
      await maker.getByLabel(field, { exact: true }).setInputFiles(reference);
      assert.equal((await upload).status(), 201);
      await saved(maker, 'Studio photo saved.');
    }
    await maker.getByRole('link', { name: /View public studio/ }).click();
    await maker.getByRole('heading', { name: 'Northline Studio' }).waitFor();
    const studioURL = maker.url();
    const visitor = await newPage();
    await visitor.goto(studioURL);
    await visitor.getByRole('heading', { name: 'Northline Studio' }).waitFor();
    await visitor.getByRole('link', { name: /Request a custom piece/ }).click();
    await visitor.waitForURL('**/login');
    await visitor.getByRole('link', { name: 'Create an account' }).click();
    await visitor.getByLabel('Your name').fill('Leila');
    await visitor.getByLabel('Email address').fill('leila@example.test');
    await visitor.getByLabel('Password', { exact: true }).fill(password);
    await click(visitor, 'Create account');
    await visitor.getByRole('heading', { name: 'Request a custom piece' }).waitFor();
    assert.equal(new URL(visitor.url()).searchParams.get('studio'), new URL(studioURL).pathname.split('/').pop());
    await visitor.context().close();
    await customer.goto(home);
    await customer.getByLabel('Search studios').fill('Maadi');
    await customer.getByRole('heading', { name: 'Northline Studio' }).click();
    assert.equal(customer.url(), studioURL);
    await customer.getByText('Sculpted bench', { exact: true }).waitFor();
    async function beginRequest() {
      await customer.goto(studioURL);
      await customer.getByRole('link', { name: /Request a custom piece/ }).click();
      assert.equal(await customer.getByLabel('Business', { exact: true }).count(), 0);
    }
    await beginRequest();
    await customer.getByLabel('What would you like made?').fill('First measurements');
    await click(customer, 'Save draft');
    await click(customer, 'Edit brief');
    await customer.getByLabel('What would you like made?').fill('Revised measurements');
    await click(customer, 'Save brief');
    await saved(customer, 'Brief saved.');
    customer.once('dialog', (d) => d.accept());
    await click(customer, 'Delete draft');
    await customer.waitForURL('**/orders');
    await beginRequest();
    await customer.getByLabel('What would you like made?').fill('Oak entry bench');
    await customer
      .getByLabel(/Details.*Optional/)
      .fill('A two-seat bench for a narrow entrance, with soft edges and visible timber grain.');
    await customer.getByLabel(/Reference images/).setInputFiles(reference);
    await customer.getByText('Quantity and specifications', { exact: true }).click();
    for (const [i, [name, value]] of [
      ['Finish', 'Natural oak'],
      ['Width', '120 cm'],
    ].entries()) {
      await click(customer, '+ Add specification');
      await customer.getByLabel('Specification ' + (i + 1) + ' name').fill(name);
      await customer.getByLabel('Specification ' + (i + 1) + ' value').fill(value);
    }
    await click(customer, 'Send request');
    await customer.getByRole('heading', { name: 'Oak entry bench' }).waitFor();
    const orderURL = customer.url().split('?')[0];
    await tab(customer, 'Brief');
    await customer.getByAltText('oak-bench.webp').waitFor();
    await shot(customer, '02-order-brief');
    await maker.goto(home + '/orders');
    await maker.getByRole('link', { name: /Oak entry bench/ }).click();
    await tab(maker, 'Quotations');
    async function fillQuote(names, prices) {
      for (let i = 1; i < names.length; i++) await click(maker, '+ Add option');
      for (let i = 0; i < names.length; i++) {
        const group = maker.getByRole('group', {
          name: names.length > 1 ? 'Option ' + (i + 1) : 'Price and timing',
          exact: true,
        });
        if (names.length > 1) await group.getByLabel('Option name').fill(names[i]);
        await group.getByLabel('Price (EGP)').fill(String(prices[i]));
        await group.getByLabel('Lead time (days)').fill(String(12 + i * 3));
      }
    }
    async function draftQuote(names, prices) {
      await fillQuote(names, prices);
      await click(maker, 'Save quotation draft');
      await saved(maker, 'Quotation draft saved.');
    }
    await draftQuote(['Draft finish'], [5000]);
    await click(maker, 'Edit draft');
    await maker.getByLabel('Price (EGP)').fill('5100');
    await click(maker, 'Save quotation draft');
    await saved(maker, 'Quotation draft saved.');
    maker.once('dialog', (d) => d.accept());
    await click(maker, 'Delete quotation');
    await saved(maker, 'Quotation draft deleted.');
    await draftQuote(['Natural hardwax oil', 'Clear lacquer'], [6800, 7450]);
    await click(maker, 'Send quotation');
    await saved(maker, 'Quotation sent');
    await customer.reload();
    await tab(customer, 'Quotations');
    await customer.getByRole('radio', { name: /Natural hardwax oil/ }).check();
    await shot(customer, '03-quotation');
    await click(customer, 'Accept option');
    await saved(customer, 'Quotation option accepted.');

    async function sendDesign(version) {
      await maker.reload();
      await tab(maker, 'Designs');
      const drawing = await benchDrawing(version);
      await writeFile(path.join(evidence, drawing.name), drawing.buffer);
      await maker.getByLabel('New design preview').setInputFiles(drawing);
      await click(maker, 'Upload image');
      await saved(maker, 'Design version shared');
      await customer.reload();
      await tab(customer, 'Designs');
      await customer.getByAltText('Design preview version ' + version).waitFor();
    }
    await sendDesign(1);
    const canvas = customer.getByRole('button', { name: 'Place a feedback pin' });
    const box = await canvas.boundingBox();
    await canvas.click({ position: { x: Math.round(box.width * 0.16), y: Math.round(box.height * 0.39) } });
    await customer.getByLabel('Pin feedback').fill('Please soften the front edge here.');
    await shot(customer, '04-design-feedback');
    await click(customer, 'Send revision request');
    await saved(customer, 'Design revision requested.');
    await sendDesign(2);
    await click(customer, 'Approve design');
    await saved(customer, 'Design approved');
    await tab(customer, 'Changes');
    await click(customer, 'Request change');
    await customer.getByLabel('Reason for change').fill('Match the darker oak in the entrance.');
    await customer.getByLabel('Specification 1 value').fill('Smoked oak');
    await click(customer, 'Send change request');
    await saved(customer, 'Change sent');
    await maker.reload();
    await tab(maker, 'Changes');
    await shot(maker, '06-specification-change');
    await click(maker, 'Accept change');
    await saved(maker, 'Brief revised');
    await customer.goto(home + '/orders');
    const widget = customer.locator('.order-widget').filter({ hasText: 'Oak entry bench' });
    await widget.getByText('Waiting for a revised quotation').waitFor();
    assert.equal(await widget.locator('[aria-current="step"]').innerText(), 'Quotation');
    await widget.getByRole('link', { name: 'View request' }).click();
    await tab(maker, 'Production');
    assert.equal(await maker.getByRole('button', { name: 'Start production' }).isDisabled(), true);
    await tab(maker, 'Quotations');
    await fillQuote(['Smoked oak, soft edge'], [7100]);
    await click(maker, 'Send quotation');
    await saved(maker, 'Quotation sent');
    await customer.reload();
    await tab(customer, 'Quotations');
    await click(customer, 'Accept quotation');
    await saved(customer, 'Quotation option accepted.');
    await sendDesign(3);
    await click(customer, 'Approve design');
    await saved(customer, 'Design approved');
    await maker.reload();
    await tab(maker, 'Production');
    await maker.getByText('Customize making steps', { exact: true }).click();
    for (const name of ['Cut and assemble', 'Apply smoked finish', 'Final inspection']) {
      await maker.getByLabel('New step').fill(name);
      await click(maker, 'Add step');
      await maker.getByText(name, { exact: true }).waitFor();
    }
    await click(maker, 'Start production');
    await saved(maker, 'Production started.');
    const names = ['Cut and assemble', 'Apply smoked finish', 'Final inspection'];
    for (const [i, name] of names.entries()) {
      await maker.getByRole('checkbox', { name: 'Complete ' + name }).check();
      await maker.getByText(i + 1 + ' of 3 steps finished', { exact: true }).waitFor();
      if (i === 0) await shot(maker, '05-production');
    }
    await click(maker, 'Complete order');
    await saved(maker, 'Order marked complete.');
    await restart();
    await customer.goto(orderURL);
    await tab(customer, 'Production');
    await customer.getByText('3 of 3 steps finished', { exact: true }).waitFor();
    await customer.locator('p.completion').waitFor();
    await shot(customer, '07-completed-order');
    await customer.setViewportSize({ width: 390, height: 844 });
    await tab(customer, 'Designs');
    await customer.getByAltText('Design preview version 3').waitFor();
    await fits(customer);
    await shot(customer, '08-mobile-workspace');
    await customer.goto(home + '/profile');
    await customer.getByText('Receive a request from a maker', { exact: true }).click();
    await click(customer, 'Show my code');
    const invitationCode = await customer.getByLabel('Your invitation code').inputValue();
    await maker.goto(home + '/orders');
    await maker.getByRole('link', { name: /Start a request/ }).click();
    await maker.getByLabel('Returning customer').selectOption('');
    await maker.getByLabel(/Customer invitation code/).fill(invitationCode);
    await maker.getByLabel('What would you like made?').fill('Matching walnut shelf');
    await click(maker, 'Send to customer');
    await maker.getByRole('heading', { name: 'Matching walnut shelf' }).waitFor();
    await customer.goto(home + '/orders');
    await customer.getByRole('heading', { name: 'Matching walnut shelf' }).getByRole('link').click();
    await click(customer, 'Confirm request');
    await saved(customer, 'Order submitted');
    assert.deepEqual(errors, []);
    console.log(
      'PASS: all six use cases in two browser sessions, empty database, draft CRUD, API restart, desktop and mobile, no browser console errors.'
    );
  } catch (error) {
    for (const [name, page] of [
      ['customer', customer],
      ['maker', maker],
    ]) {
      console.error(
        name,
        page.url(),
        (
          await page
            .locator('main')
            .innerText()
            .catch(() => '')
        ).slice(-2200)
      );
      await shot(page, 'failure-' + name).catch(() => {});
    }
    throw error;
  }
}
