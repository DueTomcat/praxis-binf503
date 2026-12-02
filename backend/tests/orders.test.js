const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const File = require('../models/File');
const { startTestApp } = require('./support');

let app, customer, business, outsider, image;
const register = (name, role) => app.request('/auth/register', 'POST', { name, email: name + '@example.test', password: 'sample-pass', role }, null, 201);
before(async () => {
  app = await startTestApp();
  customer = await register('Maya', 'customer');
  business = await register('Atelier', 'business');
  outsider = await register('Outside', 'customer');
  image = await sharp({ create: { width: 100, height: 60, channels: 3, background: '#a09882' } }).png().toBuffer();
});
after(async () => { await app?.close(); });

function call(who, method, path, body, status = 200, headers) {
  return app.request(path, method, body, who?.token, status, headers);
}
async function upload(who, path, data = image, type = 'image/png', status = 201) {
  const result = await fetch(app.url + '/api' + path, { method: 'POST',
    headers: { Authorization: 'Bearer ' + who.token, 'Content-Type': type, 'X-File-Name': 'bench.png' }, body: data });
  const value = await result.json();
  assert.equal(result.status, status, JSON.stringify(value));
  return value;
}

test('two-account order journey, permissions, revision history and completion', async () => {
  const get = (p, who = customer) => call(who, 'GET', p);
  assert.deepEqual(await get('/orders'), []);
  const businesses = await get('/businesses');
  assert.equal(businesses.length, 1);
  assert.equal(businesses[0].email, undefined);
  const brief = { title: 'Entry bench', quantity: 1, business: business.user.id, specifications: [{ name: 'Finish', value: 'Natural oak' }] };
  await call(business, 'POST', '/orders', brief, 403);
  const key = { 'Idempotency-Key': 'repeat-request-1234' };
  const draft = await call(customer, 'POST', '/orders', brief, 201, key);
  assert.equal((await call(customer, 'POST', '/orders', brief, 200, key)).id, draft.id);
  const first = '/orders/' + draft.id;
  await call(customer, 'PATCH', first, { ...brief, quantity: 2 });
  await upload(customer, first + '/references');
  const file = (await get(first)).order.referenceFiles[0]._id;
  await call(outsider, 'GET', first + '/files/' + file, null, 404);
  await call(customer, 'DELETE', first + '/references/' + file, null, 204);
  await upload(customer, first + '/references');
  await call(customer, 'DELETE', first, null, 204);
  assert.equal(await File.countDocuments({ order: draft.id }), 0);
  const order = await call(customer, 'POST', '/orders', brief, 201);
  const p = '/orders/' + order.id;
  const work = (who, verb, suffix, body, status, headers) => call(who, verb, p + suffix, body, status, headers);
  await call(business, 'GET', p, null, 404);
  await call(null, 'GET', p, null, 401);
  await upload(customer, p + '/references', Buffer.from('ordinary text'), 'text/plain', 415);
  await upload(customer, p + '/references', Buffer.from('ordinary text'), 'image/png', 415);
  await upload(customer, p + '/references', Buffer.alloc(3 * 1024 * 1024 + 1), 'image/png', 413);
  await upload(customer, p + '/references');
  await work(customer, 'POST', '/submit', null, 409, { 'If-Match': '0' });
  await work(customer, 'POST', '/submit');
  await work(customer, 'POST', '/submit', null, 409);
  await work(customer, 'DELETE', '', null, 409);
  await work(outsider, 'GET', '', null, 404);
  const otherBiz = await register('OtherStudio', 'business');
  await work(otherBiz, 'GET', '', null, 404);
  await work(otherBiz, 'POST', '/production/start', null, 404);
  assert.equal((await get('/orders', business)).length, 1);
  let detail = await get(p, business);
  const ref = detail.order.referenceFiles[0]._id;
  const actual = await fetch(app.url + '/api' + p + '/files/' + ref, { headers: { Authorization: 'Bearer ' + business.token } });
  assert.equal(actual.headers.get('content-type'), 'image/webp');
  assert.equal((await sharp(Buffer.from(await actual.arrayBuffer())).metadata()).format, 'webp');
  await work(business, 'POST', '/production/start', null, 409);
  const option = { name: 'Oak, oiled', price: 6800, estimatedDays: 14 };
  const options = { options: [option, { ...option, name: 'Oak, lacquered', price: 7450 }] };
  await work(customer, 'POST', '/quotes', options, 403);
  let q = (await work(business, 'POST', '/quotes', options, 201)).id;
  assert.equal((await get(p)).quotes.length, 0);
  await work(business, 'PATCH', '/quotes/' + q, { options: [option] });
  await work(business, 'DELETE', '/quotes/' + q, null, 204);
  async function sendQuote() {
    const result = await work(business, 'POST', '/quotes', options, 201);
    await work(business, 'POST', '/quotes/' + result.id + '/send');
    return '/quotes/' + result.id;
  }
  q = await sendQuote();
  await work(customer, 'POST', q + '/decision', { decision: 'reject' });
  q = await sendQuote();
  await work(business, 'DELETE', q, null, 409);
  await work(customer, 'POST', q + '/decision', { decision: 'accept', selectedOption: 1 });
  await work(customer, 'POST', q + '/decision', { decision: 'accept', selectedOption: 0 }, 409);
  await work(business, 'POST', '/production/start', null, 409);
  let v = (await upload(business, p + '/designs')).id;
  await work(customer, 'POST', '/designs/' + v + '/pins', { text: 'Round this edge', x: 0.4, y: 0.72 }, 201);
  await work(customer, 'POST', '/designs/' + v + '/decision', { decision: 'revise' });
  await work(customer, 'POST', '/designs/' + v + '/decision', { decision: 'approve' }, 409);
  const v2 = (await upload(business, p + '/designs')).id;
  await work(customer, 'POST', '/designs/' + v2 + '/decision', { decision: 'approve' });
  await work(business, 'POST', '/production/steps', { name: 'Cut the oak' }, 201);
  const change = { reason: 'Match the entry cabinet', specifications: [{ name: 'Finish', value: 'Smoked oak' }] };
  let changeId = (await work(customer, 'POST', '/changes', change, 201)).id;
  await work(business, 'POST', '/production/start', null, 409);
  await work(business, 'POST', '/changes/' + changeId + '/decision', { decision: 'reject' });
  assert.equal((await get(p)).order.status, 'ready');
  changeId = (await work(customer, 'POST', '/changes', change, 201)).id;
  await work(business, 'POST', '/changes/' + changeId + '/decision', { decision: 'accept' });
  detail = await get(p);
  assert.equal(detail.order.revision, 2);
  assert.equal(detail.order.approvedDesign, null);
  assert.equal(detail.order.acceptedQuote, null);
  assert.equal(detail.order.specifications[0].value, 'Smoked oak');
  assert.equal(detail.changes[0].previousSpecifications[0].value, 'Natural oak');
  assert.equal(detail.designs[1].comments.length, 1);
  assert.equal(detail.quotes.find(item => item.status === 'accepted').selectedOption, 1);
  await work(business, 'POST', '/production/start', null, 409);
  await work(customer, 'POST', '/designs/' + v2 + '/decision', { decision: 'approve' }, 409);
  q = await sendQuote();
  await work(customer, 'POST', q + '/decision', { decision: 'accept', selectedOption: 0 });
  v = (await upload(business, p + '/designs')).id;
  await work(customer, 'POST', '/designs/' + v + '/decision', { decision: 'approve' });
  await work(business, 'POST', '/production/start');
  await work(customer, 'POST', '/changes', change, 409);
  await work(business, 'POST', '/production/complete', null, 409);
  const step = detail.order.productionSteps[0]._id;
  await work(business, 'PATCH', '/production/steps/' + step, { completed: true });
  await work(business, 'POST', '/production/complete');
  assert.equal((await get(p)).order.status, 'completed');
  await work(business, 'PATCH', '/production/steps/' + step, { completed: false }, 409);
});

test('concurrent draft submissions cannot create two active quotations', async () => {
  const { id } = await call(customer, 'POST', '/orders', { title: 'Side table', business: business.user.id }, 201);
  const root = '/orders/' + id;
  await call(customer, 'POST', root + '/submit');
  const make = () => fetch(app.url + '/api' + root + '/quotes', { method: 'POST',
    headers: { Authorization: 'Bearer ' + business.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ options: [{ name: 'Walnut', price: 1200, estimatedDays: 4 }] }) });
  const replies = await Promise.all([make(), make()]);
  assert.deepEqual(replies.map(r => r.status).sort(), [201, 409]);
  assert.equal((await call(business, 'GET', root)).quotes.length, 1);
});
