const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { randomBytes, timingSafeEqual } = require('node:crypto');
const root = path.resolve(__dirname, '..');
const runtime = path.join(root, '.local-demo');
const { uri, demoURI } = require('./database.cjs');
const children = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let stopping = false;
let control;
let preparing = false;
let activeConfig;
fs.mkdirSync(path.join(runtime, 'logs'), { recursive: true });
if (!fs.existsSync(path.join(runtime, '.gitignore'))) fs.writeFileSync(path.join(runtime, '.gitignore'), '*\n!.gitignore\n', { flag: 'wx' });
function findMongod(directory) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.name === 'mongod.exe') return filename;
    if (entry.isDirectory()) { const found = findMongod(filename); if (found) return found; }
  }
}
async function available(port) {
  await new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', () => reject(new Error('Port ' + port + ' is occupied. Stop the other service, then retry. No process was stopped.')));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}
function launch(name, executable, args, cwd, env = process.env) {
  const log = fs.openSync(path.join(runtime, 'logs', name + '.log'), 'a');
  const child = spawn(executable, args, { cwd, env, windowsHide: true, stdio: ['ignore', log, log] });
  fs.closeSync(log);
  children.push({ name, child });
  child.once('error', () => { console.error(name + ' could not start. Check .local-demo/logs.'); void stop(1); });
  child.once('exit', () => { if (!stopping) { console.error(name + ' stopped unexpectedly. Check .local-demo/logs.'); void stop(1); } });
  return child;
}
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  control?.close();
  for (const { name, child } of [...children].reverse()) {
    if (child.exitCode !== null || child.signalCode) continue;
    if (name === 'mongodb') {
      const { MongoClient } = require('../backend/node_modules/mongoose').mongo;
      const client = new MongoClient('mongodb://127.0.0.1:27027/?directConnection=true', { serverSelectionTimeoutMS: 1500 });
      try { await client.connect(); await client.db('admin').command({ shutdown: 1, force: true, timeoutSecs: 2 }); }
      catch { /* A successful shutdown closes its own connection. */ }
      finally { await client.close().catch(() => {}); }
    } else child.kill('SIGTERM');
    if (child.exitCode !== null || child.signalCode) continue;
    await Promise.race([new Promise(resolve => child.once('exit', resolve)), pause(5000)]);
    if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL');
  }
  console.log('Demo stopped. Database, accounts and orders are saved for next time.');
  process.exit(code);
}
async function ready(url) {
  for (let i = 0; i < 120; i++) {
    if (stopping) throw new Error('Startup stopped.');
    if (await fetch(url, { signal: AbortSignal.timeout(1000) }).then(r => r.ok).catch(() => false)) return;
    await pause(500);
  }
  throw new Error('A demo service did not become ready. Check .local-demo/logs.');
}
async function prepare(fresh = false) {
  if (preparing) throw new Error('A rehearsal is already being prepared.');
  preparing = true;
  try { await require('./seed.cjs').prepare({ fresh, config: activeConfig }); }
  finally { preparing = false; }
}
async function main() {
  const mongod = findMongod(path.join(runtime, 'mongodb'));
  if (!mongod) throw new Error('Portable MongoDB is missing. Run demo/setup.ps1 first.');
  for (const port of [3019, 27027, 3000, 5173]) await available(port);
  const configPath = path.join(runtime, 'settings.json');
  try {
    fs.writeFileSync(configPath, JSON.stringify({ uri, jwtSecret: randomBytes(48).toString('hex'), controlToken: randomBytes(32).toString('hex') }, null, 2), { flag: 'wx', mode: 0o600 });
  } catch (error) { if (error.code !== 'EEXIST') throw error; }
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  demoURI(config);
  if (!config.jwtSecret || !config.controlToken) throw new Error('Unexpected local demo settings. Existing settings were preserved.');
  activeConfig = config;
  control = http.createServer(async (req, res) => {
    const supplied = Buffer.from(req.headers.authorization || '');
    const expected = Buffer.from('Bearer ' + config.controlToken);
    if (req.method !== 'POST' || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) { res.writeHead(403).end(); return; }
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/stop') { res.end(JSON.stringify({ message: 'Stopping this demo; saved data will be kept.' })); setImmediate(() => stop()); }
    else if (req.url === '/prepare') {
      try { await prepare(true); res.end(JSON.stringify({ message: 'The three studios and their prepared orders have been restored.' })); }
      catch { res.writeHead(500).end(JSON.stringify({ error: 'Preparation failed; existing data was preserved. See logs.' })); }
    } else if (req.url === '/status') res.end(JSON.stringify({ message: 'This Kustomize demo is running.' }));
    else res.writeHead(404).end('{}');
  });
  await new Promise((resolve, reject) => { control.once('error', reject); control.listen(3019, '127.0.0.1', resolve); });
  fs.mkdirSync(path.join(runtime, 'db'), { recursive: true });
  console.log('Starting dedicated local MongoDB, API and frontend...');
  launch('mongodb', mongod, ['--dbpath', path.join(runtime, 'db'), '--port', '27027', '--bind_ip', '127.0.0.1', '--replSet', 'kustomizeDemo', '--oplogSize', '128', '--wiredTigerCacheSizeGB', '0.25', '--logpath', path.join(runtime, 'logs', 'mongodb-server.log'), '--logappend'], runtime);
  const { MongoClient } = require('../backend/node_modules/mongoose').mongo;
  const client = new MongoClient('mongodb://127.0.0.1:27027/?directConnection=true', { serverSelectionTimeoutMS: 1000 });
  let connected = false;
  for (let i = 0; i < 45; i++) { try { await client.connect(); connected = true; break; } catch { await pause(500); } }
  if (!connected) throw new Error('MongoDB did not start. Check its log.');
  try {
    const admin = client.db('admin');
    try { await admin.command({ replSetGetStatus: 1 }); }
    catch (error) {
      if (error.code !== 94) throw error;
      await admin.command({ replSetInitiate: { _id: 'kustomizeDemo', members: [{ _id: 0, host: 'localhost:27027' }] } });
    }
    let primary = false;
    for (let i = 0; i < 90; i++) {
      const hello = await admin.command({ hello: 1 });
      if (hello.isWritablePrimary && hello.setName === 'kustomizeDemo') { primary = true; break; }
      await pause(500);
    }
    if (!primary) throw new Error('The local replica set did not become ready.');
  } finally { await client.close(); }
  launch('api', process.execPath, [path.join(__dirname, 'api.cjs')], runtime);
  launch('frontend', process.execPath, [path.join(root, 'frontend/node_modules/vite/bin/vite.js'), '--configLoader', 'native', '--host', '127.0.0.1', '--port', '5173', '--strictPort'], path.join(root, 'frontend'));
  await Promise.all([ready('http://127.0.0.1:3000/api/health'), ready('http://127.0.0.1:5173')]);
  await prepare();
  console.log('\nKustomize is ready: http://127.0.0.1:5173');
  console.log('Accounts: .local-demo/DEMO-ACCOUNTS.txt');
  console.log('Current orders: .local-demo/CURRENT-REHEARSAL.txt');
  console.log('Use Chrome for customer and Edge (or Incognito) for business. Refresh after switching accounts.');
  console.log('Keep this window open. Ctrl+C or STOP-DEMO.cmd stops only this demo and keeps all data.');
  if (!process.argv.includes('--no-open')) spawn('explorer.exe', ['http://127.0.0.1:5173/login'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {});
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
main().catch(error => { console.error(error.message); void stop(1); });
