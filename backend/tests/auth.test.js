const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const { startTestApp } = require('./support');

let app;
before(async () => { app = await startTestApp(); });
after(async () => { await app?.close(); });

test('Milestone 1 and 2 against an empty database', async () => {
  const health = await fetch(app.url + '/api/health');
  assert.equal(health.status, 200);
  assert.equal(await health.text(), '{"status":"ok"}');
  assert.equal(await User.countDocuments(), 0);
  const account = { name: 'Sara', email: 'Sara@example.test', password: 'sample-pass' };
  const registered = await app.request('/auth/register', 'POST', account, null, 201);
  assert.ok(registered.token);
  assert.equal(registered.user.role, 'customer');
  assert.equal(registered.user.password, undefined);
  const stored = await User.findOne({ email: 'sara@example.test' }).select('+password');
  assert.equal(User.modelName, 'User');
  assert.ok(await bcrypt.compare(account.password, stored.password));
  const signedIn = await app.request('/auth/login', 'POST', account);
  const me = await app.request('/auth/me', 'GET', null, signedIn.token);
  assert.equal(me.user.id, stored.id);
  await app.request('/auth/login', 'POST', { ...account, password: 'incorrect' }, null, 401);
  await app.request('/auth/register', 'POST', account, null, 409);
  await app.request('/auth/me', 'GET', null, null, 401);
});
