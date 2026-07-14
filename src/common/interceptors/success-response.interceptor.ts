import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { Observable, map } from 'rxjs';
import { RESPONSE_MESSAGE_METADATA_KEY } from '../decorators/response-message.decorator';

type SuccessResponse<T> = {
  message: string;
  data: T;
};

type EmptyData = Record<string, never>;

@Injectable()
export class SuccessResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const message =
      this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_METADATA_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? this.getDefaultMessage(request);

    return next.handle().pipe(
      map((data: unknown) => this.buildResponse(message, data)),
    );
  }

  private buildResponse<T>(
    message: string,
    data: T,
  ): SuccessResponse<T | EmptyData> {
    if (this.isSuccessResponse(data)) {
      const responseData = (data.data ?? this.emptyData()) as T | EmptyData;
      return {
        message: data.message,
        data: responseData,
      };
    }

    const responseData = (data ?? this.emptyData()) as T | EmptyData;
    return {
      message,
      data: responseData,
    };
  }

  private isSuccessResponse(
    data: unknown,
  ): data is SuccessResponse<unknown> & Record<string, unknown> {
    return (
      typeof data === 'object' &&
      data !== null &&
      'message' in data &&
      typeof data.message === 'string' &&
      'data' in data
    );
  }

  private getDefaultMessage(request: Request): string {
    switch (request.method) {
      case 'POST':
        return 'Created successfully';
      case 'PUT':
      case 'PATCH':
        return 'Updated successfully';
      case 'DELETE':
        return 'Deleted successfully';
      default:
        return 'Fetched successfully';
    }
  }

  private emptyData(): EmptyData {
    return {};
  }
}
