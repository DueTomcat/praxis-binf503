const { existsSync } = require('node:fs');
const { loadEnvFile } = require('node:process');
const express = require('express');
const mongoose = require('mongoose');
const connectDB = require('./db');
const orderRouter = require('./routes/orderRoutes');
const healthRouter = require('./routes/healthRoutes');
const authRouter = require('./routes/authRoutes');
const { handleError } = require('./middleware/errors');

if (existsSync('.env')) loadEnvFile('.env');
const app = express();
app.disable('x-powered-by');
app.use('/api', healthRouter);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!process.env.JWT_SECRET || mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'The workspace is unavailable. Check the database and server configuration.' });
  }
  next();
});
app.use(express.json({ limit: '64kb' }));
app.use('/api/auth', authRouter);
app.use('/api', require('./routes/studioRoutes'));
app.use('/api', orderRouter);
app.use('/api', (req, res) => res.status(404).json({ error: 'Page not found.' }));
app.use(handleError);

async function start() {
  if (process.env.MONGODB_URI) {
    await connectDB(process.env.MONGODB_URI);
    await Promise.all(Object.values(mongoose.models).map(model => model.init()));
  }
  const port = Number(process.env.KUSTOMIZE_API_PORT || 3000);
  app.listen(port, () => console.log('Kustomize API listening on http://localhost:' + port));
}

if (require.main === module) {
  start().catch(() => {
    console.error('Cannot start Kustomize. Check MONGODB_URI and access to the database.');
    process.exit(1);
  });
}

module.exports = app;
