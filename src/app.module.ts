import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { SuccessResponseInterceptor } from './common/interceptors/success-response.interceptor';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WinstonModule } from 'nest-winston';
import { RequestLoggingInterceptor } from './common/interceptors/request-logging.interceptor';
import { createWinstonOptions } from './common/logger/winston.config';
import { RequestContextMiddleware } from './common/request-context/request-context.middleware';
import { RequestContextModule } from './common/request-context/request-context.module';
import { createDatabaseOptions } from './config/database/typeorm.config';
import { getEnvFilePath } from './config/env/env-file-path';
import { validateEnvironment } from './config/env/env.validation';
import { ScheduleModule } from '@nestjs/schedule';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { AuthModule } from './modules/auth/auth.module';
import { DepartmentModule } from './modules/department/department.module';
import { HealthModule } from './modules/health/health.module';
import { DesignationModule } from './modules/designation/designation.module';
import { JobPortalCandidatesModule } from './modules/job-portal/candidates/job-portal-candidates.module';
import { JobPortalModule } from './modules/job-portal/job-portal.module';
import { JobOpeningsModule } from './modules/job-portal/job-openings/job-openings.module';
import { LeaveTypeModule } from './modules/leave-type/leave-type.module';
import { LeavePolicyModule } from './modules/leave-policy/leave-policy.module';
import { LeaveBalanceModule } from './modules/leave-balance/leave-balance.module';
import { LeaveApplicationModule } from './modules/leave-application/leave-application.module';
import { NotificationModule } from './modules/notification/notification.module';
import { RoleModule } from './modules/role/role.module';
import { UserModule } from './modules/user/user.module';
import { HolidayModule } from './modules/holiday/holiday.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: getEnvFilePath(),
      isGlobal: true,
      validate: validateEnvironment,
    }),
    WinstonModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        createWinstonOptions(configService.get<string>('LOKI_HOST')),
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        createDatabaseOptions(
          (key, fallback) =>
            configService.get<string>(key, fallback) ?? fallback,
        ),
    }),
    ScheduleModule.forRoot(),
    RequestContextModule,
    AuditLogModule,
    HealthModule,
    JobPortalCandidatesModule,
    JobPortalModule,
    JobOpeningsModule,
    RoleModule,
    UserModule,
    LeaveTypeModule,
    LeavePolicyModule,
    LeaveBalanceModule,
    LeaveApplicationModule,
    NotificationModule,
    AuthModule,
    HolidayModule,
    DepartmentModule,
    DesignationModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: SuccessResponseInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestLoggingInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(RequestContextMiddleware)
      .forRoutes({ path: '*path', method: RequestMethod.ALL });
  }
}
