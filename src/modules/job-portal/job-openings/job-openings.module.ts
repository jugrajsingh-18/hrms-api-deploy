import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../../audit-log/audit-log.module';
import { RoleModule } from '../../role/role.module';
import { UserModule } from '../../user/user.module';
import { JobOpeningController } from './controllers/job-opening.controller';
import { JobOpeningEntity } from './infrastructure/entities/job-opening.entity';
import { JobOpeningRepository } from './infrastructure/repositories/job-opening.repository';
import { JobOpeningService } from './services/job-opening.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([JobOpeningEntity]),
    AuditLogModule,
    RoleModule,
    UserModule,
  ],
  controllers: [JobOpeningController],
  providers: [JobOpeningService, JobOpeningRepository],
  exports: [JobOpeningRepository],
})
export class JobOpeningsModule {}
