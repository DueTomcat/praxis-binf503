const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const User = require('../models/User');
const { startTestApp } = require('./support');

test('public studio branding stays separate from private orders and maker invitations require customer confirmation', async () => {
  const app = await startTestApp();
  try {
    const register = (name, role) =>
      app.request(
        '/auth/register',
        'POST',
        { name, role, email: name + '@example.test', password: 'sample-pass' },
        null,
        201
      );
    const maker = await register('Maker', 'business');
    const other = await register('Other', 'business');
    const buyer = await register('Buyer', 'customer');
    const profile = '/studios/' + maker.user.id;
    assert.equal((await app.request('/studios')).length, 2);
    await app.request('/studios/' + buyer.user.id, 'GET', null, null, 404);
    await app.request('/studio', 'PATCH', {}, buyer.token, 403);
    await app.request('/studio', 'PATCH', { instagram: 'https://unrelated.example/' }, maker.token, 400);
    await app.request(
      '/studio',
      'PATCH',
      {
        businessName: 'Thread Studio',
        category: 'Textiles',
        location: 'Cairo',
        instagram: 'https://instagram.com/thread',
      },
      maker.token
    );
    const publicProfile = await app.request(profile);
    assert.equal(publicProfile.businessName, 'Thread Studio');
    assert.equal(publicProfile.studio.category, 'Textiles');
    for (const field of ['email', 'password', 'orderCode', 'name'])
      assert.equal(publicProfile[field], undefined);
    const photo = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#254292' } })
      .png()
      .toBuffer();
    const put = (kind, token, bytes = photo) =>
      fetch(app.url + '/api/studio/images/' + kind, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          'Content-Type': 'image/png',
          'X-Caption': 'Work in blue',
        },
        body: bytes,
      });
    assert.equal((await put('cover', buyer.token)).status, 403);
    assert.equal((await put('cover', maker.token, Buffer.from('invalid'))).status, 415);
    for (const kind of ['logo', 'cover', 'gallery']) assert.equal((await put(kind, maker.token)).status, 201);
    const studio = (await app.request(profile)).studio;
    const url = app.url + '/api' + profile + '/images/' + studio.gallery[0].image;
    assert.equal((await fetch(url)).headers.get('content-type'), 'image/webp');
    // A cover can also be a portfolio entry in the preconfigured demonstration.
    await User.updateOne({ _id: maker.user.id }, { $set: { 'studio.cover': studio.gallery[0].image } });
    assert.equal((await put('cover', maker.token)).status, 201);
    assert.equal((await fetch(url)).status, 200);
    await app.request('/studios/' + other.user.id + '/images/' + studio.logo, 'GET', null, null, 404);
    await app.request('/studio/images/gallery/' + studio.gallery[0].image, 'DELETE', null, other.token, 404);
    await app.request('/studio/images/gallery/' + studio.gallery[0].image, 'DELETE', null, maker.token);
    assert.equal((await fetch(url)).status, 404);
    assert.deepEqual(await app.request('/studio/customers', 'GET', null, maker.token), []);
    const title = 'Indigo embroidered hoodie';
    const create = (body, expected) =>
      app.request('/orders/from-business', 'POST', { title, ...body }, maker.token, expected);
    await create({ customer: buyer.user.id }, 400);
    const { code } = await app.request('/account/order-code', 'POST', {}, buyer.token);
    assert.equal((await app.request('/account/order-code', 'POST', {}, buyer.token)).code, code);
    const invitation = await create({ customerCode: code }, 201);
    const order = '/orders/' + invitation.id;
    assert.equal((await app.request(order, 'GET', null, maker.token)).order.status, 'draft');
    await app.request(order, 'GET', null, other.token, 404);
    await app.request(order + '/quotes', 'POST', {}, maker.token, 409);
    await app.request(order + '/submit', 'POST', {}, buyer.token);
    assert.equal((await app.request('/studio/customers', 'GET', null, maker.token))[0]._id, buyer.user.id);
    await create({ customer: buyer.user.id }, 201);
    await app.request(
      order + '/quotes',
      'POST',
      { send: true, options: [{ name: 'Custom piece', price: 850, estimatedDays: 5 }] },
      maker.token,
      201
    );
    assert.equal((await app.request(order, 'GET', null, buyer.token)).quotes[0].status, 'sent');
    await app.request(order + '/production/start', 'POST', { useDefaults: true }, maker.token, 409);
  } finally {
    await app.close();
  }
});
