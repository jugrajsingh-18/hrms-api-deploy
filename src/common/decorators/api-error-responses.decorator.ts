import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '../dto/error-response.dto';
import { ErrorCode } from '../errors/error-code.enum';

const errorExample = (
  statusCode: HttpStatus,
  message: string,
  code?: ErrorCode,
): Record<string, unknown> => ({
  statusCode,
  timestamp: '2026-06-11T10:30:00.000Z',
  path: '/example',
  message,
  ...(code ? { code } : {}),
});

export function ApiCommonErrorResponses(): MethodDecorator & ClassDecorator {
  return applyDecorators(
    ApiBadRequestResponse({
      type: ErrorResponseDto,
      description: 'Request validation or business rule failed',
      schema: {
        example: errorExample(
          HttpStatus.BAD_REQUEST,
          'Super admin cannot be deleted',
          ErrorCode.SUPER_ADMIN_CANNOT_BE_DELETED,
        ),
      },
    }),
    ApiUnauthorizedResponse({
      type: ErrorResponseDto,
      description: 'Authentication failed or token is invalid',
      schema: {
        example: errorExample(
          HttpStatus.UNAUTHORIZED,
          'Invalid credentials',
          ErrorCode.AUTH_INVALID_CREDENTIALS,
        ),
      },
    }),
    ApiForbiddenResponse({
      type: ErrorResponseDto,
      description: 'Authenticated user is not allowed to access this resource',
      schema: {
        example: errorExample(
          HttpStatus.FORBIDDEN,
          'Super admin access is required',
          ErrorCode.SUPER_ADMIN_ACCESS_REQUIRED,
        ),
      },
    }),
    ApiNotFoundResponse({
      type: ErrorResponseDto,
      description: 'Resource was not found',
      schema: {
        example: errorExample(
          HttpStatus.NOT_FOUND,
          'User not found',
          ErrorCode.USER_NOT_FOUND,
        ),
      },
    }),
    ApiConflictResponse({
      type: ErrorResponseDto,
      description: 'Resource conflicts with existing data',
      schema: {
        example: {
          ...errorExample(
            HttpStatus.CONFLICT,
            'A user with this work email already exists',
            ErrorCode.USER_WORK_EMAIL_ALREADY_EXISTS,
          ),
          details: { workEmail: 'alex.morgan@company.com' },
        },
      },
    }),
    ApiInternalServerErrorResponse({
      type: ErrorResponseDto,
      description: 'Unexpected server error',
      schema: {
        example: errorExample(
          HttpStatus.INTERNAL_SERVER_ERROR,
          'Internal server error',
        ),
      },
    }),
  );
}
