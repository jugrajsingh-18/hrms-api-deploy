import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { LeavePolicyModule } from '../leave-policy/leave-policy.module';
import { RoleModule } from '../role/role.module';
import { UserEntity } from '../user/infrastructure/entities/user.entity';
import { UserModule } from '../user/user.module';
import { LeaveTypeController } from './controllers/leave-type.controller';
import { LeaveTypeEntity } from './infrastructure/entities/leave-type.entity';
import { LeaveTypeRepository } from './infrastructure/repositories/leave-type.repository';
import { LeaveTypeAccessService } from './services/leave-type-access.service';
import { LeaveTypeService } from './services/leave-type.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([LeaveTypeEntity, UserEntity]),
    AuditLogModule,
    forwardRef(() => LeavePolicyModule),
    RoleModule,
    UserModule,
    RoleModule,
  ],
  controllers: [LeaveTypeController],
  providers: [LeaveTypeService, LeaveTypeRepository, LeaveTypeAccessService],
  exports: [LeaveTypeService],
})
export class LeaveTypeModule {}
