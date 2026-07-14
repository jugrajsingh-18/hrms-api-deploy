import { utilities, WinstonModuleOptions } from 'nest-winston';
import * as winston from 'winston';
import LokiTransport from 'winston-loki';

export function createWinstonOptions(lokiHost?: string): WinstonModuleOptions {
  const transports: winston.transport[] = [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        utilities.format.nestLike('HRMS API', {
          colors: true,
          prettyPrint: true,
        }),
      ),
    }),
  ];

  if (lokiHost) {
    transports.push(
      new LokiTransport({
        host: lokiHost,
        labels: { app: 'hrms-api' },
        json: false,
        batching: false,
      }),
    );
  }

  return {
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    transports,
  };
}
