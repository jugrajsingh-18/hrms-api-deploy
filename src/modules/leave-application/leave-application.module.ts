import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { HolidayModule } from '../holiday/holiday.module';
import { LeaveBalanceModule } from '../leave-balance/leave-balance.module';
import { LeavePolicyModule } from '../leave-policy/leave-policy.module';
import { RoleModule } from '../role/role.module';
import { UserEntity } from '../user/infrastructure/entities/user.entity';
import { UserModule } from '../user/user.module';
import { LeaveApplicationController } from './controllers/leave-application.controller';
import { LeaveApplicationEntity } from './infrastructure/entities/leave-application.entity';
import { LeaveApplicationRepository } from './infrastructure/repositories/leave-application.repository';
import { LeaveApplicationAccessService } from './services/leave-application-access.service';
import { LeaveApplicationNotificationService } from './services/leave-application-notification.service';
import { LeaveApplicationService } from './services/leave-application.service';
import { LeaveDayCalculationService } from './services/leave-day-calculation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([LeaveApplicationEntity, UserEntity]),
    LeavePolicyModule,
    LeaveBalanceModule,
    HolidayModule,
    UserModule,
    RoleModule,
    AuditLogModule,
  ],
  controllers: [LeaveApplicationController],
  providers: [
    LeaveApplicationService,
    LeaveApplicationRepository,
    LeaveApplicationAccessService,
    LeaveApplicationNotificationService,
    LeaveDayCalculationService,
  ],
  exports: [LeaveApplicationService, LeaveApplicationRepository],
})
export class LeaveApplicationModule {}
