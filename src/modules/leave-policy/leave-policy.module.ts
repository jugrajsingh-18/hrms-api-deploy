import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { LeaveBalanceModule } from '../leave-balance/leave-balance.module';
import { LeaveTypeModule } from '../leave-type/leave-type.module';
import { RoleModule } from '../role/role.module';
import { UserModule } from '../user/user.module';
import { LeavePolicyController } from './controllers/leave-policy.controller';
import { LeavePolicyEntity } from './infrastructure/entities/leave-policy.entity';
import { LeavePolicyRepository } from './infrastructure/repositories/leave-policy.repository';
import { LeavePolicyService } from './services/leave-policy.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([LeavePolicyEntity]),
    AuditLogModule,
    forwardRef(() => LeaveBalanceModule),
    forwardRef(() => LeaveTypeModule),
    RoleModule,
    UserModule,
  ],
  controllers: [LeavePolicyController],
  providers: [LeavePolicyService, LeavePolicyRepository],
  exports: [LeavePolicyService, LeavePolicyRepository],
})
export class LeavePolicyModule {}
