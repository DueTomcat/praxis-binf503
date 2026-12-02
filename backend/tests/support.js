const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');
const app = require('../server');

async function startTestApp() {
  const uri = process.env.TEST_MONGODB_URI;
  if (!uri) throw new Error('Set TEST_MONGODB_URI to a test MongoDB replica set.');
  const dbName = 'kustomize_test_' + randomBytes(8).toString('hex');
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  await mongoose.connect(uri, { dbName });
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  async function request(path, method = 'GET', body, token, expected = 200, extraHeaders = {}) {
    const headers = { ...extraHeaders };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(url + '/api' + path, {
      method, headers, body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    assert.equal(response.status, expected, method + ' ' + path + ': ' + text.slice(0,320));
    return text ? JSON.parse(text) : null;
  }
  return {
    url, request,
    async close() {
      await new Promise(resolve => server.close(resolve));
      if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    },
  };
}

module.exports = { startTestApp };
