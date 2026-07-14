import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, catchError, tap, throwError } from 'rxjs';

type RequestUser = {
  id?: string;
};

type RequestWithUser = Request & {
  user?: RequestUser;
};

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RequestLoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<RequestWithUser>();
    const response = httpContext.getResponse<Response>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap(() => {
        this.logRequest(request, response.statusCode, Date.now() - startedAt);
      }),
      catchError((error: unknown) => {
        const statusCode =
          error instanceof HttpException ? error.getStatus() : 500;
        this.logRequest(request, statusCode, Date.now() - startedAt, error);
        return throwError(() => error);
      }),
    );
  }

  private logRequest(
    request: RequestWithUser,
    statusCode: number,
    durationMs: number,
    error?: unknown,
  ): void {
    const method = request.method;
    const url = request.originalUrl || request.url;
    const userId = request.user?.id ?? 'anonymous';
    const message = `${method} ${url} ${statusCode} ${durationMs}ms user=${userId}`;

    if (error && statusCode >= 500) {
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error(message, stack);
      return;
    }

    if (error || statusCode >= 400) {
      this.logger.warn(message);
      return;
    }

    this.logger.log(message);
  }
}
