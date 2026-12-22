import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEmailRouter } from './server/email.js';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(rootDir, 'dist');
const indexFile = path.join(distDir, 'index.html');

export function buildRuntimeConfig(env = process.env) {
  const config = {};
  const publicVariables = [
    'VITE_NEON_AUTH_URL',
    'VITE_NEON_DATA_API_URL',
    'VITE_NEON_EVIDENCE_API_URL',
    'VITE_NEON_ENABLE_LIVE',
  ];

  for (const name of publicVariables) {
    const value = env[name];
    if (typeof value === 'string' && value.trim() !== '') {
      config[name] = name === 'VITE_NEON_ENABLE_LIVE'
        ? (value.trim().toLowerCase() === 'true' ? 'true' : 'false')
        : value.trim();
    }
  }

  return config;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/healthz', (_req, res) => {
    if (!fs.existsSync(indexFile)) {
      return res.status(503).json({ status: 'not_ready', reason: 'production_build_missing' });
    }
    return res.status(200).json({ status: 'ok' });
  });

  app.get('/runtime-config.js', (_req, res) => {
    const config = JSON.stringify(buildRuntimeConfig())
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');

    res
      .type('application/javascript')
      .set('Cache-Control', 'no-store, max-age=0')
      .send(`window.__PROJECT_CONQUEROR_CONFIG__ = ${config};`);
  });

  app.use('/api/email', createEmailRouter());
  app.use('/api', (_req, res) => res.status(404).json({ error: 'not_found' }));

  app.use(express.static(distDir, { index: false, maxAge: '1 hour' }));
  app.get('*', (_req, res) => res.sendFile(indexFile));

  return app;
}

const isDirectExecution = process.argv[1]
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const port = Number.parseInt(process.env.PORT ?? '8080', 10);
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Project Conqueror listening on port ${port}`);
  });
}
