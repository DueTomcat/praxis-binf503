const fs = require('node:fs');
const path = require('node:path');
const runtime = path.resolve(__dirname, '../.local-demo');
(async () => {
  const config = JSON.parse(fs.readFileSync(path.join(runtime, 'settings.json'), 'utf8'));
  const action = process.argv[2];
  if (!['stop', 'prepare', 'status'].includes(action)) throw new Error('Unknown demo action.');
  const response = await fetch('http://127.0.0.1:3019/' + action, {
    method: 'POST', headers: { Authorization: 'Bearer ' + config.controlToken },
    signal: AbortSignal.timeout(action === 'prepare' ? 120000 : 10000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Demo command failed.');
  console.log(result.message);
})().catch(() => { console.error('Could not contact this demo. Start START-DEMO.cmd first, or check .local-demo/logs.'); process.exitCode = 1; });
