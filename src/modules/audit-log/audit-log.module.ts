import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoleModule } from '../role/role.module';
import { AuditLogController } from './controllers/audit-log.controller';
import { AuditLogEntity } from './infrastructure/entities/audit-log.entity';
import { AuditLogRepository } from './infrastructure/repositories/audit-log.repository';
import { AuditLogService } from './services/audit-log.service';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLogEntity]), forwardRef(() => RoleModule)],
  controllers: [AuditLogController],
  providers: [AuditLogService, AuditLogRepository],
  exports: [AuditLogService],
})
export class AuditLogModule {}
