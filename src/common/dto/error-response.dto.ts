import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ErrorCode } from '../errors/error-code.enum';

export class ErrorResponseDto {
  @ApiProperty({ example: 409 })
  statusCode: number;

  @ApiProperty({ example: '2026-06-11T10:30:00.000Z' })
  timestamp: string;

  @ApiProperty({ example: '/users' })
  path: string;

  @ApiProperty({ example: 'A user with this work email already exists' })
  message: string | string[];

  @ApiPropertyOptional({
    enum: ErrorCode,
    example: ErrorCode.USER_WORK_EMAIL_ALREADY_EXISTS,
  })
  code?: ErrorCode;

  @ApiPropertyOptional({ example: 'Bad Request' })
  error?: string;

  @ApiPropertyOptional({
    type: Object,
    example: { workEmail: 'alex.morgan@company.com' },
  })
  details?: unknown;
}
