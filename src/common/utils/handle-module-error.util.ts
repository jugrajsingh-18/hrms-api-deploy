import {
  HttpException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

export function handleModuleError(
  error: unknown,
  logger: Logger,
  context: string,
): never {
  if (error instanceof HttpException) {
    throw error;
  }

  const stack = error instanceof Error ? error.stack : undefined;
  logger.error(`${context} failed`, stack);
  throw new InternalServerErrorException('An unexpected error occurred');
}
