import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';

type ErrorResponse = {
  statusCode: number;
  timestamp: string;
  path: string;
  message: string | string[];
  code?: string;
  error?: string;
  details?: unknown;
};

type HttpExceptionResponse = {
  code?: string;
  details?: unknown;
  error?: string;
  message?: string | string[];
  statusCode?: number;
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<{ url: string }>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;

    const payload: ErrorResponse = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...this.normalizeExceptionResponse(exceptionResponse),
    };

    response.status(status).json(payload);
  }

  private normalizeExceptionResponse(
    exceptionResponse: string | object | undefined,
  ): Omit<ErrorResponse, 'path' | 'statusCode' | 'timestamp'> {
    if (typeof exceptionResponse === 'string') {
      return { message: exceptionResponse };
    }

    if (exceptionResponse && typeof exceptionResponse === 'object') {
      const response = exceptionResponse as HttpExceptionResponse;
      return {
        message: response.message ?? response.error ?? 'Internal server error',
        ...(response.code ? { code: response.code } : {}),
        ...(response.error ? { error: response.error } : {}),
        ...(response.details === undefined ? {} : { details: response.details }),
      };
    }

    return { message: 'Internal server error' };
  }
}
