import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import mongoose from '../backend/node_modules/mongoose/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const evidence = path.join(root, 'qa', 'evidence');
const testUri = process.env.TEST_MONGODB_URI;
if (!testUri) throw new Error('Set TEST_MONGODB_URI to a test MongoDB replica set.');
const dbName = 'kustomize_ui_' + randomBytes(8).toString('hex');
const databaseURI = testUri.replace(/^(mongodb(?:\+srv)?:\/\/[^/?]+)(?:\/[^?]*)?(\?.*)?$/, (_, host, query) => host + '/' + dbName + (query || ''));
assert.ok(databaseURI.includes('/' + dbName));
const secret = randomBytes(32).toString('hex');
const api = 'http://127.0.0.1:3000';
const home = 'http://localhost:5173';
const children = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function start(folder, script, extra = {}) {
  const args = [process.env.npm_execpath, ...script];
  const child = spawn(process.execPath, args, { cwd: path.join(root, folder), stdio: 'inherit', detached: process.platform !== 'win32',
    env: { ...process.env, ...extra } });
  children.push(child);
  return child;
}
async function ready(url) {
  for (let n = 0; n < 70; n++) {
    if (await fetch(url).then(r => r.ok).catch(() => false)) return;
    await pause(400);
  }
  throw new Error('Server did not start at ' + url);
}
async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode) return;
  if (process.platform === 'win32') {
    await new Promise(resolve => spawn('taskkill', ['/PID', String(child.pid), '/T', '/F']).once('exit', resolve));
  } else {
    try { process.kill(-child.pid, 'SIGTERM'); } catch {}
  }
}
let browser;
try {
  for (const url of [api + '/api/health', home]) {
    if (await fetch(url).then(() => true).catch(() => false)) throw new Error('Stop the service already using ' + url);
  }
  start('backend', ['start'], { MONGODB_URI: databaseURI, JWT_SECRET: secret });
  start('frontend', ['run', 'dev', '--', '--strictPort']);
  await Promise.all([ready(api + '/api/health'), ready(home)]);
  const health = await fetch(api + '/api/health');
  assert.equal(await health.text(), '{"status":"ok"}');
  await mkdir(evidence, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  const customer = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await customer.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(home);
  assert.equal(await page.locator('#project-name').innerText(), 'Kustomize');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(evidence,'home-desktop.png'), fullPage: true });
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: path.join(evidence,'home-mobile.png'), fullPage: true });
  await page.setViewportSize({width:1440,height:960});
  await page.goto(home + '/orders');
  await page.waitForURL('**/login');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.getByLabel('Your name').fill('Maya Farid');
  await page.getByLabel('Email address').fill('maya@example.test');
  await page.getByLabel('Password', { exact: true }).fill('Studio-demo-2026');
  await page.screenshot({ path: path.join(evidence,'01-account.png') });
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/orders');
  await page.reload();
  await page.getByRole('button', { name: 'Sign out' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Public homepage, sign-up, protected redirect and persisted session passed in Chromium.');
} finally {
  try { await browser?.close(); } finally {
    await Promise.all(children.map(stop));
    await mongoose.connect(testUri, { dbName });
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
