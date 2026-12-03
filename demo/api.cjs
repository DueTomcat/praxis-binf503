// Run the normal Express app against only this laptop's dedicated rehearsal database.
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, '.local-demo/settings.json'), 'utf8'));
const uri = require('./database.cjs').demoURI(config);
process.env.MONGODB_URI = uri;
process.env.JWT_SECRET = config.jwtSecret;
const mongoose = require('../backend/node_modules/mongoose');
const app = require('../backend/server');
(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  const server = app.listen(3000, '127.0.0.1', () => console.log('Demo API ready on loopback port 3000.'));
  const stop = () => server.close(async () => { await mongoose.disconnect(); process.exit(0); });
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
})().catch(() => { console.error('Demo API could not connect to its local database. See demo logs.'); process.exit(1); });
