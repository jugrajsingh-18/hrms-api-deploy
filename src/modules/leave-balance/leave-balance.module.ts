import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { EventQueueModule } from '../event-queue/event-queue.module';
import { NotificationModule } from '../notification/notification.module';
import { LeavePolicyModule } from '../leave-policy/leave-policy.module';
import { RoleModule } from '../role/role.module';
import { UserEntity } from '../user/infrastructure/entities/user.entity';
import { UserModule } from '../user/user.module';
import { LeaveAllocationJobConfigService } from './config/leave-allocation-job.config';
import { ExperienceSlabJobConfigService } from './config/experience-slab-job.config';
import { LeaveBalanceController } from './controllers/leave-balance.controller';
import { LeaveBalanceEntity } from './infrastructure/entities/leave-balance.entity';
import { LeaveBalanceRepository } from './infrastructure/repositories/leave-balance.repository';
import { YearlyLeaveBalanceAllocationJob } from './jobs/yearly-leave-balance-allocation.job';
import { ExperienceSlabTransitionJob } from './jobs/experience-slab-transition.job';
import { CarryForwardService } from './services/carry-forward.service';
import { LeaveAllocationEngineService } from './services/leave-allocation-engine.service';
import { LeaveBalanceAccessService } from './services/leave-balance-access.service';
import { LeaveBalanceAdjustmentService } from './services/leave-balance-adjustment.service';
import { LeaveBalanceAllocationService } from './services/leave-balance-allocation.service';
import { LeavePolicyApplicationService } from './services/leave-policy-application.service';
import { LeaveBalanceService } from './services/leave-balance.service';
import { YearlyLeaveBalanceAllocationService } from './services/yearly-leave-balance-allocation.service';
import { ExperienceSlabTransitionService } from './services/experience-slab-transition.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([LeaveBalanceEntity, UserEntity]),
    AuditLogModule,
    EventQueueModule,
    NotificationModule,
    forwardRef(() => LeavePolicyModule),
    RoleModule,
    UserModule,
  ],
  controllers: [LeaveBalanceController],
  providers: [
    LeaveBalanceService,
    LeaveBalanceAccessService,
    LeaveBalanceAdjustmentService,
    LeaveBalanceAllocationService,
    LeavePolicyApplicationService,
    CarryForwardService,
    LeaveAllocationEngineService,
    YearlyLeaveBalanceAllocationService,
    YearlyLeaveBalanceAllocationJob,
    LeaveAllocationJobConfigService,
    ExperienceSlabTransitionService,
    ExperienceSlabTransitionJob,
    ExperienceSlabJobConfigService,
    LeaveBalanceRepository,
  ],
  exports: [
    LeaveBalanceService,
    LeaveBalanceRepository,
    LeavePolicyApplicationService,
    YearlyLeaveBalanceAllocationService,
    ExperienceSlabTransitionService,
  ],
})
export class LeaveBalanceModule {}
