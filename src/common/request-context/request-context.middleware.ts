import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { RequestContextService } from './request-context.service';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  constructor(private readonly requestContextService: RequestContextService) {}

  use(request: Request, response: Response, next: NextFunction): void {
    const requestIdHeader = request.header('x-request-id');
    const requestId =
      requestIdHeader && UUID_PATTERN.test(requestIdHeader)
        ? requestIdHeader
        : randomUUID();

    response.setHeader('x-request-id', requestId);
    this.requestContextService.run(
      {
        requestId,
        ipAddress: request.ip,
        userAgent: request.header('user-agent'),
      },
      next,
    );
  }
}
