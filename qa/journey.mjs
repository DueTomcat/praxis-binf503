import assert from 'node:assert/strict';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { benchDrawing } from './bench.mjs';

const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const tab = (page, name) => page.getByRole('navigation', { name: 'Order sections' }).getByRole('button', { name, exact: true }).click();
const saved = (page, text) => page.getByRole('status').filter({ hasText: text }).waitFor();

export async function runJourney({ browser, home, evidence, root, restart }) {
  const errors = [];
  async function newPage() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url); });
    return page;
  }
  async function shot(page, name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(evidence, name + '.png'), fullPage: true, animations: 'disabled' });
  }
  async function fits(page) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow');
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
    await customer.getByRole('link', {name:'Create an account'}).click();
    await customer.getByLabel('Your name').fill('Maya Farid');
    await customer.getByLabel('Email address').fill('maya@example.test');
    await customer.getByLabel('Password',{exact:true}).fill(password);
    await shot(customer,'01-account');
    await click(customer,'Create account');
    await customer.waitForURL('**/orders');
    await customer.reload();
    await click(customer,'Sign out');
    await customer.waitForURL('**/login');
    await customer.getByLabel('Email address').fill('maya@example.test');
    await customer.getByLabel('Password',{exact:true}).fill(password);
    await click(customer,'Sign in');
    await customer.getByRole('link',{name:'+ New order'}).click();
    await customer.getByRole('heading',{name:'No businesses have registered yet'}).waitFor();
    await maker.goto(home+'/register');
    await maker.getByRole('radio',{name:'Business'}).check();
    await maker.getByLabel('Your name').fill('Omar Sami');
    await maker.getByLabel('Business name').fill('Northline Studio');
    await maker.getByLabel('Email address').fill('northline@example.test');
    await maker.getByLabel('Password',{exact:true}).fill(password);
    await click(maker,'Create account');
    await maker.waitForURL('**/orders');
    await customer.reload();

    // Exercise draft editing and deletion through the customer interface.
    await customer.getByLabel('Order title').fill('First measurements');
    await customer.getByLabel('Business',{exact:true}).selectOption({label:'Northline Studio'});
    await click(customer,'Create draft');
    await click(customer,'Edit brief');
    await customer.getByLabel('Order title').fill('Revised measurements');
    await click(customer,'Save brief');
    await saved(customer,'Brief saved.');
    customer.once('dialog', d => d.accept());
    await click(customer,'Delete draft');
    await customer.waitForURL('**/orders');
    await customer.getByRole('link',{name:'+ New order'}).click();
    await customer.getByLabel('Order title').fill('Oak entry bench');
    await customer.getByLabel('Business',{exact:true}).selectOption({label:'Northline Studio'});
    await customer.getByLabel('Description').fill('A two-seat bench for a narrow entrance, with soft edges and visible timber grain.');
    for (const [i, [name, value]] of [['Finish','Natural oak'], ['Width','120 cm']].entries()) {
      await click(customer,'+ Add specification');
      await customer.getByLabel('Specification '+(i+1)+' name').fill(name);
      await customer.getByLabel('Specification '+(i+1)+' value').fill(value);
    }
    await click(customer,'Create draft');
    await customer.getByLabel('Reference image',{exact:true}).setInputFiles(path.join(root,'frontend/public/oak-bench.webp'));
    await click(customer,'Upload image');
    await saved(customer,'Reference added.');
    await customer.getByAltText('oak-bench.webp').waitFor();
    await click(customer,'Submit order');
    await saved(customer,'Order submitted');
    await shot(customer,'02-order-brief');
    const orderURL = customer.url().split('?')[0];
    await maker.reload();
    await maker.getByRole('link',{name:/Oak entry bench/}).click();
    await tab(maker,'Quotations');
    async function draftQuote(names, prices) {
      await click(maker,'New quotation');
      for (let i=0; i<names.length; i++) {
        if (i) await click(maker,'+ Add option');
        const group=maker.getByRole('group',{name:'Option '+(i+1),exact:true});
        await group.getByLabel('Option name').fill(names[i]);
        await group.getByLabel('Price (EGP)').fill(String(prices[i]));
        await group.getByLabel('Lead time (days)').fill(String(12+i*3));
      }
      await click(maker,'Save quotation draft');
      await saved(maker,'Quotation draft saved.');
    }
    await draftQuote(['Draft finish'],[5000]);
    await click(maker,'Edit draft');
    await maker.getByLabel('Price (EGP)').fill('5100');
    await click(maker,'Save quotation draft');
    await saved(maker,'Quotation draft saved.');
    maker.once('dialog',d=>d.accept());
    await click(maker,'Delete quotation');
    await saved(maker,'Quotation draft deleted.');
    await draftQuote(['Natural hardwax oil','Clear lacquer'],[6800,7450]);
    await click(maker,'Send quotation');
    await saved(maker,'Quotation sent');
    await customer.reload();
    await tab(customer,'Quotations');
    await customer.getByRole('radio',{name:/Natural hardwax oil/}).check();
    await shot(customer,'03-quotation');
    await click(customer,'Accept option');
    await saved(customer,'Quotation option accepted.');

    async function sendDesign(version) {
      await maker.reload();
      await tab(maker,'Designs');
      const drawing = await benchDrawing(version);
      await writeFile(path.join(evidence, drawing.name), drawing.buffer);
      await maker.getByLabel('New design preview').setInputFiles(drawing);
      await click(maker,'Upload image');
      await saved(maker,'Design version shared');
      await customer.reload();
      await tab(customer,'Designs');
      await customer.getByAltText('Design preview version '+version).waitFor();
    }
    await sendDesign(1);
    const canvas=customer.getByRole('button',{name:'Place a feedback pin'});
    const box=await canvas.boundingBox();
    await canvas.click({position:{x:Math.round(box.width*.16),y:Math.round(box.height*.39)}});
    await customer.getByLabel('Pin feedback').fill('Please soften the front edge here.');
    await click(customer,'Save pin');
    await saved(customer,'Feedback pinned.');
    await shot(customer,'04-design-feedback');
    await click(customer,'Request revision');
    await saved(customer,'Design revision requested.');
    await sendDesign(2);
    await click(customer,'Approve design');
    await saved(customer,'Design approved');
    await tab(customer,'Changes');
    await click(customer,'Request change');
    await customer.getByLabel('Reason for change').fill('Match the darker oak in the entrance.');
    await customer.getByLabel('Specification 1 value').fill('Smoked oak');
    await click(customer,'Send change request');
    await saved(customer,'Change sent');
    await maker.reload();
    await tab(maker,'Changes');
    await shot(maker,'06-specification-change');
    await click(maker,'Accept change');
    await saved(maker,'Brief revised');
    await tab(maker,'Production');
    assert.equal(await maker.getByRole('button',{name:'Start production'}).isDisabled(),true);
    await tab(maker,'Quotations');
    await draftQuote(['Smoked oak, soft edge'],[7100]);
    await click(maker,'Send quotation');
    await saved(maker,'Quotation sent');
    await customer.reload();
    await tab(customer,'Quotations');
    await click(customer,'Accept option');
    await saved(customer,'Quotation option accepted.');
    await sendDesign(3);
    await click(customer,'Approve design');
    await saved(customer,'Design approved');
    await maker.reload();
    await tab(maker,'Production');
    for (const name of ['Cut and assemble','Apply smoked finish','Final inspection']) {
      await maker.getByLabel('New step').fill(name);
      await click(maker,'Add step');
      await maker.getByText(name,{exact:true}).waitFor();
    }
    await click(maker,'Start production');
    await saved(maker,'Production started.');
    const names=['Cut and assemble','Apply smoked finish','Final inspection'];
    for (const [i,name] of names.entries()) {
      await maker.getByRole('checkbox',{name:'Complete '+name}).check();
      await maker.getByText((i+1)+' of 3 steps finished',{exact:true}).waitFor();
      if (i===0) await shot(maker,'05-production');
    }
    await click(maker,'Complete order');
    await saved(maker,'Order marked complete.');
    await restart();
    await customer.goto(orderURL);
    await tab(customer,'Production');
    await customer.getByText('3 of 3 steps finished',{exact:true}).waitFor();
    await customer.locator('p.completion').waitFor();
    await shot(customer,'07-completed-order');
    await customer.setViewportSize({width:390,height:844});
    await tab(customer,'Designs');
    await customer.getByAltText('Design preview version 3').waitFor();
    await fits(customer);
    await shot(customer,'08-mobile-workspace');
    assert.deepEqual(errors, []);
    console.log('PASS: all six use cases in two browser sessions, empty database, draft CRUD, API restart, desktop and mobile, no browser console errors.');
  } catch (error) {
    for (const [name,page] of [['customer',customer],['maker',maker]]) {
      console.error(name, page.url(), (await page.locator('main').innerText().catch(()=>'' )).slice(-2200));
      await shot(page, 'failure-'+name).catch(()=>{});
    }
    throw error;
  }
}
