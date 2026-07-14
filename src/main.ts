import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { setupSwagger } from './config/swagger/swagger.config';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const configService = app.get(ConfigService);

  app.useLogger(app.get(WINSTON_MODULE_NEST_PROVIDER));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.setGlobalPrefix('api/v1');

  const corsOrigins = configService
    .get<string>('CORS_ORIGINS')!
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  setupSwagger(app);

  const port = Number(configService.get('PORT', 3000));

  try {
    await app.listen(port);
  } catch (error) {
    const listenError = error as NodeJS.ErrnoException;

    if (listenError.code === 'EADDRINUSE') {
      logger.error(
        `Port ${port} is already in use. Stop the process using port ${port} or start the API with a different PORT value.`,
      );
      await app.close();
      process.exit(1);
    }

    throw error;
  }
}

void bootstrap();
