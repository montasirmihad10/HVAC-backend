import path from 'path';
import cors from 'cors';
import express, { type Application } from 'express';

import config from './app/config';
import { connectDB, seedAll } from './app/DB';
import globalErrorHandler from './app/middlewares/globalErrorHandler';
import notFound from './app/middlewares/notFound';
import { UPLOAD_DIR } from './app/middlewares/upload';
import { adminRouter, apiRouter } from './app/routes';
import { logHttpRequests } from './logger/logger';
import pkg from '../package.json';
import { getRootTemplate } from './rootTemplate';

const app: Application = express();

app.set('trust proxy', 1); // behind nginx / a load balancer: real client IP for rate limits
app.disable('x-powered-by');

// CORS: the native app sends no Origin header and is always allowed; browsers
// (the admin dashboard) must come from an allowed origin.
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || config.cors.allowAll || config.cors.origins.includes(origin)) return cb(null, true);
      cb(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.use(logHttpRequests);

// Serverless (Vercel imports this file directly; server.ts never runs): open the
// database connection lazily and reuse it across warm invocations.
if (config.serverless) {
  let ready: Promise<void> | null = null;
  app.use(async (_req, _res, next) => {
    try {
      ready ??= connectDB().then(seedAll);
      await ready;
      next();
    } catch (err) {
      ready = null; // retry on the next request
      next(err);
    }
  });
}
app.use(express.json({ limit: '15mb' })); // photos arrive as base64 data URIs

// Static files: uploaded images, and the public HTML pages (privacy, account deletion).
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d', fallthrough: false }));
app.use(express.static(path.join(process.cwd(), 'public')));

// API — mounted with and without the /api prefix (both are used by clients).
// (Mounted one path at a time: Express 5 does not match '/' inside a path array.)
// Landing page for anyone opening the API host in a browser; JSON at /api for tools.
app.get('/', (_req, res) => {
  res.status(200).send(getRootTemplate({ version: pkg.version, uptimeSeconds: process.uptime() }));
});
app.get('/api', (_req, res) => {
  res.json({ ok: true, service: 'goodr-api', message: 'GOODR HVAC API is running', health: '/api/health' });
});

for (const prefix of ['/api/admin', '/admin']) app.use(prefix, adminRouter);
for (const prefix of ['/api', '/']) app.use(prefix, apiRouter);

app.use(notFound);
app.use(globalErrorHandler);

export default app;
