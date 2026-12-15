import http from 'http';
import mongoose from 'mongoose';

import app from './app';
import config from './app/config';
import { connectDB, seedAll } from './app/DB';
import { startScheduler, stopScheduler } from './app/jobs/scheduler';
import { initSocket } from './app/utils/socket';
import { logger } from './logger/logger';

const server = http.createServer(app);

async function main() {
  await connectDB();
  await seedAll();
  initSocket(server);
  startScheduler();
  server.listen(config.port, () => {
    logger.info(`GOODR API & Socket.io listening on port ${config.port} [${config.env}]`);
  });
}

let shuttingDown = false;
async function shutdown(signal: string, code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down…`);
  stopScheduler();
  const force = setTimeout(() => process.exit(1), 10_000);
  force.unref();
  server.close(async () => {
    await mongoose.disconnect().catch(() => undefined);
    process.exit(code);
  });
  if (!server.listening) process.exit(code);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', reason);
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', err);
  void shutdown('uncaughtException', 1);
});

main().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
