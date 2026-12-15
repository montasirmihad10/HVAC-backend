/**
 * Winston logger: colourised console everywhere, plus rotating JSON files
 * (logs/error-*.log, logs/combined-*.log) when running on a normal server.
 */
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import { createLogger, format, transports } from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { blue, cyan, green, magenta, red, yellow } from 'colorette';

import config from '../app/config';

const logDir = path.join(process.cwd(), 'logs');

const loggerTransports: (transports.ConsoleTransportInstance | DailyRotateFile)[] = [
  new transports.Console({
    format: format.combine(
      format.colorize(),
      format.printf(({ level, message, timestamp, stack }) => `${timestamp} ${level}: ${stack ?? message}`),
    ),
  }),
];

// File logs need a writable disk; serverless platforms capture console output instead.
if (config.env !== 'test' && !config.serverless) {
  const fileFormat = format.combine(format.uncolorize(), format.json());
  loggerTransports.push(
    new DailyRotateFile({
      dirname: logDir,
      filename: 'error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxFiles: '30d',
      format: fileFormat,
    }),
    new DailyRotateFile({
      dirname: logDir,
      filename: 'combined-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles: '14d',
      format: fileFormat,
    }),
  );
}

export const logger = createLogger({
  level: config.isProduction ? 'info' : 'debug',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    format.errors({ stack: true }),
    format.splat(),
  ),
  transports: loggerTransports,
});

const methodColor: Record<string, (s: string) => string> = {
  GET: green,
  POST: blue,
  PUT: yellow,
  PATCH: yellow,
  DELETE: red,
};

const statusColor = (code: number) => (code >= 500 ? red : code >= 400 ? yellow : green);

/** Logs one line per request: method, status, url, duration, client IP. */
export const logHttpRequests = (req: Request, res: Response, next: NextFunction) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const ip = (req.ip ?? '').replace(/^::ffff:/, '') || 'unknown';
    const method = (methodColor[req.method] ?? magenta)(req.method.padEnd(6));
    const status = statusColor(res.statusCode)(String(res.statusCode));
    logger.info(`${method} ${status} ${req.originalUrl} ${cyan(`${ms.toFixed(1)}ms`)} ${ip}`);
  });
  next();
};
