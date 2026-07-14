import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { DepartmentModule } from '../department/department.module';
import { RoleModule } from '../role/role.module';
import { UserModule } from '../user/user.module';
import { DesignationController } from './controllers/designation.controller';
import { DesignationEntity } from './infrastructure/entities/designation.entity';
import { DesignationRepository } from './infrastructure/repositories/designation.repository';
import { DesignationService } from './services/designation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([DesignationEntity]),
    AuditLogModule,
    DepartmentModule,
    RoleModule,
    UserModule,
  ],
  controllers: [DesignationController],
  providers: [DesignationService, DesignationRepository],
  exports: [DesignationService],
})
export class DesignationModule {}
