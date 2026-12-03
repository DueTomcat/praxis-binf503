import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { runJourney } from './journey.mjs';
import { createRequire } from 'node:module';
const fromBackend = createRequire(new URL('../backend/package.json', import.meta.url));
const mongoose = fromBackend('mongoose');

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
let ownEnvFile = false;
const envPath = path.join(root, 'backend', '.env');
try {
  for (const url of [api + '/api/health', home]) {
    if (await fetch(url).then(() => true).catch(() => false)) throw new Error('Stop the service already using ' + url);
  }
  const example = await readFile(path.join(root, 'backend', '.env.example'), 'utf8');
  assert.deepEqual(example.trim().split(/\r?\n/).sort(), ['JWT_SECRET=', 'MONGODB_URI=']);
  const contents = 'MONGODB_URI=' + databaseURI + '\nJWT_SECRET=' + secret + '\n';
  try {
    await writeFile(envPath, contents, { flag: 'wx', mode: 0o600 });
    ownEnvFile = true;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  // In a fresh checkout the normal start command reads the grading values from .env.
  const settings = ownEnvFile ? { MONGODB_URI: undefined, JWT_SECRET: undefined } : { MONGODB_URI: databaseURI, JWT_SECRET: secret };
  let backend = start('backend', ['start'], settings);
  start('frontend', ['run', 'dev']);
  await Promise.all([ready(api + '/api/health'), ready(home)]);
  const health = await fetch(api + '/api/health');
  assert.equal(health.status, 200);
  assert.equal(await health.text(), '{"status":"ok"}');
  await mkdir(evidence, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined });
  async function restart() {
    await stop(backend);
    for (let i = 0; i < 60; i++) {
      if (!await fetch(api + '/api/health').then(() => true).catch(() => false)) break;
      await pause(100);
    }
    backend = start('backend', ['start'], settings);
    await ready(api + '/api/health');
  }
  await runJourney({ browser, home, evidence, root, restart });
} finally {
  try { await browser?.close(); } finally {
    await Promise.all(children.map(stop));
    if (ownEnvFile) await unlink(envPath);
    await mongoose.connect(testUri, { dbName });
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
